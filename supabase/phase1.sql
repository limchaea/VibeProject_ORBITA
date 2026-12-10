-- ROLEORY Phase 1 · Apply once to a fresh Supabase PostgreSQL 15+ project.
-- Preview SQLite/JSON records are not migrated by this script.
begin;
set local search_path = pg_catalog, public;
create domain public.roleory_date as date
  check (value between date '0001-01-01' and date '9999-12-31');
create domain public.roleory_local_time as time without time zone
  check (value < time '24:00' and extract(second from value) = 0);
create domain public.roleory_web_url as text
  check (char_length(value) <= 2048
         and value ~* '^https?://[^[:space:]/?#]+[^[:space:]]*$'
         and value !~ '[[:cntrl:]]');
create type public.roleory_skill_level as enum ('학습 중', '활용 가능', '숙련');
create type public.roleory_todo_priority as enum ('높음', '보통', '낮음');
create type public.roleory_event_category as enum ('개인', '학습', '면접', '마감');
create type public.roleory_activity_category as enum
  ('교육', '자격증', '스터디', '세미나', '공모전', '대외활동', '봉사활동', '기타');
create type public.roleory_application_stage as enum
  ('관심 공고', '지원 예정', '서류 준비 중', '지원 완료', '서류 합격', '면접 예정', '최종 합격', '불합격', '지원 취소');
-- Share record IDs across the seven kinds for the existing frontend contract.
-- Identity, authentication and email are owned exclusively by Supabase Auth.
create sequence public.roleory_record_id as bigint maxvalue 9007199254740991;
create table public.profiles (
  owner_id uuid primary key default auth.uid() references auth.users(id) on delete cascade,
  name text not null check (char_length(name) <= 50 and name ~ '[^[:space:]]'),
  purpose text not null default '' check (char_length(purpose) <= 80),
  education text not null default '' check (char_length(education) <= 1600),
  career text not null default '' check (char_length(career) <= 1600),
  bio text not null default '' check (char_length(bio) <= 1200),
  link public.roleory_web_url,
  goal text not null default '' check (char_length(goal) <= 140),
  timezone text not null default 'Asia/Seoul' check (timezone = 'Asia/Seoul'),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create table public.career_preferences (
  id bigint generated always as identity primary key,
  owner_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  role_name text not null check (char_length(role_name) <= 50 and role_name ~ '[^[:space:]]'),
  role_key text generated always as (lower(btrim(role_name))) stored,
  priority_rank integer not null check (priority_rank >= 1),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (owner_id, role_key),
  constraint roleory_unique_preference_rank unique (owner_id, priority_rank) deferrable initially immediate
);
create table public.education_records (
  id bigint generated always as identity primary key,
  owner_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  institution text not null check (char_length(institution) <= 150 and institution ~ '[^[:space:]]'),
  field_of_study text not null default '' check (char_length(field_of_study) <= 150),
  qualification text not null default '' check (char_length(qualification) <= 150),
  status text not null default '' check (char_length(status) <= 50),
  start_date public.roleory_date,
  end_date public.roleory_date,
  description text not null default '' check (char_length(description) <= 4000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (end_date >= start_date)
);
create table public.work_records (
  id bigint generated always as identity primary key,
  owner_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  organization text not null check (char_length(organization) <= 150 and organization ~ '[^[:space:]]'),
  role_name text not null check (char_length(role_name) <= 100 and role_name ~ '[^[:space:]]'),
  start_date public.roleory_date,
  end_date public.roleory_date,
  description text not null default '' check (char_length(description) <= 4000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (end_date >= start_date)
);
create table public.experiences (
  id bigint primary key default nextval('public.roleory_record_id'),
  owner_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  title text not null check (char_length(title) <= 120 and title ~ '[^[:space:]]'),
  experience_date public.roleory_date,
  situation text not null default '' check (char_length(situation) <= 3000),
  task text not null default '' check (char_length(task) <= 3000),
  action text not null default '' check (char_length(action) <= 3000),
  result text not null default '' check (char_length(result) <= 3000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (owner_id, id)
);
create table public.skills (
  id bigint primary key default nextval('public.roleory_record_id'),
  owner_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  title text not null check (char_length(title) <= 80 and title ~ '[^[:space:]]'),
  title_key text generated always as (lower(btrim(title))) stored,
  category text not null default '' check (char_length(category) <= 50),
  level public.roleory_skill_level not null default '학습 중',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (owner_id, id),
  unique (owner_id, title_key)
);
create table public.experience_skills (
  owner_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  experience_id bigint not null,
  skill_id bigint not null,
  created_at timestamptz not null default now(),
  primary key (owner_id, experience_id, skill_id),
  foreign key (owner_id, experience_id) references public.experiences(owner_id, id) on delete cascade,
  foreign key (owner_id, skill_id) references public.skills(owner_id, id) on delete cascade
);
create table public.strengths (
  id bigint primary key default nextval('public.roleory_record_id'),
  owner_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  title text not null check (char_length(title) <= 120 and title ~ '[^[:space:]]'),
  description text not null default '' check (char_length(description) <= 4000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (owner_id, id)
);
create table public.strength_experiences (
  owner_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  strength_id bigint not null,
  experience_id bigint not null,
  created_at timestamptz not null default now(),
  primary key (owner_id, strength_id, experience_id),
  foreign key (owner_id, strength_id) references public.strengths(owner_id, id) on delete cascade,
  foreign key (owner_id, experience_id) references public.experiences(owner_id, id) on delete cascade
);
create table public.activities (
  id bigint primary key default nextval('public.roleory_record_id'),
  owner_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  title text not null check (char_length(title) <= 120 and title ~ '[^[:space:]]'),
  category public.roleory_activity_category not null,
  activity_date public.roleory_date not null,
  description text not null default '' check (char_length(description) <= 4000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create table public.applications (
  id bigint primary key default nextval('public.roleory_record_id'),
  owner_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  -- URL-only input is valid. The adapter can supply a display title from the parsed URL.
  title text check (char_length(title) <= 120 and title ~ '[^[:space:]]'),
  company text not null default '' check (char_length(company) <= 100),
  role_name text not null default '' check (char_length(role_name) <= 80),
  stage public.roleory_application_stage not null default '관심 공고',
  applied_on public.roleory_date,
  deadline public.roleory_date,
  interview_date public.roleory_date,
  interview_time public.roleory_local_time,
  url public.roleory_web_url,
  memo text not null default '' check (char_length(memo) <= 4000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (owner_id, id),
  check (title is not null or url is not null),
  check (interview_time is null or interview_date is not null)
);
create table public.application_stage_history (
  id bigint generated always as identity primary key,
  owner_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  application_id bigint not null,
  from_stage public.roleory_application_stage,
  stage public.roleory_application_stage not null,
  created_at timestamptz not null default clock_timestamp(),
  foreign key (owner_id, application_id) references public.applications(owner_id, id) on delete cascade,
  check (from_stage is distinct from stage)
);
create table public.todos (
  id bigint primary key default nextval('public.roleory_record_id'),
  owner_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  title text not null check (char_length(title) <= 150 and title ~ '[^[:space:]]'),
  done boolean not null default false,
  priority public.roleory_todo_priority not null default '보통',
  due public.roleory_date,
  application_id bigint,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  -- Keep the task and its owner when a linked application is deleted.
  foreign key (owner_id, application_id) references public.applications(owner_id, id)
    on delete set null (application_id)
);
create table public.personal_events (
  id bigint primary key default nextval('public.roleory_record_id'),
  owner_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  title text not null check (char_length(title) <= 150 and title ~ '[^[:space:]]'),
  event_date public.roleory_date not null,
  event_time public.roleory_local_time,
  category public.roleory_event_category not null default '개인',
  memo text not null default '' check (char_length(memo) <= 4000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index roleory_education_owner on public.education_records (owner_id);
create index roleory_work_owner on public.work_records (owner_id);
create index roleory_exp_skills_by_skill on public.experience_skills (owner_id, skill_id);
create index roleory_strength_exp_by_experience on public.strength_experiences (owner_id, experience_id);
create index roleory_activities_owner_date on public.activities (owner_id, activity_date);
create index roleory_stage_history_timeline on public.application_stage_history (owner_id, application_id, id);
create index roleory_app_deadline on public.applications (owner_id, deadline) where deadline is not null;
create index roleory_app_interview on public.applications (owner_id, interview_date) where interview_date is not null;
create index roleory_todos_by_application on public.todos (owner_id, application_id);
create index roleory_todos_open_due on public.todos (owner_id, due) where not done and due is not null;
create index roleory_events_owner_date on public.personal_events (owner_id, event_date);
-- Explicitly discard default API role grants (Supabase project defaults vary).
-- Each table starts with only SELECT/DELETE access; column grants below permit
-- writes without permitting a caller to set identity, owner on UPDATE or audit timestamps.
do $policies$
declare table_name text;
begin
  foreach table_name in array array[
    'profiles', 'career_preferences', 'education_records', 'work_records',
    'experiences', 'skills', 'experience_skills', 'strengths', 'strength_experiences',
    'activities', 'applications', 'application_stage_history', 'todos', 'personal_events'
  ] loop
    execute format('alter table public.%I enable row level security', table_name);
    execute format('revoke all on table public.%I from public, anon, authenticated, service_role', table_name);
    execute format('grant select on table public.%I to authenticated', table_name);
    if table_name <> 'application_stage_history' then
      execute format('grant delete on table public.%I to authenticated', table_name);
    end if;
    execute format('create policy member_select on public.%I for select to authenticated using ((select auth.uid()) = owner_id)', table_name);
    execute format('create policy member_insert on public.%I for insert to authenticated with check ((select auth.uid()) = owner_id)', table_name);
    execute format('create policy member_update on public.%I for update to authenticated using ((select auth.uid()) = owner_id) with check ((select auth.uid()) = owner_id)', table_name);
    execute format('create policy member_delete on public.%I for delete to authenticated using ((select auth.uid()) = owner_id)', table_name);
  end loop;
end;
$policies$;
grant insert (owner_id, name, purpose, education, career, bio, link, goal),
  update (name, purpose, education, career, bio, link, goal) on public.profiles to authenticated;
grant insert (owner_id, role_name, priority_rank), update (role_name, priority_rank) on public.career_preferences to authenticated;
grant insert (owner_id, institution, field_of_study, qualification, status, start_date, end_date, description),
  update (institution, field_of_study, qualification, status, start_date, end_date, description) on public.education_records to authenticated;
grant insert (owner_id, organization, role_name, start_date, end_date, description),
  update (organization, role_name, start_date, end_date, description) on public.work_records to authenticated;
grant insert (owner_id, title, experience_date, situation, task, action, result),
  update (title, experience_date, situation, task, action, result) on public.experiences to authenticated;
grant insert (owner_id, title, category, level), update (title, category, level) on public.skills to authenticated;
grant insert (owner_id, experience_id, skill_id), update (experience_id, skill_id) on public.experience_skills to authenticated;
grant insert (owner_id, title, description), update (title, description) on public.strengths to authenticated;
grant insert (owner_id, strength_id, experience_id), update (strength_id, experience_id) on public.strength_experiences to authenticated;
grant insert (owner_id, title, category, activity_date, description),
  update (title, category, activity_date, description) on public.activities to authenticated;
grant insert (owner_id, title, company, role_name, stage, applied_on, deadline, interview_date, interview_time, url, memo),
  update (title, company, role_name, stage, applied_on, deadline, interview_date, interview_time, url, memo) on public.applications to authenticated;
grant insert (owner_id, title, done, priority, due, application_id), update (title, done, priority, due, application_id) on public.todos to authenticated;
grant insert (owner_id, title, event_date, event_time, category, memo), update (title, event_date, event_time, category, memo) on public.personal_events to authenticated;
revoke all on sequence public.roleory_record_id, public.career_preferences_id_seq,
  public.education_records_id_seq, public.work_records_id_seq, public.application_stage_history_id_seq
  from public, anon, authenticated, service_role;
grant usage on sequence public.roleory_record_id to authenticated;
-- Private trigger functions are not PostgREST RPCs. The history trigger alone
-- needs definer privileges: member sessions cannot INSERT/UPDATE/DELETE history.
create schema roleory_internal;
revoke all on schema roleory_internal from public, anon, authenticated, service_role;
create function roleory_internal.touch_updated_at() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.updated_at := clock_timestamp();
  return new;
end;
$$;
create function roleory_internal.log_application_stage() returns trigger
language plpgsql security definer set search_path = '' as $$
declare previous_stage public.roleory_application_stage;
begin
  if tg_op = 'UPDATE' then
    if old.stage = new.stage then return new; end if;
    previous_stage := old.stage;
  end if;
  insert into public.application_stage_history (owner_id, application_id, from_stage, stage)
  values (new.owner_id, new.id, previous_stage, new.stage);
  return new;
end;
$$;
revoke all on function roleory_internal.touch_updated_at(), roleory_internal.log_application_stage()
  from public, anon, authenticated, service_role;
do $triggers$
declare table_name text;
begin
  foreach table_name in array array[
    'profiles', 'career_preferences', 'education_records', 'work_records', 'experiences',
    'skills', 'strengths', 'activities', 'applications', 'todos', 'personal_events'
  ] loop
    execute format('create trigger touch_updated_at before update on public.%I for each row execute function roleory_internal.touch_updated_at()', table_name);
  end loop;
end;
$triggers$;
create trigger log_application_stage after insert or update of stage on public.applications
  for each row execute function roleory_internal.log_application_stage();
-- Origin keys do not change when dates or titles change. RLS is enforced on
-- every branch for the caller, including when no owner filter was supplied.
create view public.calendar_entries with (security_invoker = true) as
select 'todo:' || t.id || ':due' as event_key, t.owner_id,
       'todo'::text as source_kind, t.id as source_id, 'due'::text as source_field,
       t.due::date as event_date, null::time as event_time, t.title,
       '할 일'::text as category, '할 일 마감'::text as detail
from public.todos t where not t.done and t.due is not null
union all
select 'application:' || a.id || ':deadline', a.owner_id, 'application', a.id, 'deadline',
       a.deadline::date, null::time,
       coalesce(nullif(btrim(a.company), ''), a.title, '채용 공고') || ' 지원 마감', '마감', a.role_name
from public.applications a where a.deadline is not null and a.stage not in ('최종 합격', '불합격', '지원 취소')
union all
select 'application:' || a.id || ':interview', a.owner_id, 'application', a.id, 'interview',
       a.interview_date::date, a.interview_time::time,
       coalesce(nullif(btrim(a.company), ''), a.title, '채용 공고') || ' 면접', '면접', a.role_name
from public.applications a where a.interview_date is not null and a.stage not in ('최종 합격', '불합격', '지원 취소')
union all
select 'event:' || e.id || ':date', e.owner_id, 'event', e.id, 'date',
       e.event_date::date, e.event_time::time, e.title, e.category::text, coalesce(nullif(e.memo, ''), '개인 일정')
from public.personal_events e;
revoke all on table public.calendar_entries from public, anon, authenticated, service_role;
grant select on table public.calendar_entries to authenticated;
-- Storage uses built-in object metadata; do not provision an app-level owner table.
-- A restrictive guard prevents unrelated permissive policies from opening this
-- bucket. Other buckets are unaffected. Check both old and new paths for moves.
do $storage_preflight$
begin
  if not (select relrowsecurity from pg_class where oid = 'storage.objects'::regclass) then
    raise exception 'ROLEORY requires RLS on managed storage.objects';
  end if;
end;
$storage_preflight$;
insert into storage.buckets (id, name, public) values ('roleory-private', 'roleory-private', false);
create policy roleory_private_guard on storage.objects as restrictive for all to public
  using (bucket_id <> 'roleory-private' or (
    (select auth.role()) = 'authenticated'
    and split_part(name, '/', 1) = (select auth.uid())::text
    and name ~ '^[^/]+(/[A-Za-z0-9_-][A-Za-z0-9._-]{0,199})+$'
  ))
  with check (bucket_id <> 'roleory-private' or (
    (select auth.role()) = 'authenticated'
    and split_part(name, '/', 1) = (select auth.uid())::text
    and name ~ '^[^/]+(/[A-Za-z0-9_-][A-Za-z0-9._-]{0,199})+$'
  ));
create policy roleory_private_select on storage.objects for select to authenticated
  using (bucket_id = 'roleory-private' and split_part(name, '/', 1) = (select auth.uid())::text);
create policy roleory_private_insert on storage.objects for insert to authenticated
  with check (bucket_id = 'roleory-private' and split_part(name, '/', 1) = (select auth.uid())::text);
create policy roleory_private_update on storage.objects for update to authenticated
  using (bucket_id = 'roleory-private' and split_part(name, '/', 1) = (select auth.uid())::text)
  with check (bucket_id = 'roleory-private' and split_part(name, '/', 1) = (select auth.uid())::text);
create policy roleory_private_delete on storage.objects for delete to authenticated
  using (bucket_id = 'roleory-private' and split_part(name, '/', 1) = (select auth.uid())::text);
commit;
