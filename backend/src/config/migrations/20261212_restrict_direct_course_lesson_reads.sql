-- Keep student lesson metadata and video source URLs behind the application API.
-- Backend service-role queries bypass RLS; admin/teacher API access remains intact.
-- This prevents anon/authenticated clients from selecting full lesson rows,
-- including legacy public storage paths and Google Drive URLs, directly via PostgREST.
DROP POLICY IF EXISTS "Published course lessons are readable" ON public.course_lessons;

-- The existing "Admins manage course lessons" policy remains in place for
-- authenticated admins and teachers. Students receive lesson data through the
-- API, which applies subscription/demo checks and redacts protected sources.
