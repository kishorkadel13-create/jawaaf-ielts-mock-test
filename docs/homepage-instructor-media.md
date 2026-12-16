# Good Answers video management

## Setup

1. Apply `backend/src/config/migrations/20261216_add_good_answers_videos.sql` in the Supabase SQL editor.
2. Optionally run `docs/good-answers-writing-draft.sql` to register the privately uploaded optimized Writing clip as a draft. Review it in Admin → Good Answers Videos, then publish explicitly.
3. Ensure the backend has `SUPABASE_URL`, `SUPABASE_ANON_KEY` and `SUPABASE_SERVICE_ROLE_KEY`. The service role remains server-side. The frontend must use the same Supabase project for authentication.
4. The migration creates the private `good-answers-media` bucket. If it already exists, verify it is private. The API refuses to upload to a public bucket.

The application defaults to a 50 MiB video cap. Set `HOMEPAGE_VIDEO_MAX_BYTES` to the permitted project limit, at most 262144000 bytes, after checking the Supabase dashboard. The API also respects the bucket limit when configured. Project-wide limits can be lower and are enforced by Supabase. The service key does not expose the project's global limit. No billing or global storage settings were changed.

## Workflow

Open `/admin/good-answers-videos`. Select or drop an MP4, choose one of five frames or a custom image, and upload as a draft. Preview and explicitly publish. Replacement archives the previous publication atomically. Unpublishing retains the asset. Thumbnail changes use a new path and preserve the video. Interrupted TUS uploads can be resumed by selecting the same file for the incomplete draft while the upload URL remains valid.

Storage policies restrict direct video uploads to the owning administrator's draft. Other access goes through the authenticated backend or short-lived signed playback URLs for published assets. Public URLs are refreshed on page load and on media errors. Existing premium course storage and permissions are unchanged.

## Local optimization

Run `scripts/optimize-good-answers-writing.sh` with FFmpeg installed. It creates `local-media/good-answers/ielts-writing-optimized.mp4` without overwriting the source or an existing output. The original remains at `frontend/public/videos/instructor/ielts-writing.mp4`. Neither is tracked. Review the output before publishing.

The original 212437000-byte upload returned HTTP 413. A 36452560-byte H.264/AAC, 1080×1920, 80.13-second fast-start copy was uploaded privately to `good-answers-media` for review. The bucket has no separate file-size limit configured; the exact project-wide maximum was not available through the Storage API. The observed rejection and successful upload establish a range, not the precise maximum.

The earlier temporary `homepage-instructor-media` prototype bucket was made private. It is retained for recovery and is unused by the application.
