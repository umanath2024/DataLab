-- Student progress, XP, streaks and the Challenge of the Day.
--
-- READ-ONLY: this migration creates functions only. It adds no tables or
-- columns and changes no existing data. Everything is derived from the rows
-- that already exist (student_attempts, student_progress, questions), so it
-- works retroactively for current students and can never drift out of sync.
--
-- XP rules (each is awarded at most once, so re-submitting cannot farm points):
--   * trying a question for the first time ............ 2 XP
--   * first correct answer to a question .............. 8 / 12 / 20 XP  (Easy / Medium / Hard)
--   * a "learning session" (5+ answers in a day) ...... 10 XP per such day
--   * the Challenge of the Day answered correctly ..... 15 XP per day
--   * mastering a skill area (70% of its questions done) 50 XP per topic

-- The Challenge of the Day is a pure function of the date, so it is identical for
-- every student and never changes after the fact. Only questions that were already
-- published at that date are eligible, so publishing new content cannot rewrite history.
create or replace function public._daily_challenge_for(p_day date) returns uuid
language sql stable security definer set search_path = public as $$
  select q.id
    from public.questions q
   where q.status = 'published' and q.access_tier = 'free'
     and coalesce(q.published_at, 'epoch'::timestamptz) < ((p_day + 1)::timestamp at time zone 'UTC')
   order by md5(q.id::text || p_day::text), q.id
   limit 1
$$;

create or replace function public._tz_or_default(p_tz text) returns text
language sql stable set search_path = public, pg_catalog as $$
  select coalesce((select name from pg_catalog.pg_timezone_names where name = p_tz limit 1), 'America/Chicago')
$$;

create or replace function public.get_gamification(p_tz text default 'America/Chicago') returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  uid uuid := public._require_auth();
  tz text := public._tz_or_default(p_tz);
  today date := (now() at time zone public._tz_or_default(p_tz))::date;
  v_try int; v_correct int; v_sessions int; v_challenge int; v_mastery int;
  v_best int; v_cur int; v_active int; v_today int; v_today_correct int;
  v_completed int; v_answered int;
begin
  create temp table if not exists _g_att (question_id uuid, is_correct boolean, created_at timestamptz, d date, difficulty smallint, topic_id uuid) on commit drop;
  delete from _g_att;
  insert into _g_att
    select a.question_id, a.is_correct, a.created_at, (a.created_at at time zone tz)::date, q.difficulty, q.topic_id
      from public.student_attempts a
      join public.questions q on q.id = a.question_id and q.status = 'published'
     where a.user_id = uid;

  select count(distinct question_id) into v_try from _g_att;
  select coalesce(sum(case difficulty when 1 then 8 when 2 then 12 else 20 end), 0) into v_correct
    from (select distinct on (question_id) question_id, difficulty from _g_att where is_correct order by question_id, created_at) f;
  select count(*) * 10 into v_sessions from (select d from _g_att group by d having count(*) >= 5) s;
  select count(*) * 15 into v_challenge
    from (select distinct d from _g_att) days
   where exists (select 1 from _g_att x where x.d = days.d and x.is_correct and x.question_id = public._daily_challenge_for(days.d));

  select count(*) * 50 into v_mastery from (
    select t.id
      from public.topics t
      join public.questions q on q.topic_id = t.id and q.status = 'published'
      left join public.student_progress sp on sp.question_id = q.id and sp.user_id = uid and sp.completed
     group by t.id
    having count(q.id) >= 5 and count(sp.question_id) >= ceil(0.7 * count(q.id))) m;

  -- streaks: consecutive calendar days (in the student's time zone) with at least one answer
  with days as (select distinct d from _g_att),
       isl as (select d, d - (row_number() over (order by d))::int as grp from days),
       runs as (select min(d) s, max(d) e, count(*)::int n from isl group by grp)
  select coalesce(max(n), 0),
         coalesce((select n from runs where e >= today - 1 order by e desc limit 1), 0)
    into v_best, v_cur from runs;
  select count(distinct d) into v_active from _g_att;
  select count(*), count(*) filter (where is_correct) into v_today, v_today_correct from _g_att where d = today;
  select count(*) into v_completed from public.student_progress sp join public.questions q on q.id = sp.question_id
   where sp.user_id = uid and sp.completed and q.status = 'published';
  select count(*) into v_answered from public.student_progress sp join public.questions q on q.id = sp.question_id
   where sp.user_id = uid and q.status = 'published';

  return jsonb_build_object(
    'today', today,
    'xp', v_try * 2 + v_correct + v_sessions + v_challenge + v_mastery,
    'xpBreakdown', jsonb_build_object('tries', v_try * 2, 'correct', v_correct, 'sessions', v_sessions, 'challenges', v_challenge, 'mastery', v_mastery),
    'streak', jsonb_build_object('current', v_cur, 'best', v_best, 'activeToday', v_today > 0),
    'activeDays', v_active,
    'todayAttempts', v_today,
    'todayCorrect', v_today_correct,
    'completedTotal', v_completed,
    'answeredTotal', v_answered,
    'week', (select jsonb_agg(jsonb_build_object('day', g.d, 'attempts', coalesce(x.n, 0), 'correct', coalesce(x.c, 0)) order by g.d)
               from generate_series(today - 6, today, interval '1 day') as gs(ts)
               cross join lateral (select gs.ts::date as d) g
               left join (select d, count(*) n, count(*) filter (where is_correct) c from _g_att group by d) x on x.d = g.d),
    'topics', coalesce((select jsonb_agg(jsonb_build_object(
          'slug', t.slug, 'name', t.name, 'total', z.total, 'attempted', z.attempted, 'completed', z.completed,
          'mastered', (z.total >= 5 and z.completed >= ceil(0.7 * z.total))) order by t.sort_order)
        from public.topics t
        cross join lateral (
          select count(q.id)::int total, count(sp.question_id)::int attempted, count(sp.question_id) filter (where sp.completed)::int completed
            from public.questions q
            left join public.student_progress sp on sp.question_id = q.id and sp.user_id = uid
           where q.topic_id = t.id and q.status = 'published') z), '[]'::jsonb),
    'byDifficulty', coalesce((select jsonb_object_agg(d::text, jsonb_build_object('total', total, 'completed', completed))
        from (select q.difficulty d, count(q.id)::int total, count(sp.question_id) filter (where sp.completed)::int completed
                from public.questions q
                left join public.student_progress sp on sp.question_id = q.id and sp.user_id = uid
               where q.status = 'published' group by q.difficulty) b), '{}'::jsonb)
  );
end $$;

create or replace function public.get_daily_challenge(p_tz text default 'America/Chicago') returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare
  uid uuid := public._require_auth();
  tz text := public._tz_or_default(p_tz);
  today date := (now() at time zone public._tz_or_default(p_tz))::date;
  qid uuid := public._daily_challenge_for((now() at time zone public._tz_or_default(p_tz))::date);
  r record; avg_s numeric; n int; done boolean; tried_today boolean; ever boolean;
begin
  if qid is null then return null; end if;
  select q.slug, q.title, q.difficulty, q.question_type, t.name topic_name, t.slug topic_slug, s.name skill_name
    into r from public.questions q join public.topics t on t.id = q.topic_id join public.skills s on s.id = q.skill_id where q.id = qid;
  select avg(time_spent_ms) / 1000.0, count(*) into avg_s, n from public.student_attempts where question_id = qid and time_spent_ms between 5000 and 1800000;
  select exists (select 1 from public.student_attempts where user_id = uid and question_id = qid and is_correct and (created_at at time zone tz)::date = today),
         exists (select 1 from public.student_attempts where user_id = uid and question_id = qid and (created_at at time zone tz)::date = today),
         exists (select 1 from public.student_attempts where user_id = uid and question_id = qid)
    into done, tried_today, ever;
  return jsonb_build_object(
    'day', today, 'slug', r.slug, 'title', r.title, 'difficulty', r.difficulty, 'questionType', r.question_type,
    'topicName', r.topic_name, 'topicSlug', r.topic_slug, 'skillName', r.skill_name,
    'estMinutes', greatest(1, round(coalesce(case when n >= 5 then avg_s end, case r.difficulty when 1 then 90 when 2 then 150 else 210 end) / 60.0)),
    'bonusXp', 15,
    'xpReward', 15 + case when ever then 0 else 2 + case r.difficulty when 1 then 8 when 2 then 12 else 20 end end,
    'doneToday', done, 'triedToday', tried_today);
end $$;

revoke execute on function public._daily_challenge_for(date) from public, anon, authenticated;
revoke execute on function public._tz_or_default(text) from public, anon;
grant execute on function public._tz_or_default(text) to authenticated;
revoke execute on function public.get_gamification(text) from public, anon;
grant execute on function public.get_gamification(text) to authenticated;
revoke execute on function public.get_daily_challenge(text) from public, anon;
grant execute on function public.get_daily_challenge(text) to authenticated;
