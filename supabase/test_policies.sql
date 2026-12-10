-- Run only on a disposable migrated Supabase database, with stop-on-error.
-- This is a SQL policy test, not a test of JWT signature validation or file APIs.
begin;
set local search_path = pg_catalog, public;
-- Newer Storage versions guard direct metadata DELETE. Allow it solely for
-- synthetic metadata in this transaction so the DELETE RLS policy is tested.
set local storage.allow_delete_query = 'true';
insert into auth.users (id, aud, role, email) values
  ('10000000-1111-4000-8000-000000000001', 'authenticated', 'authenticated', 'roleory-policy-a@example.invalid'),
  ('10000000-1111-4000-8000-000000000002', 'authenticated', 'authenticated', 'roleory-policy-b@example.invalid');
-- Helper functions remain in the session's temporary schema. SECURITY INVOKER
-- is intentional: every tested statement runs with the selected member role.
create function pg_temp.expect_error(statement text, expected text, label text) returns void
language plpgsql security invoker as $$
begin
  begin
    execute statement;
  exception when others then
    if sqlstate = expected then return; end if;
    raise exception '%: expected SQLSTATE %, received % (%)', label, expected, sqlstate, sqlerrm;
  end;
  raise exception '%: expected SQLSTATE %, statement unexpectedly succeeded', label, expected;
end;
$$;
create function pg_temp.require_true(ok boolean, label text) returns void
language plpgsql security invoker as $$
begin
  if ok is distinct from true then raise exception 'Assertion failed: %', label; end if;
end;
$$;
grant execute on function pg_temp.expect_error(text, text, text), pg_temp.require_true(boolean, text)
  to authenticated, anon;
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"10000000-1111-4000-8000-000000000002","role":"authenticated"}', true);
select set_config('request.jwt.claim.sub', '10000000-1111-4000-8000-000000000002', true);
select set_config('request.jwt.claim.role', 'authenticated', true);
select pg_temp.require_true(auth.uid() = '10000000-1111-4000-8000-000000000002'::uuid, 'B request identity');
insert into public.profiles (name) values ('회원 B');
insert into public.career_preferences (role_name, priority_rank) values ('Research', 1);
insert into public.education_records (institution) values ('B 대학');
insert into public.work_records (organization, role_name) values ('B 조직', '연구');
with ins as (insert into public.experiences (title) values ('B 경험') returning id)
select set_config('roleory_test.b_experience', id::text, true) from ins;
with ins as (insert into public.skills (title) values ('공통 역량') returning id)
select set_config('roleory_test.b_skill', id::text, true) from ins;
insert into public.experience_skills (experience_id, skill_id)
values (current_setting('roleory_test.b_experience')::bigint, current_setting('roleory_test.b_skill')::bigint);
with ins as (insert into public.strengths (title) values ('B 강점') returning id)
select set_config('roleory_test.b_strength', id::text, true) from ins;
insert into public.strength_experiences (strength_id, experience_id)
values (current_setting('roleory_test.b_strength')::bigint, current_setting('roleory_test.b_experience')::bigint);
insert into public.activities (title, category, activity_date) values ('B 활동', '스터디', '2030-04-01');
with ins as (insert into public.applications (title, deadline) values ('B 공고', '2030-04-05') returning id)
select set_config('roleory_test.b_application', id::text, true) from ins;
insert into public.todos (title, due, application_id)
values ('B 할 일', '2030-04-06', current_setting('roleory_test.b_application')::bigint);
insert into public.personal_events (title, event_date) values ('B 일정', '2030-04-07');
-- Only object metadata is tested. No file contents are created or deleted.
insert into storage.objects (bucket_id, name)
values ('roleory-private', auth.uid() || '/policy-test-b.txt');
select pg_temp.require_true((select count(*) = 3 from public.calendar_entries), 'B sees three own schedules');
select pg_temp.require_true((select count(*) = 1 from public.application_stage_history), 'B sees own stage history');
select set_config('request.jwt.claims', '{"sub":"10000000-1111-4000-8000-000000000001","role":"authenticated"}', true);
select set_config('request.jwt.claim.sub', '10000000-1111-4000-8000-000000000001', true);
select pg_temp.require_true(auth.uid() = '10000000-1111-4000-8000-000000000001'::uuid, 'A request identity');
do $isolation$
declare table_name text; visible_rows bigint;
begin
  foreach table_name in array array[
    'profiles', 'career_preferences', 'education_records', 'work_records', 'experiences',
    'skills', 'experience_skills', 'strengths', 'strength_experiences', 'activities', 'applications',
    'application_stage_history', 'todos', 'personal_events', 'calendar_entries'
  ] loop
    execute format('select count(*) from public.%I', table_name) into visible_rows;
    perform pg_temp.require_true(visible_rows = 0, format('A cannot list B rows in %I', table_name));
  end loop;
end;
$isolation$;
select pg_temp.require_true((select count(*) = 0 from public.applications
  where id = current_setting('roleory_test.b_application')::bigint), 'A cannot read B detail by known ID');
with changed as (update public.applications set memo = 'not allowed' where id = current_setting('roleory_test.b_application')::bigint returning id)
select pg_temp.require_true(count(*) = 0, 'A cannot update B application') from changed;
with removed as (delete from public.applications where id = current_setting('roleory_test.b_application')::bigint returning id)
select pg_temp.require_true(count(*) = 0, 'A cannot delete B application') from removed;
select pg_temp.expect_error($sql$insert into public.experiences (owner_id, title)
  values ('10000000-1111-4000-8000-000000000002', 'denied')$sql$, '42501', 'insert as B denied by RLS');
select pg_temp.expect_error($sql$insert into public.experiences (title, data)
  values ('denied', '{"unexpected":true}')$sql$, '42703', 'generic JSON payload column is not accepted');
insert into public.profiles (name) values ('회원 A');
update public.profiles set purpose = '직무 전환';
select pg_temp.require_true((select purpose = '직무 전환' from public.profiles), 'A can update own profile');
select pg_temp.expect_error($sql$update public.profiles set owner_id = '10000000-1111-4000-8000-000000000002'$sql$,
  '42501', 'member cannot transfer ownership');
select pg_temp.expect_error($sql$update public.profiles set link = 'javascript:void(0)'$sql$,
  '23514', 'profile link scheme constraint');
insert into public.career_preferences (role_name, priority_rank) values ('Engineering', 1), ('Research', 2);
select pg_temp.expect_error($sql$insert into public.career_preferences (role_name, priority_rank) values (' engineering ', 3)$sql$,
  '23505', 'duplicate role names are rejected per owner');
select pg_temp.expect_error($sql$insert into public.career_preferences (role_name, priority_rank) values ('Design', 1)$sql$,
  '23505', 'duplicate rank is rejected per owner');
insert into public.education_records (institution) values ('A 대학');
insert into public.work_records (organization, role_name) values ('A 조직', '개발');
insert into public.activities (title, category, activity_date) values ('A 활동', '교육', '2030-04-01');
insert into public.experiences (title) values ('A 주요 경험'), ('A 다른 경험');
insert into public.skills (title) values ('공통 역량'), ('A 다른 역량');
select set_config('roleory_test.a_experience', id::text, true) from public.experiences where title = 'A 주요 경험';
select set_config('roleory_test.a_skill', id::text, true) from public.skills where title = '공통 역량';
-- One experience can use two skills; one skill can support two experiences.
insert into public.experience_skills (experience_id, skill_id)
select e.id, s.id from public.experiences e cross join public.skills s
where e.title = 'A 주요 경험' or s.title = '공통 역량';
select pg_temp.require_true((select count(*) = 3 from public.experience_skills), 'same-owner many-to-many links');
select pg_temp.expect_error($sql$insert into public.experience_skills (experience_id, skill_id)
  values (current_setting('roleory_test.a_experience')::bigint, current_setting('roleory_test.b_skill')::bigint)$sql$,
  '23503', 'experience cannot reference B skill');
select pg_temp.expect_error($sql$insert into public.experience_skills (experience_id, skill_id)
  values (current_setting('roleory_test.b_experience')::bigint, current_setting('roleory_test.a_skill')::bigint)$sql$,
  '23503', 'skill cannot reference B experience');
select pg_temp.expect_error($sql$update public.experience_skills set skill_id = current_setting('roleory_test.b_skill')::bigint
  where skill_id = current_setting('roleory_test.a_skill')::bigint$sql$,
  '23503', 'cannot move existing link to B skill');
with ins as (insert into public.strengths (title) values ('A 강점') returning id)
select set_config('roleory_test.a_strength', id::text, true) from ins;
insert into public.strength_experiences (strength_id, experience_id)
values (current_setting('roleory_test.a_strength')::bigint, current_setting('roleory_test.a_experience')::bigint);
select pg_temp.expect_error($sql$insert into public.strength_experiences (strength_id, experience_id)
  values (current_setting('roleory_test.a_strength')::bigint, current_setting('roleory_test.b_experience')::bigint)$sql$,
  '23503', 'strength cannot reference B experience');
select pg_temp.expect_error($sql$insert into public.strength_experiences (strength_id, experience_id)
  values (current_setting('roleory_test.b_strength')::bigint, current_setting('roleory_test.a_experience')::bigint)$sql$,
  '23503', 'experience cannot reference B strength');
delete from public.career_preferences;
select pg_temp.require_true((select count(*) = 2 from public.experiences) and
  (select count(*) = 3 from public.experience_skills), 'deleting preferences preserves experience and links');
delete from public.skills where id = current_setting('roleory_test.a_skill')::bigint;
select pg_temp.require_true((select count(*) = 1 from public.experience_skills) and
  (select count(*) = 2 from public.experiences), 'skill delete only removes dependent links');
delete from public.experiences where id = current_setting('roleory_test.a_experience')::bigint;
select pg_temp.require_true((select count(*) = 0 from public.experience_skills) and
  (select count(*) = 0 from public.strength_experiences) and
  (select count(*) = 1 from public.strengths), 'experience delete cleans both link tables, not strengths');
with ins as (
  insert into public.applications (url, deadline, interview_date, interview_time)
  values ('https://example.invalid/role', '2030-04-02', '2030-04-02', '09:30') returning id
)
select set_config('roleory_test.a_application', id::text, true) from ins;
insert into public.todos (title, due, application_id)
values ('A 할 일', '2030-04-02', current_setting('roleory_test.a_application')::bigint);
insert into public.personal_events (title, event_date) values ('A 일정', '2030-04-02');
select pg_temp.expect_error($sql$insert into public.todos (title, application_id)
  values ('denied', current_setting('roleory_test.b_application')::bigint)$sql$,
  '23503', 'todo cannot reference B application');
select pg_temp.expect_error($sql$update public.todos set application_id = current_setting('roleory_test.b_application')::bigint$sql$,
  '23503', 'cannot relink existing todo to B application');
select pg_temp.expect_error($sql$update public.applications set interview_date = null$sql$,
  '23514', 'interview time requires a date');
select pg_temp.expect_error($sql$insert into public.personal_events (title, event_date, event_time)
  values ('denied', '2030-04-02', '10:15:01')$sql$, '23514', 'wall-clock fields only accept minute precision');
select pg_temp.require_true((select count(*) = 4 and count(distinct event_key) = 4 from public.calendar_entries),
  'two schedules on one application and date remain distinct');
select set_config('roleory_test.interview_key', event_key, true) from public.calendar_entries where source_field = 'interview';
update public.applications set stage = '면접 예정', interview_date = '2030-04-04';
update public.applications set stage = '면접 예정';
update public.applications set memo = '시각 확인';
select pg_temp.require_true((select count(*) = 2 from public.application_stage_history) and exists (
  select 1 from public.application_stage_history where from_stage = '관심 공고' and stage = '면접 예정'
), 'stage history records creation and real changes only');
select pg_temp.expect_error($sql$insert into public.application_stage_history (application_id, stage)
  values (current_setting('roleory_test.a_application')::bigint, '불합격')$sql$,
  '42501', 'member cannot forge stage history');
select pg_temp.expect_error($sql$update public.application_stage_history set stage = '불합격'$sql$,
  '42501', 'member cannot edit stage history');
select pg_temp.expect_error($sql$delete from public.application_stage_history$sql$,
  '42501', 'member cannot independently delete stage history');
select pg_temp.require_true(exists (select 1 from public.calendar_entries
  where event_key = current_setting('roleory_test.interview_key')
    and event_date = '2030-04-04' and event_time = '09:30'), 'reschedule updates origin under the same key');
update public.todos set done = true;
update public.applications set stage = '최종 합격';
select pg_temp.require_true((select count(*) = 1 and bool_and(source_kind = 'event') from public.calendar_entries),
  'completed tasks and closed applications no longer project reminders');
delete from public.applications where id = current_setting('roleory_test.a_application')::bigint;
select pg_temp.require_true((select count(*) = 1 and bool_and(application_id is null) from public.todos) and
  (select count(*) = 0 from public.application_stage_history), 'application delete unlinks todo and cascades history');
delete from public.personal_events;
select pg_temp.require_true((select count(*) = 0 from public.calendar_entries), 'deleting event removes its projection');
select pg_temp.require_true((select count(*) = 0 from storage.objects where bucket_id = 'roleory-private'), 'A cannot list B object');
insert into storage.objects (bucket_id, name) values ('roleory-private', auth.uid() || '/policy-test-a.txt');
select pg_temp.require_true((select count(*) = 1 from storage.objects where bucket_id = 'roleory-private'), 'A can read own object');
select pg_temp.expect_error($sql$insert into storage.objects (bucket_id, name)
  values ('roleory-private', '10000000-1111-4000-8000-000000000002/denied.txt')$sql$, '42501', 'A cannot write to B prefix');
select pg_temp.expect_error($sql$insert into storage.objects (bucket_id, name)
  values ('roleory-private', '10000000-1111-4000-8000-000000000001extra/denied.txt')$sql$, '42501', 'a partial UID prefix is rejected');
select pg_temp.expect_error($sql$insert into storage.objects (bucket_id, name)
  values ('roleory-private', auth.uid() || '/../denied.txt')$sql$, '42501', 'dot segments are not accepted');
select pg_temp.expect_error($sql$update storage.objects set name = '10000000-1111-4000-8000-000000000002/denied.txt'
  where bucket_id = 'roleory-private' and name = auth.uid() || '/policy-test-a.txt'$sql$, '42501', 'A cannot move own object to B prefix');
with changed as (
  update storage.objects set name = auth.uid() || '/policy-renamed-a.txt'
  where bucket_id = 'roleory-private' and name = auth.uid() || '/policy-test-a.txt' returning name
)
select pg_temp.require_true(count(*) = 1, 'A can move own object within own prefix') from changed;
with removed as (
  delete from storage.objects where bucket_id = 'roleory-private' and name = '10000000-1111-4000-8000-000000000002/policy-test-b.txt' returning name
)
select pg_temp.require_true(count(*) = 0, 'A cannot delete B object') from removed;
with removed as (
  delete from storage.objects where bucket_id = 'roleory-private' and name = auth.uid() || '/policy-renamed-a.txt' returning name
)
select pg_temp.require_true(count(*) = 1, 'A can delete own object') from removed;
select set_config('request.jwt.claims', '{"sub":"10000000-1111-4000-8000-000000000002","role":"authenticated"}', true);
select set_config('request.jwt.claim.sub', '10000000-1111-4000-8000-000000000002', true);
select pg_temp.require_true((select count(*) = 3 and bool_and(owner_id = auth.uid()) from public.calendar_entries) and
  exists (select 1 from public.applications where id = current_setting('roleory_test.b_application')::bigint and memo = '') and
  (select count(*) = 1 from public.experience_skills) and
  (select count(*) = 1 from storage.objects where bucket_id = 'roleory-private'),
  'B originals and schedules remain readable and unchanged');
reset role;
set local role anon;
select set_config('request.jwt.claims', '{"role":"anon"}', true);
select set_config('request.jwt.claim.sub', '', true);
select set_config('request.jwt.claim.role', 'anon', true);
select pg_temp.require_true(auth.uid() is null, 'anonymous identity is empty');
select pg_temp.expect_error('select * from public.profiles', '42501', 'anonymous profile access is denied');
select pg_temp.expect_error('select * from public.calendar_entries', '42501', 'anonymous calendar access is denied');
do $anon_storage$
begin
  if has_table_privilege(current_user, 'storage.objects', 'SELECT') then
    perform pg_temp.require_true(not exists (select 1 from storage.objects where bucket_id = 'roleory-private'),
      'private objects are invisible to anonymous requests');
  else
    perform pg_temp.expect_error('select bucket_id from storage.objects', '42501', 'anonymous object access is denied');
  end if;
end;
$anon_storage$;
reset role;
-- The auth-owner cascade is tested without using objects owned by a real user.
delete from auth.users where id = '10000000-1111-4000-8000-000000000001';
select pg_temp.require_true(not exists (select 1 from public.profiles where owner_id = '10000000-1111-4000-8000-000000000001') and
  not exists (select 1 from public.todos where owner_id = '10000000-1111-4000-8000-000000000001') and
  not exists (select 1 from public.education_records where owner_id = '10000000-1111-4000-8000-000000000001') and
  not exists (select 1 from public.work_records where owner_id = '10000000-1111-4000-8000-000000000001'), 'auth owner deletion cascades app data');
rollback;
