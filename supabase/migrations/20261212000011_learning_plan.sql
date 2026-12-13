-- Phase 3: learning path, recommendations, strengths and opportunities.
-- ADDITIVE: one new table (RLS on), one trigger that only updates recommendation rows,
-- and read/write RPCs. Nothing existing is changed. Recommended questions are returned
-- as summaries only (no answer key, no explanations).

create table public.question_recommendations (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  question_id uuid not null references public.questions(id) on delete cascade,
  category_slug text not null,
  difficulty smallint not null,
  reason text not null check (reason in ('next_in_path','strengthen','challenge')),
  algorithm_version text not null references public.algorithm_versions(version),
  created_at timestamptz not null default now(),
  dismissed_at timestamptz,
  acted_at timestamptz,
  acted_correct boolean
);
create unique index question_recommendations_active
  on public.question_recommendations(user_id, question_id) where dismissed_at is null and acted_at is null;
create index question_recommendations_user on public.question_recommendations(user_id, created_at desc);

alter table public.question_recommendations enable row level security;
create policy question_recommendations_own on public.question_recommendations for select to authenticated using (user_id = auth.uid());
revoke all on public.question_recommendations from anon;
grant select on public.question_recommendations to authenticated;
revoke insert, update, delete on public.question_recommendations from authenticated;

create or replace function public._target_difficulty(p_est numeric, p_cfg jsonb) returns int
language sql immutable as $$
  select case when p_est < coalesce((p_cfg->'diagnostic'->>'easy_below')::numeric, 2.5) then 1
              when p_est < coalesce((p_cfg->'diagnostic'->>'hard_at')::numeric, 3.5) then 2 else 3 end
$$;

-- Up to p_limit published questions for a category at a target difficulty. Path items: unseen
-- questions come first, then the closest difficulty, then the skills that carry the most weight.
-- Challenge items: not yet mastered, closest to the target difficulty (the hardest level first).
create or replace function public._category_questions(p_category text, p_target int, p_limit int, p_reason text) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare uid uuid := public._require_auth(); result jsonb;
begin
  select coalesce(jsonb_agg(x order by rk), '[]'::jsonb) into result from (
    select rk, jsonb_build_object(
             'slug', slug, 'title', title, 'difficulty', difficulty, 'questionType', question_type,
             'topicName', topic_name, 'skillName', skill_name, 'categorySlug', p_category, 'reason', p_reason) x
      from (
        select qq.slug, qq.title, qq.difficulty, qq.question_type, t.name as topic_name, s.name as skill_name,
               row_number() over (order by
                 (qq.id in (select question_id from public.student_attempts where user_id = uid)),
                 abs(qq.difficulty - p_target), cs.weight desc, md5(qq.id::text || uid::text)) as rk
          from public.questions qq
          join public.skills s on s.id = qq.skill_id
          join public.topics t on t.id = qq.topic_id
          join public.category_skills cs on cs.skill_id = qq.skill_id
          join public.assessment_categories c on c.id = cs.category_id and c.slug = p_category
         where qq.status = 'published' and (qq.access_tier = 'free' or public.has_premium())
           -- never offer a question the student dismissed
           and qq.id not in (select question_id from public.question_recommendations
                              where user_id = uid and dismissed_at is not null)
           -- a challenge is something not yet mastered, so skip questions answered correctly
           and (p_reason <> 'challenge' or qq.id not in (
                  select question_id from public.student_attempts where user_id = uid and is_correct))
      ) q
     where rk <= p_limit
  ) w;
  return result;
end $$;

create or replace function public.get_learning_plan() returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare
  uid uuid := public._require_auth(); cfg jsonb; ver text; path jsonb; strengths jsonb; opportunities jsonb;
  challenge jsonb := '[]'::jsonb; top_slug text;
begin
  select version, config into ver, cfg from public.algorithm_versions where active limit 1;

  -- Path: every category, lowest estimate first, with the next two questions at a fitting difficulty.
  select coalesce(jsonb_agg(
           p || jsonb_build_object('nextQuestions',
                  public._category_questions(p->>'slug', public._target_difficulty((p->>'estimate')::numeric, cfg), 2, 'next_in_path'))
           order by ord), '[]'::jsonb)
    into path
    from (
      select p, row_number() over (order by (p->>'estimate')::numeric, (p->>'sortOrder')::int) as ord
        from (
          select jsonb_build_object('slug', x->>'slug', 'name', x->>'name', 'sortOrder', (x->>'sortOrder')::int,
                   'estimate', (x->>'estimate')::numeric, 'label', x->>'label', 'evidenceCount', (x->>'evidenceCount')::int,
                   'status', case when x->>'label' = 'established'
                                  then case when (x->>'estimate')::numeric >= 3.75 then 'Strong'
                                            when (x->>'estimate')::numeric >= 2.5 then 'Developing' else 'Needs practice' end
                                  else 'Preliminary' end) as p
            from jsonb_array_elements(public.get_skill_profile()->'categories') x
        ) z
    ) r;

  select coalesce(jsonb_agg(v order by (v->>'estimate')::numeric desc), '[]'::jsonb) into strengths
    from (select v from jsonb_array_elements(path) v where (v->>'evidenceCount')::int > 0
          order by (v->>'estimate')::numeric desc limit 3) s;

  select coalesce(jsonb_agg(v order by (v->>'estimate')::numeric asc), '[]'::jsonb) into opportunities
    from (select v from jsonb_array_elements(path) v where (v->>'evidenceCount')::int > 0
          order by (v->>'estimate')::numeric asc limit 3) s;

  top_slug := strengths->0->>'slug';
  if top_slug is not null then
    challenge := public._category_questions(top_slug, 3, 2, 'challenge');
  end if;

  return jsonb_build_object('algorithmVersion', ver, 'path', path, 'strengths', strengths,
                            'opportunities', opportunities, 'challenge', challenge);
end $$;

-- Active recommendations (not dismissed, not yet answered). Fills up to four from the plan.
-- Safe to call repeatedly: a question already active is never added twice.
create or replace function public.get_recommendations() returns jsonb
language plpgsql volatile security definer set search_path = public as $$
declare uid uuid := public._require_auth(); plan jsonb; ver text; active int; result jsonb;
begin
  select count(*)::int into active from public.question_recommendations
   where user_id = uid and dismissed_at is null and acted_at is null;
  if active < 4 then
    plan := public.get_learning_plan();
    ver := plan->>'algorithmVersion';
    insert into public.question_recommendations (user_id, question_id, category_slug, difficulty, reason, algorithm_version)
    select uid, qq.id, src.cat, qq.difficulty, src.reason, ver
      from (
        select o.value->>'slug' as cat, 'strengthen'::text as reason, o.value->'nextQuestions'->0->>'slug' as qslug
          from jsonb_array_elements(plan->'opportunities') with ordinality as o(value, n) where o.n <= 2
        union all
        select p.value->>'slug', 'next_in_path', p.value->'nextQuestions'->0->>'slug'
          from jsonb_array_elements(plan->'path') with ordinality as p(value, n) where p.n = 1
        union all
        select c.value->>'categorySlug', 'challenge', c.value->>'slug'
          from jsonb_array_elements(plan->'challenge') with ordinality as c(value, n) where c.n = 1
      ) src
      join public.questions qq on qq.slug = src.qslug
     where src.qslug is not null
    on conflict (user_id, question_id) where dismissed_at is null and acted_at is null do nothing;
  end if;

  select coalesce(jsonb_agg(x order by created_at), '[]'::jsonb) into result from (
    select r.created_at, jsonb_build_object(
             'id', r.id, 'slug', qq.slug, 'title', qq.title, 'difficulty', qq.difficulty,
             'questionType', qq.question_type, 'topicName', t.name, 'skillName', s.name,
             'categorySlug', r.category_slug, 'reason', r.reason, 'createdAt', r.created_at) x
      from public.question_recommendations r
      join public.questions qq on qq.id = r.question_id
      join public.skills s on s.id = qq.skill_id
      join public.topics t on t.id = qq.topic_id
     where r.user_id = uid and r.dismissed_at is null and r.acted_at is null
     order by r.created_at
     limit 4
  ) z;
  return result;
end $$;

create or replace function public.dismiss_recommendation(p_id uuid) returns boolean
language plpgsql volatile security definer set search_path = public as $$
declare uid uuid := public._require_auth(); n int;
begin
  update public.question_recommendations set dismissed_at = now()
   where id = p_id and user_id = uid and dismissed_at is null and acted_at is null;
  get diagnostics n = row_count;
  return n > 0;
end $$;

-- When a student answers a recommended question within 24 hours, record it: this is what
-- the "did the recommendation help" analytics (phase 5) read.
create or replace function public._on_attempt_recommendation() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  update public.question_recommendations r
     set acted_at = new.created_at, acted_correct = new.is_correct
   where r.user_id = new.user_id and r.question_id = new.question_id
     and r.acted_at is null and r.dismissed_at is null
     and r.created_at >= new.created_at - interval '24 hours' and r.created_at <= new.created_at;
  return new;
end $$;

create trigger student_attempts_recommendation
  after insert on public.student_attempts
  for each row execute function public._on_attempt_recommendation();

revoke execute on function public._target_difficulty(numeric, jsonb) from public, anon, authenticated;
revoke execute on function public._category_questions(text, int, int, text) from public, anon, authenticated;
revoke execute on function public._on_attempt_recommendation() from public, anon, authenticated;
revoke execute on function public.get_learning_plan() from public, anon;
revoke execute on function public.get_recommendations() from public, anon;
revoke execute on function public.dismiss_recommendation(uuid) from public, anon;
grant execute on function public.get_learning_plan() to authenticated;
grant execute on function public.get_recommendations() to authenticated;
grant execute on function public.dismiss_recommendation(uuid) to authenticated;
