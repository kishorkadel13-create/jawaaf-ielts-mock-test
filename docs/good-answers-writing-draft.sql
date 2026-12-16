-- Optional import of the optimized Writing asset already uploaded privately.
-- Run after 20261216_add_good_answers_videos.sql. This creates a draft only.
insert into public.good_answers_videos
  (id,module,video_path,thumbnail_path,original_filename,mime_type,file_size_bytes,
   duration_seconds,video_width,video_height,status,ready_at)
values
  ('570e3553-add9-4ddc-8c68-e1e726570d79','writing',
   'writing/570e3553-add9-4ddc-8c68-e1e726570d79/video.mp4',
   'writing/570e3553-add9-4ddc-8c68-e1e726570d79/thumbnail.png',
   'ielts-writing-optimized.mp4','video/mp4',36452560,80.13,1080,1920,'draft',now())
on conflict (id) do nothing;
