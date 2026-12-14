-- Fix the start timestamp variable/column name collision in the original
-- Listening timeline RPC. Safe to run after the initial timeline migration.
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
  SELECT ua.* FROM public.user_attempts AS ua WHERE ua.id = p_attempt_id;
END;
$$;

REVOKE ALL ON FUNCTION public.start_listening_exam_timeline(UUID, INTEGER) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.start_listening_exam_timeline(UUID, INTEGER) TO service_role;
