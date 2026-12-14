-- Hooty FAQ and instructor support. Non-destructive; existing exam data is untouched.
create table if not exists public.hooty_faqs (
  id uuid primary key default gen_random_uuid(),
  question text not null check (length(question) between 3 and 240),
  answer text not null check (length(answer) between 2 and 5000),
  category text not null default 'General',
  keywords text[] not null default '{}',
  is_published boolean not null default false,
  sort_order integer not null default 0,
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create table if not exists public.support_conversations (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references public.profiles(id) on delete cascade,
  assigned_to uuid references public.profiles(id) on delete set null,
  subject text not null check (length(subject) between 3 and 180),
  category text not null check (category in ('Reading','Listening','Writing','Speaking','Account','Technical','General')),
  status text not null default 'open' check (status in ('open','assigned','resolved','closed')),
  last_message_at timestamptz not null default now(),
  created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create table if not exists public.support_messages (
  id uuid primary key default gen_random_uuid(),
  conversation_id uuid not null references public.support_conversations(id) on delete cascade,
  sender_id uuid not null references public.profiles(id) on delete cascade,
  sender_role text not null check (sender_role in ('student','teacher','admin','super_admin')),
  client_message_id uuid,
  body text not null check (length(body) between 1 and 5000),
  created_at timestamptz not null default now(),
  unique(sender_id, client_message_id)
);
create table if not exists public.support_message_attachments (
  id uuid primary key default gen_random_uuid(),
  message_id uuid not null references public.support_messages(id) on delete cascade,
  storage_path text not null unique,
  file_name text not null,
  mime_type text not null check (mime_type in ('image/png','image/jpeg','image/webp')),
  size_bytes integer not null check (size_bytes between 1 and 5242880),
  created_at timestamptz not null default now()
);
create table if not exists public.support_conversation_reads (
  conversation_id uuid not null references public.support_conversations(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  last_read_at timestamptz not null default now(), primary key(conversation_id,user_id)
);
create table if not exists public.support_assignment_history (
  id uuid primary key default gen_random_uuid(), conversation_id uuid not null references public.support_conversations(id) on delete cascade,
  changed_by uuid references public.profiles(id) on delete set null, assigned_to uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now()
);
create table if not exists public.hooty_unanswered_queries (
  id uuid primary key default gen_random_uuid(), query text not null check(length(query) between 2 and 500),
  page_path text, resolved_faq_id uuid references public.hooty_faqs(id) on delete set null,
  reviewed_at timestamptz, created_at timestamptz not null default now()
);
create table if not exists public.hooty_settings (
  key text primary key, value jsonb not null default '{}'::jsonb, updated_by uuid references public.profiles(id) on delete set null,
  updated_at timestamptz not null default now()
);
create index if not exists support_conversations_student_idx on public.support_conversations(student_id,last_message_at desc);
create index if not exists support_conversations_queue_idx on public.support_conversations(status,last_message_at desc);
create index if not exists support_messages_conversation_idx on public.support_messages(conversation_id,created_at);
create index if not exists hooty_faqs_public_idx on public.hooty_faqs(is_published,sort_order);

alter table public.hooty_faqs enable row level security;
alter table public.support_conversations enable row level security;
alter table public.support_messages enable row level security;
alter table public.support_message_attachments enable row level security;
alter table public.support_conversation_reads enable row level security;
alter table public.support_assignment_history enable row level security;
alter table public.hooty_unanswered_queries enable row level security;
alter table public.hooty_settings enable row level security;
drop policy if exists hooty_faq_published_read on public.hooty_faqs;
create policy hooty_faq_published_read on public.hooty_faqs for select using (is_published or exists(select 1 from public.profiles p where p.id=auth.uid() and p.role in ('admin','super_admin')));
drop policy if exists support_conversation_participants_read on public.support_conversations;
create policy support_conversation_participants_read on public.support_conversations for select using (
  student_id=auth.uid() or assigned_to=auth.uid() or exists(select 1 from public.profiles p where p.id=auth.uid() and p.role in ('admin','super_admin')) or (assigned_to is null and status='open' and exists(select 1 from public.profiles p where p.id=auth.uid() and p.role='teacher'))
);
drop policy if exists support_message_participants_read on public.support_messages;
create policy support_message_participants_read on public.support_messages for select using (exists(select 1 from public.support_conversations c where c.id=conversation_id and (c.student_id=auth.uid() or c.assigned_to=auth.uid() or (c.assigned_to is null and c.status='open' and exists(select 1 from public.profiles p where p.id=auth.uid() and p.role='teacher')) or exists(select 1 from public.profiles p where p.id=auth.uid() and p.role in ('admin','super_admin')))));
drop policy if exists support_attachment_participants_read on public.support_message_attachments;
create policy support_attachment_participants_read on public.support_message_attachments for select using (exists(select 1 from public.support_messages m join public.support_conversations c on c.id=m.conversation_id where m.id=message_id and (c.student_id=auth.uid() or c.assigned_to=auth.uid() or exists(select 1 from public.profiles p where p.id=auth.uid() and p.role in ('admin','super_admin')))));
drop policy if exists support_reads_own on public.support_conversation_reads;
create policy support_reads_own on public.support_conversation_reads for all using (user_id=auth.uid()) with check(user_id=auth.uid());

create or replace function public.claim_support_conversation(p_conversation_id uuid,p_user_id uuid)
returns public.support_conversations language plpgsql security definer set search_path=public as $$
declare result public.support_conversations;
begin
  if not exists(select 1 from public.profiles where id=p_user_id and role in ('teacher','admin','super_admin')) then raise exception 'Not authorized'; end if;
  update public.support_conversations set assigned_to=p_user_id,status='assigned',updated_at=now()
    where id=p_conversation_id and status='open' and assigned_to is null returning * into result;
  if result.id is null then raise exception 'Conversation has already been claimed'; end if;
  insert into public.support_assignment_history(conversation_id,changed_by,assigned_to) values(result.id,p_user_id,p_user_id);
  return result;
end; $$;
revoke all on function public.claim_support_conversation(uuid,uuid) from public,anon,authenticated;
grant execute on function public.claim_support_conversation(uuid,uuid) to service_role;

insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values('support-attachments','support-attachments',false,5242880,array['image/png','image/jpeg','image/webp'])
on conflict(id) do update set public=false,file_size_limit=5242880,allowed_mime_types=array['image/png','image/jpeg','image/webp'];

insert into public.hooty_faqs(question,answer,category,keywords,is_published,sort_order)
select v.question,v.answer,v.category,v.keywords,true,v.sort_order from (values
 ('What IELTS preparation plans are available?','Current packages and full details are listed on the Pricing page. Online Pro Access is NPR 6,500 for 90 days, and Premium IELTS Mentorship is NPR 10,000 for 90 days. Please check the Pricing page for the latest inclusions.','Pricing',array['price','cost','fee','package','plan','premium'],1),
 ('How do I request premium access?','Sign in, open Access Request from your student dashboard, and submit the request. The team will review it and update your account when it is approved.','Account',array['premium access','upgrade','request access','subscription'],2),
 ('Where can I find my test results?','Open Results or your attempt history from the student dashboard. Writing results that need instructor review appear after the instructor submits feedback.','Practice Tests',array['results','score','band','history','writing review'],3),
 ('Can I pause a listening exam?','Listening exam audio is designed to play once. During the exam, playback cannot be paused, rewound or forwarded. Check your headphones and connection before starting.','Listening',array['pause','audio','rewind','listening exam','headphones'],4),
 ('How do I access recorded courses?','Sign in and open Recorded Courses from your dashboard. Premium lessons require active course access; use Access Request if you need to request access.','Courses',array['course','recorded lesson','video','access'],5),
 ('How can I contact an IELTS instructor?','Open Ask Hooty, choose Ask an Instructor, then sign in and start a conversation. Replies remain in your conversation history.','Instructor Support',array['teacher','instructor','contact','human help','message'],6)
) as v(question,answer,category,keywords,sort_order)
where not exists(select 1 from public.hooty_faqs f where f.question=v.question);

do $$ begin
  if exists(select 1 from pg_publication where pubname='supabase_realtime') then
    if not exists(select 1 from pg_publication_tables where pubname='supabase_realtime' and schemaname='public' and tablename='support_messages') then
      alter publication supabase_realtime add table public.support_messages;
    end if;
    if not exists(select 1 from pg_publication_tables where pubname='supabase_realtime' and schemaname='public' and tablename='support_message_attachments') then
      alter publication supabase_realtime add table public.support_message_attachments;
    end if;
  end if;
end $$;
