-- Usage analytics for the admin portal.
-- 1) Record which client (web / ios / android) each attempt came from.
alter table public.student_attempts
  add column if not exists client text check (client in ('web', 'ios', 'android'));
create index if not exists attempts_created_idx on public.student_attempts(created_at);

-- submit_answer gains an optional p_client (older clients keep working).
drop function if exists public.submit_answer(uuid, text, text, int, jsonb);
create or replace function public.submit_answer(
  p_question_id uuid, p_selected_label text default null, p_numeric_response text default null,
  p_time_spent_ms int default 0, p_interactions jsonb default '{}'::jsonb, p_client text default null)
returns jsonb language plpgsql volatile security definer set search_path = public as $$
declare
  uid uuid := public._require_auth(); q record; k record; ok boolean; v numeric; recent int;
  t int := least(greatest(coalesce(p_time_spent_ms, 0), 0), 86400000);
  inter jsonb := case when jsonb_typeof(p_interactions) = 'object' and pg_column_size(p_interactions) < 4000
                      then p_interactions else '{}'::jsonb end;
  cl text := case when p_client in ('web', 'ios', 'android') then p_client end;
  v_attempt uuid;
begin
  select count(*) into recent from public.student_attempts where user_id = uid and created_at > now() - interval '1 minute';
  if recent >= 20 then raise exception 'Rate limit exceeded' using errcode = '54000'; end if;

  select qq.id, qq.answer_format, qq.access_tier, qq.current_version, s.name skill_name into q
    from public.questions qq join public.skills s on s.id = qq.skill_id
   where qq.id = p_question_id and qq.status = 'published';
  if not found then raise exception 'Question not found' using errcode = 'P0002'; end if;
  if q.access_tier = 'premium' and not public.has_premium() then
    raise exception 'This question is premium content' using errcode = '42501'; end if;
  select * into k from public.answer_keys where question_id = q.id;

  if q.answer_format = 'multiple_choice' then
    if not exists (select 1 from public.answer_options where question_id = q.id and label = p_selected_label) then
      raise exception 'Choose one of the answer options'; end if;
    ok := p_selected_label = k.correct_label;
    p_numeric_response := null;
  else
    if p_numeric_response is null or char_length(trim(p_numeric_response)) > 12 then raise exception 'Enter a number'; end if;
    p_numeric_response := trim(p_numeric_response);
    if p_numeric_response = any(k.accepted_forms) then ok := true;
    else
      v := public.parse_numeric_response(p_numeric_response);
      if v is null then raise exception 'Enter a number like 12, 0.4, -3 or 7/2'; end if;
      ok := abs(v - k.numeric_value) <= k.numeric_tolerance + 0.000000001;
    end if;
    p_selected_label := null;
  end if;

  insert into public.student_attempts(user_id, question_id, question_version, selected_label, numeric_response, is_correct, time_spent_ms, interactions, client)
  values (uid, q.id, q.current_version, p_selected_label, p_numeric_response, ok, t, inter, cl) returning id into v_attempt;

  insert into public.student_progress as sp(user_id, question_id, attempts_count, correct_count, last_is_correct, completed,
                                             total_time_ms, first_attempt_at, last_attempt_at)
  values (uid, q.id, 1, case when ok then 1 else 0 end, ok, ok, t, now(), now())
  on conflict (user_id, question_id) do update set
    attempts_count = sp.attempts_count + 1,
    correct_count = sp.correct_count + excluded.correct_count,
    last_is_correct = excluded.last_is_correct,
    completed = sp.completed or excluded.completed,
    total_time_ms = sp.total_time_ms + excluded.total_time_ms,
    last_attempt_at = now();

  return jsonb_build_object(
    'attemptId', v_attempt, 'isCorrect', ok,
    'correctLabel', k.correct_label, 'correctValue', k.numeric_value,
    'explanations', public._explanations_json(q.id), 'skillName', q.skill_name);
end $$;
revoke execute on function public.submit_answer(uuid, text, text, int, jsonb, text) from public, anon;
grant execute on function public.submit_answer(uuid, text, text, int, jsonb, text) to authenticated;

-- 2) Admin-only usage report. Days are bucketed in p_tz (default US Central).
create or replace function public.admin_usage_stats(p_days int default 30, p_include_test boolean default false, p_tz text default 'America/Chicago')
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare
  uid uuid := public._require_auth();
  d int := least(greatest(coalesce(p_days, 30), 1), 365);
  tz text := case when exists (select 1 from pg_timezone_names where name = p_tz) then p_tz else 'UTC' end;
  since timestamptz;
begin
  if not public.has_role('admin') then raise exception 'Admin access required' using errcode = '42501'; end if;
  since := (date_trunc('day', now() at time zone tz) - make_interval(days => d - 1)) at time zone tz;

  return (
    with users as (
      select u.id, u.email, u.created_at, u.last_sign_in_at, p.display_name
        from auth.users u left join public.profiles p on p.id = u.id
       where p_include_test or u.email not like '%@satdatalab.test'
    ),
    att as (select a.* from public.student_attempts a join users on users.id = a.user_id),
    days as (select generate_series(date_trunc('day', now() at time zone tz) - make_interval(days => d - 1),
                                    date_trunc('day', now() at time zone tz), interval '1 day')::date as day)
    select jsonb_build_object(
      'generatedAt', now(), 'days', d, 'timezone', tz, 'includeTest', p_include_test,
      'totals', jsonb_build_object(
        'users', (select count(*) from users),
        'newUsersToday', (select count(*) from users where created_at >= date_trunc('day', now() at time zone tz) at time zone tz),
        'newUsers7', (select count(*) from users where created_at > now() - interval '7 days'),
        'newUsersPeriod', (select count(*) from users where created_at >= since),
        'activeToday', (select count(distinct user_id) from att where created_at >= date_trunc('day', now() at time zone tz) at time zone tz),
        'active7', (select count(distinct user_id) from att where created_at > now() - interval '7 days'),
        'active30', (select count(distinct user_id) from att where created_at > now() - interval '30 days'),
        'neverPracticed', (select count(*) from users where not exists (select 1 from att where att.user_id = users.id)),
        'attemptsTotal', (select count(*) from att),
        'attemptsPeriod', (select count(*) from att where created_at >= since),
        'accuracyPeriod', (select round(100.0 * count(*) filter (where is_correct) / nullif(count(*), 0)) from att where created_at >= since),
        'avgSecondsPerAttempt', (select round(avg(time_spent_ms) / 1000.0, 1) from att where created_at >= since and time_spent_ms > 0),
        'totalPracticeHours', (select round(sum(time_spent_ms) / 3600000.0, 1) from att),
        'bookmarks', (select count(*) from public.bookmarks b join users on users.id = b.user_id),
        'questionsPublished', (select count(*) from public.questions where status = 'published'),
        'signInsPeriod', (select count(*) from users where last_sign_in_at >= since)
      ),
      'daily', (select jsonb_agg(jsonb_build_object(
          'day', to_char(days.day, 'YYYY-MM-DD'),
          'signups', (select count(*) from users where (created_at at time zone tz)::date = days.day),
          'activeUsers', (select count(distinct user_id) from att where (created_at at time zone tz)::date = days.day),
          'attempts', (select count(*) from att where (created_at at time zone tz)::date = days.day),
          'correct', (select count(*) from att where (created_at at time zone tz)::date = days.day and is_correct)
        ) order by days.day) from days),
      'byClient', coalesce((select jsonb_object_agg(coalesce(client, 'unknown'), n) from
          (select client, count(*) n from att where created_at >= since group by client) x), '{}'::jsonb),
      'topics', coalesce((select jsonb_agg(jsonb_build_object('name', t.name, 'attempts', x.n, 'users', x.u,
            'accuracy', round(100.0 * x.c / nullif(x.n, 0))) order by x.n desc, t.sort_order)
          from public.topics t cross join lateral (
            select count(a.id) n, count(distinct a.user_id) u, count(*) filter (where a.is_correct) c
              from att a join public.questions q on q.id = a.question_id
             where q.topic_id = t.id and a.created_at >= since) x), '[]'::jsonb),
      'topQuestions', coalesce((select jsonb_agg(r order by (r->>'attempts')::int desc) from (
          select jsonb_build_object('id', q.id, 'title', q.title, 'status', q.status, 'attempts', count(a.id),
                   'users', count(distinct a.user_id),
                   'accuracy', round(100.0 * count(*) filter (where a.is_correct) / nullif(count(a.id), 0)),
                   'avgSeconds', round(avg(a.time_spent_ms) / 1000.0)) r
            from att a join public.questions q on q.id = a.question_id
           where a.created_at >= since
           group by q.id order by count(a.id) desc limit 10) z), '[]'::jsonb),
      'hardestQuestions', coalesce((select jsonb_agg(r order by (r->>'accuracy')::numeric) from (
          select jsonb_build_object('id', q.id, 'title', q.title, 'attempts', count(a.id),
                   'accuracy', round(100.0 * count(*) filter (where a.is_correct) / nullif(count(a.id), 0))) r
            from att a join public.questions q on q.id = a.question_id
           where a.created_at >= since
           group by q.id having count(a.id) >= 3
           order by count(*) filter (where a.is_correct)::numeric / count(a.id) limit 5) z), '[]'::jsonb),
      'recentUsers', coalesce((select jsonb_agg(r order by r->>'joinedAt' desc) from (
          select jsonb_build_object(
                   'email', users.email, 'displayName', users.display_name, 'joinedAt', users.created_at,
                   'lastSignIn', users.last_sign_in_at,
                   'lastActive', (select max(created_at) from att where att.user_id = users.id),
                   'attempts', (select count(*) from att where att.user_id = users.id),
                   'accuracy', (select round(100.0 * count(*) filter (where is_correct) / nullif(count(*), 0)) from att where att.user_id = users.id),
                   'roles', (select coalesce(jsonb_agg(role order by role), '[]'::jsonb) from public.user_roles where user_id = users.id and role <> 'student')) r
            from users order by users.created_at desc limit 100) z), '[]'::jsonb)
    ));
end $$;
revoke execute on function public.admin_usage_stats(int, boolean, text) from public, anon;
grant execute on function public.admin_usage_stats(int, boolean, text) to authenticated;
