-- Phase 5: staff controls and aggregate analytics. ADDITIVE: functions only.
--
-- Algorithm changes publish a NEW version. Evidence rows keep the weights they were written with,
-- so older estimates stay explainable; new evidence uses the new version. Every change is audited.
-- Analytics are aggregates only. Breakdowns with fewer than 5 students or attempts are suppressed.

create or replace function public._min_cell() returns int language sql immutable as $$ select 5 $$;

create or replace function public.admin_get_algorithm_config() returns jsonb
language plpgsql stable security definer set search_path = public as $$
begin
  perform public._require_staff();
  return jsonb_build_object(
    'active', (select jsonb_build_object('version', version, 'description', description, 'config', config, 'createdAt', created_at)
                 from public.algorithm_versions where active),
    'versions', coalesce((select jsonb_agg(jsonb_build_object('version', version, 'active', active, 'createdAt', created_at) order by created_at desc)
                 from public.algorithm_versions), '[]'::jsonb),
    'categoryWeights', coalesce((select jsonb_agg(jsonb_build_object('category', c.slug, 'skill', s.slug, 'weight', cs.weight) order by c.sort_order, s.slug)
                 from public.category_skills cs join public.assessment_categories c on c.id = cs.category_id
                 join public.skills s on s.id = cs.skill_id), '[]'::jsonb)
  );
end $$;

create or replace function public.admin_publish_algorithm_version(p_version text, p_description text, p_config jsonb, p_reason text) returns jsonb
language plpgsql volatile security definer set search_path = public as $$
declare actor uuid := public._require_staff(); prev text; cfg jsonb := coalesce(p_config, '{}'::jsonb);
begin
  if p_version is null or p_version !~ '^[a-z0-9-]{3,40}$' then raise exception 'Version must be 3–40 lowercase letters, digits or hyphens'; end if;
  if p_reason is null or length(trim(p_reason)) < 10 then raise exception 'Give a reason of at least 10 characters'; end if;
  if exists (select 1 from public.algorithm_versions where version = p_version) then raise exception 'Version % already exists', p_version; end if;
  if not (cfg ? 'prior_obs' and cfg ? 'repeat_weight' and cfg ? 'confidence_k' and cfg ? 'established_min_evidence'
          and cfg ? 'established_min_confidence' and cfg ? 'diff_weights') then
    raise exception 'Config is missing required settings';
  end if;
  if (cfg->>'prior_obs')::numeric not between 0 and 20 then raise exception 'prior_obs must be 0–20'; end if;
  if (cfg->>'repeat_weight')::numeric not between 0 and 1 then raise exception 'repeat_weight must be 0–1'; end if;
  if (cfg->>'confidence_k')::numeric not between 1 and 50 then raise exception 'confidence_k must be 1–50'; end if;
  if (cfg->>'established_min_evidence')::int not between 1 and 50 then raise exception 'established_min_evidence must be 1–50'; end if;
  if (cfg->>'established_min_confidence')::numeric not between 0 and 1 then raise exception 'established_min_confidence must be 0–1'; end if;
  if not (cfg->'diff_weights' ? '1' and cfg->'diff_weights' ? '2' and cfg->'diff_weights' ? '3') then raise exception 'diff_weights needs 1, 2 and 3'; end if;

  select version into prev from public.algorithm_versions where active;
  -- keep the skills-check settings (question limits etc.) unless the new config sets its own
  if not (cfg ? 'diagnostic') then
    cfg := cfg || jsonb_build_object('diagnostic',
             coalesce((select config->'diagnostic' from public.algorithm_versions where active), '{}'::jsonb));
  end if;
  update public.algorithm_versions set active = false where active;
  insert into public.algorithm_versions (version, description, config, active)
  values (p_version, coalesce(nullif(trim(p_description), ''), p_version), cfg, true);
  insert into public.audit_logs (actor_id, action, entity, details)
  values (actor, 'algorithm.publish', 'algorithm_version', jsonb_build_object('version', p_version, 'previous', prev, 'reason', p_reason));
  return public.admin_get_algorithm_config();
end $$;

create or replace function public.admin_set_category_weight(p_category text, p_skill text, p_weight numeric, p_reason text) returns jsonb
language plpgsql volatile security definer set search_path = public as $$
declare actor uuid := public._require_staff(); old numeric; cat_id uuid; sk_id uuid;
begin
  if p_weight is null or p_weight <= 0 or p_weight > 1 then raise exception 'Weight must be above 0 and at most 1'; end if;
  if p_reason is null or length(trim(p_reason)) < 10 then raise exception 'Give a reason of at least 10 characters'; end if;
  select c.id into cat_id from public.assessment_categories c where c.slug = p_category;
  select s.id into sk_id from public.skills s where s.slug = p_skill;
  select cs.weight into old from public.category_skills cs where cs.category_id = cat_id and cs.skill_id = sk_id;
  if old is null then raise exception 'No existing mapping from % to %', p_skill, p_category; end if;
  update public.category_skills set weight = p_weight where category_id = cat_id and skill_id = sk_id;
  insert into public.audit_logs (actor_id, action, entity, details)
  values (actor, 'category_weight.update', 'category_skill',
          jsonb_build_object('category', p_category, 'skill', p_skill, 'from', old, 'to', p_weight, 'reason', p_reason));
  return public.admin_get_algorithm_config();
end $$;

create or replace function public.admin_analytics(p_days int default 30) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare since timestamptz := now() - make_interval(days => greatest(1, least(p_days, 365))); m int := public._min_cell(); result jsonb;
begin
  perform public._require_staff();
  select jsonb_build_object(
    'windowDays', greatest(1, least(p_days, 365)),
    'minCell', m,
    'activeStudents', (select count(distinct user_id) from public.student_attempts where created_at >= since),
    'attempts', (select count(*) from public.student_attempts where created_at >= since),
    'accuracy', (select round(avg(case when is_correct then 1 else 0 end) * 100, 1) from public.student_attempts where created_at >= since),
    'byDifficulty', coalesce((
        select jsonb_agg(jsonb_build_object('difficulty', d.difficulty, 'attempts', d.n,
                 'accuracy', case when d.n >= m then d.acc else null end, 'suppressed', d.n < m) order by d.difficulty)
          from (select q.difficulty, count(*) n, round(avg(case when a.is_correct then 1 else 0 end) * 100, 1) acc
                  from public.student_attempts a join public.questions q on q.id = a.question_id
                 where a.created_at >= since group by q.difficulty) d), '[]'::jsonb),
    -- Students whose weighted category estimate is below 2.5, per category. Suppressed below the minimum cell.
    'categories', coalesce((
        select jsonb_agg(jsonb_build_object('category', c.name, 'students', x.students,
                 'needsPractice', case when x.students >= m then x.needs else null end,
                 'suppressed', x.students < m) order by c.sort_order)
          from public.assessment_categories c
          join (
            select cs.category_id,
                   count(distinct u.user_id) students,
                   count(distinct u.user_id) filter (where u.est < 2.5) needs
              from public.category_skills cs
              join (select p.user_id, p.skill_id, p.estimate::numeric est from public.student_skill_proficiency p
                    where p.evidence_count > 0) u on u.skill_id = cs.skill_id
             group by cs.category_id
          ) x on x.category_id = c.id), '[]'::jsonb),
    -- Questions with enough answers to judge. Flagged for review; nothing changes automatically.
    'flaggedQuestions', coalesce((
        select jsonb_agg(f order by (f->>'correctRate')::numeric) from (
          select jsonb_build_object('slug', q.slug, 'title', q.title, 'difficulty', q.difficulty, 'attempts', s.n,
                   'correctRate', round(s.acc * 100, 1),
                   'flag', case when s.acc < 0.2 then 'very_hard' else 'very_easy' end) f
            from public.questions q
            join (select question_id, count(*) n, avg(case when is_correct then 1.0 else 0.0 end) acc
                    from public.student_attempts group by question_id) s on s.question_id = q.id
           where q.status = 'published' and s.n >= 20 and (s.acc < 0.2 or s.acc > 0.8)
           limit 20) z), '[]'::jsonb),
    -- Did recommendations lead to a correct answer within a day? Suppressed below the minimum cell.
    'recommendations', (
        select jsonb_build_object(
          'shown', case when count(*) >= m then count(*) else null end,
          'answeredWithin24h', case when count(*) >= m then count(*) filter (where acted_at is not null) else null end,
          'correctWithin24h', case when count(*) >= m then count(*) filter (where acted_correct) else null end,
          'suppressed', count(*) < m)
          from public.question_recommendations where created_at >= since),
    'diagnostics', (
        select jsonb_build_object(
          'started', case when count(*) >= m then count(*) else null end,
          'completed', case when count(*) filter (where status = 'completed') >= m then count(*) filter (where status = 'completed') else null end)
          from public.diagnostic_assessments where started_at >= since)
  ) into result;
  return result;
end $$;

revoke execute on function public._min_cell() from public, anon, authenticated;
revoke execute on function public.admin_get_algorithm_config() from public, anon;
revoke execute on function public.admin_publish_algorithm_version(text, text, jsonb, text) from public, anon;
revoke execute on function public.admin_set_category_weight(text, text, numeric, text) from public, anon;
revoke execute on function public.admin_analytics(int) from public, anon;
grant execute on function public.admin_get_algorithm_config() to authenticated;
grant execute on function public.admin_publish_algorithm_version(text, text, jsonb, text) to authenticated;
grant execute on function public.admin_set_category_weight(text, text, numeric, text) to authenticated;
grant execute on function public.admin_analytics(int) to authenticated;
