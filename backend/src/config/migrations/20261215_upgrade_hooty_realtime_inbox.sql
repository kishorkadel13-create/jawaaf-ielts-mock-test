-- Add per-participant read cursors and query helpers for the existing Hooty support tables.
-- This migration preserves all existing conversations and messages.
alter table public.support_conversation_reads
  add column if not exists last_read_message_id uuid references public.support_messages(id) on delete set null;

alter table public.support_conversations
  add column if not exists last_student_message_at timestamptz,
  add column if not exists last_instructor_reply_at timestamptz,
  add column if not exists resolved_at timestamptz,
  add column if not exists reopened_at timestamptz;

create index if not exists support_messages_unread_idx
  on public.support_messages(conversation_id, sender_role, created_at, id);
create index if not exists support_conversations_assignee_activity_idx
  on public.support_conversations(assigned_to, last_message_at desc);
create index if not exists support_conversation_reads_user_idx
  on public.support_conversation_reads(user_id, conversation_id, last_read_at desc);

-- Seed activity cursors from existing message history without changing status or records.
with latest as (
  select conversation_id,
    max(created_at) filter (where sender_role = 'student') as student_at,
    max(created_at) filter (where sender_role in ('teacher','admin','super_admin')) as instructor_at
  from public.support_messages
  group by conversation_id
)
update public.support_conversations c
set last_student_message_at = coalesce(c.last_student_message_at, latest.student_at),
    last_instructor_reply_at = coalesce(c.last_instructor_reply_at, latest.instructor_at)
from latest
where c.id = latest.conversation_id;

create or replace function public.track_support_message_activity()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  update public.support_conversations c
  set last_message_at = greatest(c.last_message_at, new.created_at),
      updated_at = greatest(c.updated_at, new.created_at),
      last_student_message_at = case when new.sender_role = 'student' then greatest(coalesce(c.last_student_message_at, '-infinity'::timestamptz), new.created_at) else c.last_student_message_at end,
      last_instructor_reply_at = case when new.sender_role in ('teacher','admin','super_admin') then greatest(coalesce(c.last_instructor_reply_at, '-infinity'::timestamptz), new.created_at) else c.last_instructor_reply_at end,
      status = case
        when new.sender_role = 'student' and c.status in ('resolved','closed') then case when c.assigned_to is null then 'open' else 'assigned' end
        else c.status
      end,
      resolved_at = case when new.sender_role = 'student' then null else c.resolved_at end,
      reopened_at = case when new.sender_role = 'student' and c.status in ('resolved','closed') then new.created_at else c.reopened_at end
  where c.id = new.conversation_id;
  return new;
end;
$$;
drop trigger if exists support_message_activity_after_insert on public.support_messages;
create trigger support_message_activity_after_insert
  after insert on public.support_messages
  for each row execute function public.track_support_message_activity();

create or replace function public.mark_support_conversation_read(
  p_user_id uuid,
  p_conversation_id uuid,
  p_message_id uuid
)
returns timestamptz
language plpgsql
security definer
set search_path = public
as $$
declare
  target_time timestamptz;
  current_user_id uuid;
begin
  select id into current_user_id from public.profiles where id = p_user_id;
  if current_user_id is null then raise exception 'Not authorized'; end if;
  select created_at into target_time from public.support_messages
    where id = p_message_id and conversation_id = p_conversation_id;
  if target_time is null then raise exception 'Message not found in conversation'; end if;
  insert into public.support_conversation_reads(conversation_id,user_id,last_read_at,last_read_message_id)
    values(p_conversation_id,p_user_id,target_time,p_message_id)
  on conflict(conversation_id,user_id) do update
    set last_read_at = excluded.last_read_at,
        last_read_message_id = excluded.last_read_message_id
    where (public.support_conversation_reads.last_read_at, coalesce(public.support_conversation_reads.last_read_message_id, '00000000-0000-0000-0000-000000000000'::uuid))
        < (excluded.last_read_at, excluded.last_read_message_id);
  return target_time;
end;
$$;

create or replace function public.get_support_conversation_inbox(
  p_user_id uuid,
  p_role text,
  p_filter text default 'all',
  p_search text default null,
  p_sort text default 'latest',
  p_limit integer default 25,
  p_offset integer default 0
)
returns table (
  id uuid, student_id uuid, assigned_to uuid, subject text, category text, status text,
  last_message_at timestamptz, created_at timestamptz, updated_at timestamptz, resolved_at timestamptz,
  student jsonb, assignee jsonb, latest_message jsonb, unread_count bigint, awaiting_reply boolean,
  pending_since timestamptz
)
language sql
stable
security definer
set search_path = public
as $$
  with scoped as (
    select c.*, jsonb_build_object('id',s.id,'full_name',s.full_name,'email',s.email) as student_data,
      case when a.id is null then null else jsonb_build_object('id',a.id,'full_name',a.full_name) end as assignee_data,
      latest.id as latest_id, latest.body as latest_body, latest.sender_id as latest_sender_id,
      latest.sender_role as latest_sender_role, latest.created_at as latest_created_at,
      reads.last_read_at, reads.last_read_message_id,
      (latest.sender_role = 'student' and c.status not in ('resolved','closed')) as is_awaiting,
      case when latest.sender_role = 'student' and c.status not in ('resolved','closed') then latest.created_at else null end as pending_at
    from public.support_conversations c
    join public.profiles s on s.id = c.student_id
    left join public.profiles a on a.id = c.assigned_to
    left join lateral (
      select m.id,m.body,m.sender_id,m.sender_role,m.created_at
      from public.support_messages m where m.conversation_id = c.id
      order by m.created_at desc,m.id desc limit 1
    ) latest on true
    left join public.support_conversation_reads reads on reads.conversation_id = c.id and reads.user_id = p_user_id
    where (p_role = 'student' and c.student_id = p_user_id)
       or (p_role = 'teacher' and (c.assigned_to = p_user_id or (c.assigned_to is null and c.status = 'open')))
       or (p_role in ('admin','super_admin'))
  ), enriched as (
    select s.*,
      (select count(*) from public.support_messages m
       where m.conversation_id = s.id
         and ((p_role = 'student' and m.sender_role in ('teacher','admin','super_admin'))
           or (p_role in ('teacher','admin','super_admin') and m.sender_role = 'student'))
         and (s.last_read_at is null or (m.created_at,m.id) > (s.last_read_at,coalesce(s.last_read_message_id,'00000000-0000-0000-0000-000000000000'::uuid)))
      ) as unread
    from scoped s
  )
  select e.id,e.student_id,e.assigned_to,e.subject,e.category,e.status,e.last_message_at,e.created_at,e.updated_at,e.resolved_at,
    e.student_data,e.assignee_data,
    case when e.latest_id is null then null else jsonb_build_object('id',e.latest_id,'body',e.latest_body,'sender_id',e.latest_sender_id,'sender_role',e.latest_sender_role,'created_at',e.latest_created_at) end,
    e.unread,e.is_awaiting,e.pending_at
  from enriched e
  where (p_search is null or p_search = '' or e.subject ilike '%' || p_search || '%' or coalesce(e.student_data->>'full_name','') ilike '%' || p_search || '%' or coalesce(e.student_data->>'email','') ilike '%' || p_search || '%')
    and (p_filter is null or p_filter = 'all'
      or (p_filter = 'unread' and e.unread > 0)
      or (p_filter = 'awaiting_reply' and e.is_awaiting)
      or (p_filter = 'replied' and e.latest_sender_role in ('teacher','admin','super_admin') and e.status not in ('resolved','closed'))
      or (p_filter = 'resolved' and e.status in ('resolved','closed'))
      or (p_filter = 'assigned_to_me' and e.assigned_to = p_user_id)
      or (p_filter = 'unassigned' and e.assigned_to is null and e.status = 'open'))
  order by case when p_sort = 'oldest_pending' and e.is_awaiting then e.pending_at else null end asc nulls last,
    case when p_sort <> 'oldest_pending' then e.last_message_at else null end desc,
    e.id desc
  limit least(greatest(coalesce(p_limit,25),1),100) offset greatest(coalesce(p_offset,0),0);
$$;

create or replace function public.get_support_unread_counts(p_user_id uuid, p_role text)
returns jsonb
language sql
stable
security definer
set search_path = public
as $$
  with scoped as (
    select c.id,c.assigned_to,c.status,latest.sender_role,
      (latest.sender_role = 'student' and c.status not in ('resolved','closed')) as awaiting_reply,
      coalesce(unread.count,0) as unread_count
    from public.support_conversations c
    left join public.support_conversation_reads reads on reads.conversation_id=c.id and reads.user_id=p_user_id
    left join lateral (
      select m.sender_role from public.support_messages m where m.conversation_id=c.id
      order by m.created_at desc,m.id desc limit 1
    ) latest on true
    left join lateral (
      select count(*) as count from public.support_messages m
      where m.conversation_id=c.id
        and ((p_role='student' and m.sender_role in ('teacher','admin','super_admin'))
          or (p_role in ('teacher','admin','super_admin') and m.sender_role='student'))
        and (reads.last_read_at is null or (m.created_at,m.id) > (reads.last_read_at,coalesce(reads.last_read_message_id,'00000000-0000-0000-0000-000000000000'::uuid)))
    ) unread on true
    where (p_role='student' and c.student_id=p_user_id)
       or (p_role='teacher' and (c.assigned_to=p_user_id or (c.assigned_to is null and c.status='open')))
       or (p_role in ('admin','super_admin'))
  )
  select jsonb_build_object(
    'unread_messages',coalesce(sum(unread_count),0),
    'unread_conversations',count(*) filter (where unread_count > 0),
    'awaiting_reply',count(*) filter (where awaiting_reply),
    'total',count(*),
    'resolved',count(*) filter (where status in ('resolved','closed')),
    'unassigned',count(*) filter (where assigned_to is null and status = 'open')
  ) from scoped;
$$;

revoke all on function public.mark_support_conversation_read(uuid,uuid,uuid) from public,anon,authenticated;
revoke all on function public.get_support_conversation_inbox(uuid,text,text,text,text,integer,integer) from public,anon,authenticated;
revoke all on function public.get_support_unread_counts(uuid,text) from public,anon,authenticated;
grant execute on function public.mark_support_conversation_read(uuid,uuid,uuid) to service_role;
grant execute on function public.get_support_conversation_inbox(uuid,text,text,text,text,integer,integer) to service_role;
grant execute on function public.get_support_unread_counts(uuid,text) to service_role;

create or replace function public.get_support_admin_metrics()
returns jsonb
language sql
stable
security definer
set search_path = public
as $$
  with ordered_messages as (
    select m.*, lag(m.sender_role) over(partition by m.conversation_id order by m.created_at,m.id) as previous_role
    from public.support_messages m
  ), student_cycles as (
    select m.conversation_id,m.id,m.created_at
    from ordered_messages m
    where m.sender_role='student' and coalesce(m.previous_role,'')<>'student'
  ), responses as (
    select cycle.conversation_id,reply.sender_id as instructor_id,
      extract(epoch from (reply.created_at-cycle.created_at))::numeric as response_seconds
    from student_cycles cycle
    join lateral (
      select m.sender_id,m.created_at from public.support_messages m
      where m.conversation_id=cycle.conversation_id and m.sender_role in ('teacher','admin','super_admin')
        and (m.created_at,m.id)>(cycle.created_at,cycle.id)
      order by m.created_at,m.id limit 1
    ) reply on true
  ), instructor_stats as (
    select p.id,p.full_name,p.email,
      count(distinct c.id) filter(where c.status in ('open','assigned')) as assigned_count,
      count(distinct c.id) filter(where c.status not in ('resolved','closed') and latest.sender_role='student') as awaiting_count,
      count(distinct c.id) filter(where c.status in ('resolved','closed')) as resolved_count,
      (select count(*) from public.support_messages sm where sm.sender_id=p.id and sm.sender_role in ('teacher','admin','super_admin') and sm.created_at>=date_trunc('day',now())) as replied_today,
      (select round(avg(r.response_seconds)) from responses r where r.instructor_id=p.id) as avg_response_seconds
    from public.profiles p
    left join public.support_conversations c on c.assigned_to=p.id
    left join lateral(select sm.sender_role from public.support_messages sm where sm.conversation_id=c.id order by sm.created_at desc,sm.id desc limit 1) latest on true
    where p.role in ('teacher','admin','super_admin')
    group by p.id,p.full_name,p.email
  ), pending as (
    select c.id,c.subject,c.last_student_message_at,s.full_name as student_name
    from public.support_conversations c
    join public.profiles s on s.id=c.student_id
    where c.status not in ('resolved','closed') and c.last_student_message_at is not null
      and (c.last_instructor_reply_at is null or c.last_student_message_at>c.last_instructor_reply_at)
    order by c.last_student_message_at asc limit 1
  )
  select jsonb_build_object(
    'instructors',(select coalesce(jsonb_agg(jsonb_build_object(
      'id',id,'full_name',full_name,'email',email,'assigned',assigned_count,'awaiting_reply',awaiting_count,
      'replied_today',replied_today,'resolved',resolved_count,'avg_response_seconds',avg_response_seconds
    ) order by awaiting_count desc,assigned_count desc),'[]'::jsonb) from instructor_stats),
    'longest_pending',(select case when id is null then null else jsonb_build_object('id',id,'subject',subject,'student_name',student_name,'pending_since',last_student_message_at) end from pending),
    'reopened_today',(select count(*) from public.support_conversations where reopened_at>=date_trunc('day',now()))
  );
$$;
revoke all on function public.get_support_admin_metrics() from public,anon,authenticated;
grant execute on function public.get_support_admin_metrics() to service_role;

do $$ begin
  if exists(select 1 from pg_publication where pubname='supabase_realtime') then
    if not exists(select 1 from pg_publication_tables where pubname='supabase_realtime' and schemaname='public' and tablename='support_conversation_reads') then
      alter publication supabase_realtime add table public.support_conversation_reads;
    end if;
    if not exists(select 1 from pg_publication_tables where pubname='supabase_realtime' and schemaname='public' and tablename='notifications') then
      alter publication supabase_realtime add table public.notifications;
    end if;
  end if;
end $$;
