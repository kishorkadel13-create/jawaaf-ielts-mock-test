-- Additive only. Existing students keep access until they change their phone.
ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS phone text,
  ADD COLUMN IF NOT EXISTS phone_verification_required boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS phone_verified_at timestamptz;

CREATE UNIQUE INDEX IF NOT EXISTS profiles_verified_phone_unique
ON public.profiles(phone) WHERE phone_verified_at IS NOT NULL;

CREATE OR REPLACE FUNCTION public.protect_student_phone_verification()
RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
  IF TG_OP = 'INSERT' THEN
    NEW.phone_verification_required := NEW.role = 'student';
    NEW.phone_verified_at := NULL;
  ELSE
    IF current_user = 'authenticated' AND (
      NEW.phone_verification_required IS DISTINCT FROM OLD.phone_verification_required OR
      NEW.phone_verified_at IS DISTINCT FROM OLD.phone_verified_at
    ) THEN
      RAISE EXCEPTION 'Phone verification can only be changed by the server' USING ERRCODE = '42501';
    END IF;
    IF current_user = 'authenticated' AND NEW.phone IS DISTINCT FROM OLD.phone AND NEW.role = 'student' THEN
      NEW.phone_verification_required := true;
      NEW.phone_verified_at := NULL;
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS protect_student_phone_verification ON public.profiles;
CREATE TRIGGER protect_student_phone_verification
BEFORE INSERT OR UPDATE ON public.profiles
FOR EACH ROW EXECUTE FUNCTION public.protect_student_phone_verification();

CREATE TABLE IF NOT EXISTS public.student_phone_otp (
  user_id uuid PRIMARY KEY REFERENCES public.profiles(id),
  phone text NOT NULL,
  code_hash text NOT NULL,
  expires_at timestamptz NOT NULL,
  sent_at timestamptz NOT NULL DEFAULT now(),
  attempts integer NOT NULL DEFAULT 0,
  send_count integer NOT NULL DEFAULT 1,
  window_started_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.student_phone_otp ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.student_phone_otp FROM anon, authenticated;
GRANT SELECT, INSERT, UPDATE ON public.student_phone_otp TO service_role;

CREATE OR REPLACE FUNCTION public.reserve_student_phone_otp(
  p_user_id uuid, p_phone text, p_hash text
) RETURNS text LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE v_row public.student_phone_otp%ROWTYPE;
BEGIN
  -- A per-user lock makes concurrent requests obey the same cooldown.
  PERFORM 1 FROM public.profiles WHERE id = p_user_id AND role = 'student' FOR UPDATE;
  IF NOT FOUND THEN RETURN 'account_missing'; END IF;
  SELECT * INTO v_row FROM public.student_phone_otp WHERE user_id = p_user_id FOR UPDATE;
  IF FOUND THEN
    IF v_row.sent_at > now() - interval '60 seconds' THEN RETURN 'cooldown'; END IF;
    IF v_row.window_started_at > now() - interval '1 hour' AND v_row.send_count >= 5 THEN RETURN 'hourly_limit'; END IF;
  END IF;
  INSERT INTO public.student_phone_otp(user_id, phone, code_hash, expires_at, sent_at, attempts, send_count, window_started_at)
  VALUES (p_user_id, p_phone, p_hash, now() + interval '5 minutes', now(), 0,
    CASE WHEN v_row.window_started_at > now() - interval '1 hour' THEN v_row.send_count + 1 ELSE 1 END,
    CASE WHEN v_row.window_started_at > now() - interval '1 hour' THEN v_row.window_started_at ELSE now() END)
  ON CONFLICT (user_id) DO UPDATE SET phone = EXCLUDED.phone, code_hash = EXCLUDED.code_hash,
    expires_at = EXCLUDED.expires_at, sent_at = EXCLUDED.sent_at, attempts = 0,
    send_count = EXCLUDED.send_count, window_started_at = EXCLUDED.window_started_at;
  RETURN 'sent';
END;
$$;

CREATE OR REPLACE FUNCTION public.cancel_student_phone_otp(p_user_id uuid, p_hash text)
RETURNS void LANGUAGE sql SECURITY DEFINER SET search_path = public AS $$
  UPDATE public.student_phone_otp SET expires_at = now(), code_hash = ''
  WHERE user_id = p_user_id AND code_hash = p_hash;
$$;

CREATE OR REPLACE FUNCTION public.confirm_student_phone_otp(p_user_id uuid, p_hash text)
RETURNS text LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE v_row public.student_phone_otp%ROWTYPE;
BEGIN
  SELECT * INTO v_row FROM public.student_phone_otp WHERE user_id = p_user_id FOR UPDATE;
  IF NOT FOUND OR v_row.expires_at <= now() OR v_row.code_hash = '' THEN RETURN 'expired'; END IF;
  IF v_row.attempts >= 5 THEN RETURN 'attempts_exceeded'; END IF;
  IF v_row.code_hash <> p_hash THEN
    UPDATE public.student_phone_otp SET attempts = attempts + 1 WHERE user_id = p_user_id;
    RETURN 'incorrect';
  END IF;
  IF EXISTS (SELECT 1 FROM public.profiles WHERE phone = v_row.phone AND phone_verified_at IS NOT NULL AND id <> p_user_id) THEN
    RETURN 'phone_in_use';
  END IF;
  UPDATE public.profiles SET phone = v_row.phone, phone_verified_at = now(), phone_verification_required = true
    WHERE id = p_user_id AND role = 'student';
  UPDATE public.student_phone_otp SET code_hash = '', expires_at = now() WHERE user_id = p_user_id;
  RETURN 'verified';
END;
$$;

REVOKE ALL ON FUNCTION public.reserve_student_phone_otp(uuid,text,text) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.cancel_student_phone_otp(uuid,text) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.confirm_student_phone_otp(uuid,text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.reserve_student_phone_otp(uuid,text,text) TO service_role;
GRANT EXECUTE ON FUNCTION public.cancel_student_phone_otp(uuid,text) TO service_role;
GRANT EXECUTE ON FUNCTION public.confirm_student_phone_otp(uuid,text) TO service_role;
