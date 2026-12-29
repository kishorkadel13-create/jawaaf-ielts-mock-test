-- Additive admissions feature. Do not backfill or change existing student classifications.
ALTER TABLE public.profiles DROP CONSTRAINT IF EXISTS profiles_role_check;
ALTER TABLE public.profiles ADD CONSTRAINT profiles_role_check
  CHECK (role IN ('student', 'admin', 'super_admin', 'teacher', 'front_desk'));
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS front_desk_active boolean NOT NULL DEFAULT true;

CREATE OR REPLACE FUNCTION public.protect_front_desk_active()
RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
  IF current_user = 'authenticated' AND NEW.front_desk_active IS DISTINCT FROM OLD.front_desk_active THEN
    RAISE EXCEPTION 'Only an administrator can change staff status' USING ERRCODE = '42501';
  END IF;
  RETURN NEW;
END;
$$;
CREATE TRIGGER protect_front_desk_active BEFORE UPDATE OF front_desk_active ON public.profiles
FOR EACH ROW EXECUTE FUNCTION public.protect_front_desk_active();

CREATE TABLE public.jawaaf_admissions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  full_name text NOT NULL CHECK (length(trim(full_name)) BETWEEN 2 AND 120),
  normalized_phone text NOT NULL UNIQUE CHECK (normalized_phone ~ '^9[0-9]{9}$'),
  course_type text,
  admission_date date NOT NULL DEFAULT (now() AT TIME ZONE 'Asia/Kathmandu')::date,
  status text NOT NULL DEFAULT 'awaiting_registration' CHECK (status IN ('awaiting_registration', 'verified')),
  created_by uuid NOT NULL REFERENCES public.profiles(id),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  linked_user_id uuid UNIQUE REFERENCES public.profiles(id),
  verified_at timestamptz,
  CHECK ((status = 'verified') = (linked_user_id IS NOT NULL AND verified_at IS NOT NULL))
);
CREATE INDEX jawaaf_admissions_created_by_idx ON public.jawaaf_admissions(created_by, created_at DESC);
CREATE INDEX jawaaf_admissions_status_date_idx ON public.jawaaf_admissions(status, admission_date DESC);
CREATE INDEX jawaaf_admissions_name_idx ON public.jawaaf_admissions(lower(full_name));

CREATE TABLE public.jawaaf_admission_claims (
  admission_id uuid PRIMARY KEY REFERENCES public.jawaaf_admissions(id),
  token_hash text NOT NULL,
  expires_at timestamptz NOT NULL,
  issued_at timestamptz NOT NULL DEFAULT now(),
  issue_count integer NOT NULL DEFAULT 1,
  window_started_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE public.jawaaf_student_classifications (
  user_id uuid PRIMARY KEY REFERENCES public.profiles(id),
  kind text NOT NULL CHECK (kind IN ('jawaaf_verified', 'external_self_declared')),
  admission_id uuid UNIQUE REFERENCES public.jawaaf_admissions(id),
  classified_at timestamptz NOT NULL DEFAULT now(),
  CHECK ((kind = 'jawaaf_verified') = (admission_id IS NOT NULL))
);

CREATE TABLE public.jawaaf_admission_audit (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  admission_id uuid NOT NULL REFERENCES public.jawaaf_admissions(id),
  actor_id uuid REFERENCES public.profiles(id),
  action text NOT NULL CHECK (action IN ('created', 'updated', 'verified')),
  occurred_at timestamptz NOT NULL DEFAULT now(),
  details jsonb NOT NULL DEFAULT '{}'::jsonb
);
CREATE INDEX jawaaf_admission_audit_admission_idx ON public.jawaaf_admission_audit(admission_id, occurred_at DESC);

ALTER TABLE public.jawaaf_admissions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.jawaaf_admission_claims ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.jawaaf_student_classifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.jawaaf_admission_audit ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.jawaaf_admissions, public.jawaaf_admission_claims,
  public.jawaaf_student_classifications, public.jawaaf_admission_audit FROM anon, authenticated;
GRANT ALL ON public.jawaaf_admissions, public.jawaaf_admission_claims,
  public.jawaaf_student_classifications, public.jawaaf_admission_audit TO service_role;
GRANT USAGE, SELECT ON SEQUENCE public.jawaaf_admission_audit_id_seq TO service_role;

-- Public signups may control user_metadata. It must never grant a staff role.
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  INSERT INTO public.profiles (id, full_name, email, role, has_full_access)
  VALUES (NEW.id, COALESCE(NEW.raw_user_meta_data->>'full_name', 'Student User'),
    NEW.email, 'student', false);
  IF NEW.raw_user_meta_data->>'jawaaf_signup_choice' = 'external' THEN
    INSERT INTO public.jawaaf_student_classifications(user_id, kind)
    VALUES (NEW.id, 'external_self_declared');
  END IF;
  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION public.reserve_jawaaf_claim(p_phone text, p_hash text)
RETURNS text LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE v_admission public.jawaaf_admissions%ROWTYPE;
DECLARE v_claim public.jawaaf_admission_claims%ROWTYPE;
BEGIN
  SELECT * INTO v_admission FROM public.jawaaf_admissions
    WHERE normalized_phone = p_phone AND status = 'awaiting_registration' FOR UPDATE;
  IF NOT FOUND THEN RETURN 'unavailable'; END IF;
  SELECT * INTO v_claim FROM public.jawaaf_admission_claims WHERE admission_id = v_admission.id FOR UPDATE;
  IF FOUND AND v_claim.issued_at > now() - interval '60 seconds' THEN RETURN 'cooldown'; END IF;
  IF FOUND AND v_claim.window_started_at > now() - interval '1 hour' AND v_claim.issue_count >= 5 THEN RETURN 'limited'; END IF;
  INSERT INTO public.jawaaf_admission_claims(admission_id, token_hash, expires_at, issued_at, issue_count, window_started_at)
  VALUES (v_admission.id, p_hash, now() + interval '24 hours', now(),
    CASE WHEN v_claim.window_started_at > now() - interval '1 hour' THEN v_claim.issue_count + 1 ELSE 1 END,
    CASE WHEN v_claim.window_started_at > now() - interval '1 hour' THEN v_claim.window_started_at ELSE now() END)
  ON CONFLICT (admission_id) DO UPDATE SET token_hash = EXCLUDED.token_hash, expires_at = EXCLUDED.expires_at,
    issued_at = EXCLUDED.issued_at, issue_count = EXCLUDED.issue_count, window_started_at = EXCLUDED.window_started_at;
  RETURN 'ready';
END;
$$;

-- Called only by the server after the existing SMS verification has set phone_verified_at.
CREATE OR REPLACE FUNCTION public.claim_jawaaf_admission(p_user_id uuid, p_hash text)
RETURNS text LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE v_profile public.profiles%ROWTYPE;
DECLARE v_admission public.jawaaf_admissions%ROWTYPE;
BEGIN
  SELECT * INTO v_profile FROM public.profiles WHERE id = p_user_id AND role = 'student' FOR UPDATE;
  IF NOT FOUND OR v_profile.phone_verified_at IS NULL THEN RETURN 'phone_unverified'; END IF;
  IF EXISTS (SELECT 1 FROM public.jawaaf_student_classifications WHERE user_id = p_user_id AND kind = 'jawaaf_verified') THEN
    RETURN 'already_verified';
  END IF;
  SELECT a.* INTO v_admission FROM public.jawaaf_admissions a
    JOIN public.jawaaf_admission_claims c ON c.admission_id = a.id
    WHERE a.normalized_phone = v_profile.phone AND c.token_hash = p_hash
      AND c.expires_at > now() AND a.status = 'awaiting_registration' FOR UPDATE OF a;
  IF NOT FOUND THEN RETURN 'unavailable'; END IF;
  UPDATE public.jawaaf_admissions SET status = 'verified', linked_user_id = p_user_id,
    verified_at = now(), updated_at = now() WHERE id = v_admission.id;
  INSERT INTO public.jawaaf_student_classifications(user_id, kind, admission_id)
  VALUES (p_user_id, 'jawaaf_verified', v_admission.id)
  ON CONFLICT (user_id) DO UPDATE SET kind = EXCLUDED.kind, admission_id = EXCLUDED.admission_id,
    classified_at = now();
  UPDATE public.jawaaf_admission_claims SET token_hash = '', expires_at = now() WHERE admission_id = v_admission.id;
  INSERT INTO public.jawaaf_admission_audit(admission_id, actor_id, action)
  VALUES (v_admission.id, p_user_id, 'verified');
  RETURN 'verified';
END;
$$;
REVOKE ALL ON FUNCTION public.reserve_jawaaf_claim(text,text), public.claim_jawaaf_admission(uuid,text)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.reserve_jawaaf_claim(text,text), public.claim_jawaaf_admission(uuid,text)
  TO service_role;
