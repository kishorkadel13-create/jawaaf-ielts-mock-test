-- Apply in the Supabase SQL editor before enabling the admin module.
create table if not exists public.good_answers_videos (
  id uuid primary key default gen_random_uuid(),
  module text not null check (module in ('writing','reading')),
  video_path text not null unique,
  thumbnail_path text,
  original_filename text not null,
  mime_type text not null check (mime_type = 'video/mp4'),
  file_size_bytes bigint not null check (file_size_bytes > 0 and file_size_bytes <= 262144000),
  duration_seconds numeric check (duration_seconds > 0),
  video_width integer check (video_width > 0),
  video_height integer check (video_height > 0),
  status text not null default 'draft' check (status in ('draft','published','archived')),
  uploaded_by uuid references public.profiles(id) on delete set null,
  ready_at timestamptz,
  published_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create unique index if not exists good_answers_one_published
  on public.good_answers_videos(module) where status = 'published';
alter table public.good_answers_videos enable row level security;
revoke all on public.good_answers_videos from anon, authenticated;
grant all on public.good_answers_videos to service_role;

create or replace function public.good_answers_is_admin() returns boolean
language sql stable security definer set search_path = public, pg_temp as $$
  select exists(select 1 from public.profiles where id = auth.uid()
    and lower(trim(role::text)) in ('admin','super_admin'))
$$;
create or replace function public.good_answers_can_upload(object_name text) returns boolean
language sql stable security definer set search_path = public, pg_temp as $$
  select public.good_answers_is_admin() and exists (
    select 1 from public.good_answers_videos v
    where v.video_path = object_name and v.uploaded_by = auth.uid()
      and v.status = 'draft' and v.ready_at is null
  )
$$;
revoke all on function public.good_answers_is_admin() from public;
revoke all on function public.good_answers_can_upload(text) from public;
grant execute on function public.good_answers_is_admin() to authenticated;
grant execute on function public.good_answers_can_upload(text) to anon, authenticated;

insert into storage.buckets (id, name, public, allowed_mime_types)
values ('good-answers-media','good-answers-media',false,
  array['video/mp4','image/webp','image/png','image/jpeg'])
on conflict (id) do nothing;

-- Only the server creates draft records. Admins may upload to their own draft video path.
drop policy if exists good_answers_draft_insert on storage.objects;
create policy good_answers_draft_insert on storage.objects for insert to authenticated
  with check (bucket_id = 'good-answers-media' and public.good_answers_can_upload(name));
drop policy if exists good_answers_draft_read on storage.objects;
create policy good_answers_draft_read on storage.objects for select to authenticated
  using (bucket_id = 'good-answers-media' and public.good_answers_can_upload(name));

create or replace function public.publish_good_answers_video(p_id uuid)
returns void language plpgsql security definer set search_path = public, pg_temp as $$
declare v public.good_answers_videos;
begin
  select * into v from public.good_answers_videos where id = p_id;
  if not found then raise exception 'Video not found'; end if;
  perform pg_advisory_xact_lock(hashtext('good_answers_' || v.module));
  select * into v from public.good_answers_videos where id = p_id for update;
  if v.status = 'archived' or v.ready_at is null or v.thumbnail_path is null then
    raise exception 'Video must be ready with a thumbnail';
  end if;
  update public.good_answers_videos set status='archived', updated_at=now()
    where module=v.module and status='published' and id<>p_id;
  update public.good_answers_videos set status='published', published_at=now(), updated_at=now() where id=p_id;
end $$;
revoke all on function public.publish_good_answers_video(uuid) from public, anon, authenticated;
grant execute on function public.publish_good_answers_video(uuid) to service_role;

-- Existing broad policies must not grant access to this private bucket.
drop policy if exists good_answers_select_guard on storage.objects;
create policy good_answers_select_guard on storage.objects as restrictive for select to anon, authenticated
  using (bucket_id <> 'good-answers-media' or public.good_answers_can_upload(name));
drop policy if exists good_answers_insert_guard on storage.objects;
create policy good_answers_insert_guard on storage.objects as restrictive for insert to anon, authenticated
  with check (bucket_id <> 'good-answers-media' or public.good_answers_can_upload(name));
drop policy if exists good_answers_update_guard on storage.objects;
create policy good_answers_update_guard on storage.objects as restrictive for update to anon, authenticated
  using (bucket_id <> 'good-answers-media') with check (bucket_id <> 'good-answers-media');
drop policy if exists good_answers_delete_guard on storage.objects;
create policy good_answers_delete_guard on storage.objects as restrictive for delete to anon, authenticated
  using (bucket_id <> 'good-answers-media');
