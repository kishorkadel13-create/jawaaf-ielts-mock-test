-- Extend the existing private Hooty attachment system for two-way file sharing.
-- Historical attachment rows and storage paths are retained.
alter table public.support_message_attachments
  add column if not exists conversation_id uuid references public.support_conversations(id) on delete cascade,
  add column if not exists uploader_id uuid references public.profiles(id) on delete cascade;

update public.support_message_attachments a
set conversation_id = m.conversation_id,
    uploader_id = m.sender_id
from public.support_messages m
where a.message_id = m.id
  and (a.conversation_id is null or a.uploader_id is null);

alter table public.support_message_attachments
  alter column conversation_id set not null,
  alter column uploader_id set not null;

alter table public.support_message_attachments
  drop constraint if exists support_message_attachments_mime_type_check,
  drop constraint if exists support_message_attachments_size_bytes_check;

alter table public.support_message_attachments
  add constraint support_message_attachments_mime_type_check check (mime_type in (
    'application/pdf',
    'application/msword', 
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    'application/vnd.ms-excel',
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    'application/vnd.ms-powerpoint',
    'application/vnd.openxmlformats-officedocument.presentationml.presentation',
    'text/plain', 'image/png', 'image/jpeg', 'image/webp', 'audio/mpeg', 'audio/wav', 'audio/mp4'
  )),
  add constraint support_message_attachments_size_bytes_check check (size_bytes between 1 and 10485760);

create index if not exists support_attachments_conversation_idx
  on public.support_message_attachments(conversation_id, created_at);
create index if not exists support_attachments_uploader_idx
  on public.support_message_attachments(uploader_id, created_at desc);

-- Keep the current bucket private while widening its size and MIME allowlist.
update storage.buckets
set public = false,
    file_size_limit = 10485760,
    allowed_mime_types = array[
      'application/pdf',
      'application/msword',
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      'application/vnd.ms-excel',
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      'application/vnd.ms-powerpoint',
      'application/vnd.openxmlformats-officedocument.presentationml.presentation',
      'text/plain', 'image/png', 'image/jpeg', 'image/webp', 'audio/mpeg', 'audio/wav', 'audio/mp4'
    ]
where id = 'support-attachments';

-- Match attachment table access to the support conversation access rules.
drop policy if exists support_attachment_participants_read on public.support_message_attachments;
create policy support_attachment_participants_read on public.support_message_attachments
  for select using (
    exists (
      select 1
      from public.support_conversations c
      where c.id = conversation_id
        and (
          c.student_id = auth.uid()
          or c.assigned_to = auth.uid()
          or (c.assigned_to is null and c.status = 'open' and exists (
            select 1 from public.profiles p where p.id = auth.uid() and p.role = 'teacher'
          ))
          or exists (select 1 from public.profiles p where p.id = auth.uid() and p.role in ('admin','super_admin'))
        )
    )
  );
