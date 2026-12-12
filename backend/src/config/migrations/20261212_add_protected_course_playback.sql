-- Protected course playback sessions. The service-role backend is the only
-- writer/reader; students never receive direct table access.
CREATE TABLE IF NOT EXISTS public.course_playback_sessions (
  id UUID PRIMARY KEY,
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  lesson_id UUID NOT NULL REFERENCES public.course_lessons(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  last_heartbeat_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  expires_at TIMESTAMPTZ NOT NULL,
  revoked_at TIMESTAMPTZ
);

ALTER TABLE public.course_playback_sessions ENABLE ROW LEVEL SECURITY;
CREATE INDEX IF NOT EXISTS idx_course_playback_sessions_active
  ON public.course_playback_sessions (user_id, last_heartbeat_at DESC)
  WHERE revoked_at IS NULL;
CREATE INDEX IF NOT EXISTS idx_course_playback_sessions_expiry
  ON public.course_playback_sessions (expires_at);
CREATE UNIQUE INDEX IF NOT EXISTS idx_course_playback_one_active_per_user
  ON public.course_playback_sessions (user_id)
  WHERE revoked_at IS NULL;

-- Private bucket for newly uploaded course videos. Existing ielts-assets
-- bucket remains unchanged because it also stores public images and audio.
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'course-videos',
  'course-videos',
  FALSE,
  52428800,
  ARRAY['video/mp4', 'video/webm', 'video/quicktime', 'video/x-m4v']
)
ON CONFLICT (id) DO UPDATE SET
  public = FALSE,
  file_size_limit = EXCLUDED.file_size_limit,
  allowed_mime_types = EXCLUDED.allowed_mime_types;

-- No anon/authenticated storage policies are intentionally created. Uploads
-- are via one-use signed upload tokens; playback is signed by the backend.
