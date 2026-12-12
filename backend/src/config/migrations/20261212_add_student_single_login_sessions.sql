-- One active application login session per student account.
-- Apply this as a separate migration; no existing playback migration is rerun.
ALTER TABLE public.profiles DROP CONSTRAINT IF EXISTS profiles_role_check;
ALTER TABLE public.profiles
  ADD CONSTRAINT profiles_role_check
  CHECK (role IN ('student', 'admin', 'super_admin', 'teacher'));

CREATE OR REPLACE FUNCTION public.prevent_profile_role_self_update()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  IF current_user = 'authenticated' AND NEW.role IS DISTINCT FROM OLD.role THEN
    RAISE EXCEPTION 'Profile roles can only be changed by an authorized administrator.'
      USING ERRCODE = '42501';
  END IF;
  RETURN NEW;
END;
$$;
DROP TRIGGER IF EXISTS prevent_profile_role_self_update ON public.profiles;
CREATE TRIGGER prevent_profile_role_self_update
  BEFORE UPDATE OF role ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.prevent_profile_role_self_update();

CREATE TABLE IF NOT EXISTS public.student_login_sessions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  auth_session_id UUID NOT NULL UNIQUE,
  device_category TEXT NOT NULL DEFAULT 'unknown',
  browser_name TEXT NOT NULL DEFAULT 'unknown',
  logged_in_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  last_active_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  expires_at TIMESTAMPTZ NOT NULL,
  revoked_at TIMESTAMPTZ,
  revoked_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  revocation_reason TEXT
);

ALTER TABLE public.student_login_sessions ENABLE ROW LEVEL SECURITY;
CREATE INDEX IF NOT EXISTS idx_student_login_sessions_recent
  ON public.student_login_sessions (last_active_at DESC);
CREATE UNIQUE INDEX IF NOT EXISTS idx_student_login_one_active
  ON public.student_login_sessions (user_id) WHERE revoked_at IS NULL;
REVOKE ALL ON public.student_login_sessions FROM anon, authenticated;
GRANT ALL ON public.student_login_sessions TO service_role;

CREATE TABLE IF NOT EXISTS public.student_login_session_settings (
  singleton BOOLEAN PRIMARY KEY DEFAULT TRUE CHECK (singleton),
  inactivity_timeout_minutes INTEGER NOT NULL DEFAULT 30 CHECK (inactivity_timeout_minutes BETWEEN 5 AND 1440)
);
INSERT INTO public.student_login_session_settings (singleton, inactivity_timeout_minutes)
VALUES (TRUE, 30) ON CONFLICT (singleton) DO NOTHING;
ALTER TABLE public.student_login_session_settings ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.student_login_session_settings FROM anon, authenticated;
GRANT ALL ON public.student_login_session_settings TO service_role;

-- Claims and activity are serialized per user so concurrent login attempts
-- cannot both create an active student session.
CREATE OR REPLACE FUNCTION public.claim_student_login_session(
  p_user_id UUID,
  p_auth_session_id UUID,
  p_device_category TEXT,
  p_browser_name TEXT
) RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_role TEXT;
  v_existing public.student_login_sessions%ROWTYPE;
  v_idle_timeout INTERVAL;
BEGIN
  SELECT role INTO v_role FROM public.profiles WHERE id = p_user_id;
  IF v_role IS DISTINCT FROM 'student' THEN
    RETURN jsonb_build_object('status', 'exempt');
  END IF;
  SELECT make_interval(mins => inactivity_timeout_minutes) INTO v_idle_timeout
    FROM public.student_login_session_settings WHERE singleton = TRUE;
  v_idle_timeout := coalesce(v_idle_timeout, INTERVAL '30 minutes');

  PERFORM pg_advisory_xact_lock(hashtextextended(p_user_id::TEXT, 0));

  SELECT * INTO v_existing FROM public.student_login_sessions
  WHERE auth_session_id = p_auth_session_id
  FOR UPDATE;
  IF FOUND THEN
    IF v_existing.user_id <> p_user_id OR v_existing.revoked_at IS NOT NULL
       OR v_existing.expires_at <= NOW() OR v_existing.last_active_at <= NOW() - v_idle_timeout THEN
      RETURN jsonb_build_object('status', 'revoked');
    END IF;
    UPDATE public.student_login_sessions
      SET last_active_at = NOW(), expires_at = NOW() + v_idle_timeout
      WHERE id = v_existing.id;
    RETURN jsonb_build_object('status', 'accepted', 'session_id', v_existing.id);
  END IF;

  UPDATE public.student_login_sessions
    SET revoked_at = NOW(), revocation_reason = 'inactivity_timeout'
    WHERE user_id = p_user_id AND revoked_at IS NULL
      AND (expires_at <= NOW() OR last_active_at <= NOW() - v_idle_timeout);

  SELECT * INTO v_existing FROM public.student_login_sessions
  WHERE user_id = p_user_id AND revoked_at IS NULL
  FOR UPDATE;
  IF FOUND THEN
    RETURN jsonb_build_object(
      'status', 'conflict',
      'session', jsonb_build_object(
        'device_category', v_existing.device_category,
        'browser_name', v_existing.browser_name,
        'logged_in_at', v_existing.logged_in_at,
        'last_active_at', v_existing.last_active_at
      )
    );
  END IF;

  INSERT INTO public.student_login_sessions
    (user_id, auth_session_id, device_category, browser_name, expires_at)
  VALUES
    (p_user_id, p_auth_session_id, left(coalesce(p_device_category, 'unknown'), 20),
     left(coalesce(p_browser_name, 'unknown'), 40), NOW() + v_idle_timeout)
  RETURNING * INTO v_existing;
  RETURN jsonb_build_object('status', 'accepted', 'session_id', v_existing.id);
END;
$$;

CREATE OR REPLACE FUNCTION public.touch_student_login_session(
  p_user_id UUID,
  p_auth_session_id UUID
) RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_updated UUID;
  v_idle_timeout INTERVAL;
BEGIN
  SELECT make_interval(mins => inactivity_timeout_minutes) INTO v_idle_timeout
    FROM public.student_login_session_settings WHERE singleton = TRUE;
  v_idle_timeout := coalesce(v_idle_timeout, INTERVAL '30 minutes');
  UPDATE public.student_login_sessions
    SET last_active_at = NOW(), expires_at = NOW() + v_idle_timeout
    WHERE user_id = p_user_id AND auth_session_id = p_auth_session_id
      AND revoked_at IS NULL AND expires_at > NOW()
      AND last_active_at > NOW() - v_idle_timeout
  RETURNING id INTO v_updated;
  RETURN v_updated IS NOT NULL;
END;
$$;

REVOKE ALL ON FUNCTION public.claim_student_login_session(UUID, UUID, TEXT, TEXT) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.touch_student_login_session(UUID, UUID) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.claim_student_login_session(UUID, UUID, TEXT, TEXT) TO service_role;
GRANT EXECUTE ON FUNCTION public.touch_student_login_session(UUID, UUID) TO service_role;

-- Students using the public Supabase key are subject to the same app-session
-- check as API requests. Other verified roles preserve existing RLS behavior.
CREATE OR REPLACE FUNCTION public.student_app_session_is_active()
RETURNS BOOLEAN
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_role TEXT;
  v_auth_session_id TEXT;
  v_idle_timeout INTERVAL;
BEGIN
  IF auth.uid() IS NULL THEN RETURN FALSE; END IF;
  SELECT role INTO v_role FROM public.profiles WHERE id = auth.uid();
  IF v_role IS NULL THEN RETURN FALSE; END IF;
  IF v_role <> 'student' THEN RETURN TRUE; END IF;
  SELECT make_interval(mins => inactivity_timeout_minutes) INTO v_idle_timeout
    FROM public.student_login_session_settings WHERE singleton = TRUE;
  v_idle_timeout := coalesce(v_idle_timeout, INTERVAL '30 minutes');

  v_auth_session_id := auth.jwt() ->> 'session_id';
  IF v_auth_session_id IS NULL THEN RETURN FALSE; END IF;
  RETURN EXISTS (
    SELECT 1 FROM public.student_login_sessions s
    WHERE s.user_id = auth.uid()
      AND s.auth_session_id::TEXT = v_auth_session_id
      AND s.revoked_at IS NULL
      AND s.expires_at > NOW()
      AND s.last_active_at > NOW() - v_idle_timeout
  );
END;
$$;
REVOKE ALL ON FUNCTION public.student_app_session_is_active() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.student_app_session_is_active() TO authenticated, service_role;

DO $$
DECLARE
  t RECORD;
BEGIN
  FOR t IN
    SELECT c.relname
    FROM pg_class c
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE n.nspname = 'public' AND c.relkind = 'r' AND c.relrowsecurity
      AND c.relname <> 'student_login_sessions'
  LOOP
    EXECUTE format('DROP POLICY IF EXISTS student_active_app_session_required ON public.%I', t.relname);
    EXECUTE format(
      'CREATE POLICY student_active_app_session_required ON public.%I AS RESTRICTIVE FOR ALL TO authenticated USING (public.student_app_session_is_active()) WITH CHECK (public.student_app_session_is_active())',
      t.relname
    );
  END LOOP;
END;
$$;

DROP POLICY IF EXISTS student_active_app_session_required ON storage.objects;
CREATE POLICY student_active_app_session_required ON storage.objects
  AS RESTRICTIVE FOR ALL TO authenticated
  USING (public.student_app_session_is_active())
  WITH CHECK (public.student_app_session_is_active());
