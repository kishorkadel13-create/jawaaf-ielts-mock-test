-- Durable, attempt-scoped Listening timeline. Existing attempts are left
-- untouched; an attempt gets a timeline only after the student starts it.
ALTER TABLE public.user_attempts
  ADD COLUMN IF NOT EXISTS listening_audio_duration_seconds INTEGER,
  ADD COLUMN IF NOT EXISTS listening_audio_started_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS listening_audio_ends_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS listening_review_ends_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS listening_exam_phase TEXT NOT NULL DEFAULT 'not_started'
    CHECK (listening_exam_phase IN ('not_started', 'audio_playing', 'answer_review', 'section_completed')),
  ADD COLUMN IF NOT EXISTS listening_completion_notice_acknowledged_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS listening_finalization_status TEXT NOT NULL DEFAULT 'pending'
    CHECK (listening_finalization_status IN ('pending', 'processing', 'failed', 'completed')),
  ADD COLUMN IF NOT EXISTS listening_finalization_attempted_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS listening_completed_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS listening_score NUMERIC,
  ADD COLUMN IF NOT EXISTS listening_scored_at TIMESTAMPTZ;

CREATE INDEX IF NOT EXISTS idx_user_attempts_listening_expiry
  ON public.user_attempts (listening_review_ends_at)
  WHERE status = 'progress' AND listening_review_ends_at IS NOT NULL;

CREATE OR REPLACE FUNCTION public.start_listening_exam_timeline(
  p_attempt_id UUID,
  p_audio_duration_seconds INTEGER
)
RETURNS SETOF public.user_attempts
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE v_started_at TIMESTAMPTZ := NOW();
BEGIN
  IF p_audio_duration_seconds < 1 OR p_audio_duration_seconds > 10800 THEN
    RAISE EXCEPTION 'Invalid Listening audio duration';
  END IF;

  UPDATE public.user_attempts
  SET listening_audio_duration_seconds = p_audio_duration_seconds,
      listening_audio_started_at = v_started_at,
      listening_audio_ends_at = v_started_at + make_interval(secs => p_audio_duration_seconds),
      listening_review_ends_at = v_started_at + make_interval(secs => p_audio_duration_seconds + 180),
      listening_exam_phase = 'audio_playing',
      listening_completion_notice_acknowledged_at = NULL,
      listening_finalization_status = 'pending',
      listening_finalization_attempted_at = NULL,
      listening_completed_at = NULL,
      listening_score = NULL,
      listening_scored_at = NULL
  WHERE id = p_attempt_id
    AND status = 'progress'
    AND listening_audio_started_at IS NULL;

  RETURN QUERY
  SELECT * FROM public.user_attempts WHERE id = p_attempt_id;
END;
$$;

CREATE OR REPLACE FUNCTION public.acknowledge_listening_completion_notice(p_attempt_id UUID)
RETURNS SETOF public.user_attempts
LANGUAGE sql
SECURITY DEFINER
SET search_path = public
AS $$
  UPDATE public.user_attempts
  SET listening_completion_notice_acknowledged_at = COALESCE(listening_completion_notice_acknowledged_at, NOW())
  WHERE id = p_attempt_id
    AND status = 'progress'
    AND listening_review_ends_at > NOW()
  RETURNING *;
$$;

CREATE OR REPLACE FUNCTION public.claim_listening_attempt_finalization(p_attempt_id UUID)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  affected_rows INTEGER := 0;
BEGIN
  UPDATE public.user_attempts
  SET listening_finalization_status = 'processing',
      listening_finalization_attempted_at = NOW()
  WHERE id = p_attempt_id
    AND status = 'progress'
    AND listening_review_ends_at <= NOW()
    AND (
      listening_finalization_status IN ('pending', 'failed')
      OR (listening_finalization_status = 'processing' AND listening_finalization_attempted_at < NOW() - INTERVAL '5 minutes')
    );
  GET DIAGNOSTICS affected_rows = ROW_COUNT;
  RETURN affected_rows > 0;
END;
$$;

CREATE OR REPLACE FUNCTION public.claim_expired_listening_attempts(p_batch_size INTEGER DEFAULT 25)
RETURNS SETOF UUID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  RETURN QUERY
  WITH candidates AS (
    SELECT a.id
    FROM public.user_attempts a
    WHERE a.status = 'progress'
      AND a.listening_audio_started_at IS NOT NULL
      AND a.listening_review_ends_at <= NOW()
      AND (
        a.listening_finalization_status IN ('pending', 'failed')
        OR (a.listening_finalization_status = 'processing' AND a.listening_finalization_attempted_at < NOW() - INTERVAL '5 minutes')
      )
      AND NOT EXISTS (
        SELECT 1
        FROM public.test_sections ts
        WHERE ts.mock_test_id = a.mock_test_id AND ts.type <> 'listening'
      )
    ORDER BY a.listening_review_ends_at
    FOR UPDATE SKIP LOCKED
    LIMIT GREATEST(1, LEAST(p_batch_size, 100))
  ), claimed AS (
    UPDATE public.user_attempts a
    SET listening_finalization_status = 'processing', listening_finalization_attempted_at = NOW()
    FROM candidates c
    WHERE a.id = c.id
    RETURNING a.id
  )
  SELECT id FROM claimed;
END;
$$;

CREATE OR REPLACE FUNCTION public.complete_expired_listening_sections(p_batch_size INTEGER DEFAULT 100)
RETURNS INTEGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE affected_rows INTEGER := 0;
BEGIN
  WITH candidates AS (
    SELECT a.id
    FROM public.user_attempts a
    WHERE a.status = 'progress'
      AND a.listening_review_ends_at <= NOW()
      AND a.listening_exam_phase <> 'section_completed'
      AND EXISTS (SELECT 1 FROM public.test_sections ts WHERE ts.mock_test_id = a.mock_test_id AND ts.type = 'listening')
      AND EXISTS (SELECT 1 FROM public.test_sections ts WHERE ts.mock_test_id = a.mock_test_id AND ts.type <> 'listening')
    ORDER BY a.listening_review_ends_at
    FOR UPDATE SKIP LOCKED
    LIMIT GREATEST(1, LEAST(p_batch_size, 500))
  )
  UPDATE public.user_attempts a
  SET listening_exam_phase = 'section_completed', listening_completed_at = COALESCE(a.listening_completed_at, NOW())
  FROM candidates c
  WHERE a.id = c.id;
  GET DIAGNOSTICS affected_rows = ROW_COUNT;
  RETURN affected_rows;
END;
$$;

REVOKE ALL ON FUNCTION public.start_listening_exam_timeline(UUID, INTEGER) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.acknowledge_listening_completion_notice(UUID) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.claim_listening_attempt_finalization(UUID) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.claim_expired_listening_attempts(INTEGER) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.complete_expired_listening_sections(INTEGER) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.start_listening_exam_timeline(UUID, INTEGER) TO service_role;
GRANT EXECUTE ON FUNCTION public.acknowledge_listening_completion_notice(UUID) TO service_role;
GRANT EXECUTE ON FUNCTION public.claim_listening_attempt_finalization(UUID) TO service_role;
GRANT EXECUTE ON FUNCTION public.claim_expired_listening_attempts(INTEGER) TO service_role;
GRANT EXECUTE ON FUNCTION public.complete_expired_listening_sections(INTEGER) TO service_role;

-- Cron invocation uses Supabase Vault values configured by the operator.
-- See the implementation report for the exact secret names and schedule command.
