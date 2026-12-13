-- Phase 2: "Discover Your Data Skills" diagnostic.
--
-- ADDITIVE: two new tables (RLS on), configuration added to the active algorithm
-- version, and functions. Diagnostic answers are ordinary attempts (submit_answer
-- is unchanged), so they also feed the skill model from phase 1.

update public.algorithm_versions
   set config = config || jsonb_build_object('diagnostic', jsonb_build_object(
         'min_questions', 15, 'max_questions', 25, 'min_per_category', 2,
         'easy_below', 2.5, 'hard_at', 3.5))
 where version = 'wacc-1' and not (config ? 'diagnostic');

create table public.diagnostic_assessments (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  status text not null default 'in_progress' check (status in ('in_progress','completed','abandoned')),
  min_questions int not null,
  max_questions int not null,
  algorithm_version text not null references public.algorithm_versions(version),
  started_at timestamptz not null default now(),
  completed_at timestamptz,
  report jsonb,
  created_at timestamptz not null default now()
);
create unique index diagnostic_one_open on public.diagnostic_assessments(user_id) where status = 'in_progress';
create index diagnostic_user_idx on public.diagnostic_assessments(user_id, started_at desc);

create table public.diagnostic_responses (
  assessment_id uuid not null references public.diagnostic_assessments(id) on delete cascade,
  position int not null check (position > 0),
  question_id uuid not null references public.questions(id) on delete restrict,
  attempt_id uuid not null unique references public.student_attempts(id) on delete cascade,
  skill_id uuid not null references public.skills(id) on delete restrict,
  is_correct boolean not null,
  created_at timestamptz not null default now(),
  primary key (assessment_id, position),
  unique (assessment_id, question_id)
);

alter table public.diagnostic_assessments enable row level security;
alter table public.diagnostic_responses enable row level security;
create policy diagnostic_own on public.diagnostic_assessments for select to authenticated using (user_id = auth.uid());
create policy diagnostic_responses_own on public.diagnostic_responses for select to authenticated
  using (exists (select 1 from public.diagnostic_assessments a where a.id = assessment_id and a.user_id = auth.uid()));
revoke all on public.diagnostic_assessments, public.diagnostic_responses from anon;
grant select on public.diagnostic_assessments, public.diagnostic_responses to authenticated;
revoke insert, update, delete on public.diagnostic_assessments, public.diagnostic_responses from authenticated;

-- How many diagnostic responses each category has (a response counts toward every category its skill feeds).
create or replace function public._diag_coverage(p_id uuid)
returns table(slug text, name text, sort_order int, responses int)
language sql stable security definer set search_path = public as $$
  select c.slug, c.name, c.sort_order, count(r.position)::int
    from public.assessment_categories c
    left join public.category_skills cs on cs.category_id = c.id
    left join public.diagnostic_responses r on r.skill_id = cs.skill_id and r.assessment_id = p_id
   where c.active
   group by c.id, c.slug, c.name, c.sort_order
$$;

create or replace function public._diag_state(p_id uuid) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare a public.diagnostic_assessments; answered int; min_cov int;
begin
  select * into a from public.diagnostic_assessments where id = p_id;
  select count(*) into answered from public.diagnostic_responses where assessment_id = p_id;
  min_cov := coalesce((select (config->'diagnostic'->>'min_per_category')::int from public.algorithm_versions where active limit 1), 2);
  return jsonb_build_object(
    'id', a.id, 'status', a.status, 'answered', answered,
    'minQuestions', a.min_questions, 'maxQuestions', a.max_questions,
    'coverage', coalesce((select jsonb_agg(jsonb_build_object('slug', slug, 'name', name, 'responses', responses, 'target', min_cov) order by sort_order)
                            from public._diag_coverage(p_id)), '[]'::jsonb),
    'startedAt', a.started_at, 'completedAt', a.completed_at);
end $$;

-- Open the student's diagnostic, or resume the one in progress.
create or replace function public.start_diagnostic() returns jsonb
language plpgsql volatile security definer set search_path = public as $$
declare uid uuid := public._require_auth(); cfg jsonb; ver text; id uuid;
begin
  select version, config into ver, cfg from public.algorithm_versions where active limit 1;
  select a.id into id from public.diagnostic_assessments a where a.user_id = uid and a.status = 'in_progress';
  if id is null then
    insert into public.diagnostic_assessments (user_id, min_questions, max_questions, algorithm_version)
    values (uid, (cfg->'diagnostic'->>'min_questions')::int, (cfg->'diagnostic'->>'max_questions')::int, ver)
    returning diagnostic_assessments.id into id;
  end if;
  return public._diag_state(id);
end $$;

-- Abandon the open diagnostic (kept for history) and start a fresh one. Students may retake at any time.
create or replace function public.restart_diagnostic() returns jsonb
language plpgsql volatile security definer set search_path = public as $$
declare uid uuid := public._require_auth();
begin
  update public.diagnostic_assessments set status = 'abandoned' where user_id = uid and status = 'in_progress';
  return public.start_diagnostic();
end $$;

-- Pick the next question: the category with least coverage first, then the skill in it that
-- has had the least diagnostic evidence, a difficulty near the student's current estimate,
-- fresh questions before repeats, and a format not yet used in this diagnostic.
create or replace function public.next_diagnostic_question(p_id uuid) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare
  uid uuid := public._require_auth(); a public.diagnostic_assessments; cfg jsonb;
  answered int; cat record; sk record; est numeric; d int; q record;
begin
  select * into a from public.diagnostic_assessments where id = p_id and user_id = uid;
  if not found or a.status <> 'in_progress' then return null; end if;
  select config into cfg from public.algorithm_versions where version = a.algorithm_version;
  select count(*) into answered from public.diagnostic_responses where assessment_id = p_id;
  if answered >= a.max_questions then return null; end if;

  select c.id, c.slug into cat
    from public.assessment_categories c
    left join lateral (select count(r.position) n from public.category_skills cs
                         join public.diagnostic_responses r on r.skill_id = cs.skill_id and r.assessment_id = p_id
                        where cs.category_id = c.id) cov on true
   where c.active
   order by coalesce(cov.n, 0), c.sort_order
   limit 1;

  for sk in
    select cs.skill_id, s.slug, s.name, cs.weight
      from public.category_skills cs join public.skills s on s.id = cs.skill_id
     where cs.category_id = cat.id
     order by cs.weight desc,
              (select count(*) from public.diagnostic_responses r where r.skill_id = cs.skill_id and r.assessment_id = p_id) asc,
              md5(cs.skill_id::text || answered::text)
  loop
    select estimate into est from public.student_skill_proficiency where user_id = uid and skill_id = sk.skill_id;
    est := coalesce(est, 3);
    d := case when est < coalesce((cfg->'diagnostic'->>'easy_below')::numeric, 2.5) then 1
              when est < coalesce((cfg->'diagnostic'->>'hard_at')::numeric, 3.5) then 2 else 3 end;
    select qq.* into q
      from public.questions qq
     where qq.skill_id = sk.skill_id and qq.status = 'published'
       and (qq.access_tier = 'free' or public.has_premium())
       and qq.id not in (select question_id from public.diagnostic_responses where assessment_id = p_id)
     order by (qq.id in (select question_id from public.student_attempts where user_id = uid)) asc,
              abs(qq.difficulty - d),
              (select count(*) from public.diagnostic_responses r join public.questions rq on rq.id = r.question_id
                where r.assessment_id = p_id and rq.question_type = qq.question_type) asc,
              md5(qq.id::text || p_id::text)
     limit 1;
    if found then
      return jsonb_build_object('slug', q.slug, 'title', q.title, 'difficulty', q.difficulty,
        'questionType', q.question_type, 'skillName', sk.name, 'categorySlug', cat.slug,
        'position', answered + 1, 'maxQuestions', a.max_questions);
    end if;
  end loop;
  return null;
end $$;

-- Record a diagnostic answer after the normal submit. Completes the diagnostic when the
-- stopping rule is met: at least min_questions AND every category has min_per_category
-- responses, or max_questions is reached.
create or replace function public.record_diagnostic_response(p_id uuid, p_question_id uuid, p_attempt_id uuid) returns jsonb
language plpgsql volatile security definer set search_path = public as $$
declare
  uid uuid := public._require_auth(); a public.diagnostic_assessments; answered int; skill uuid; ok boolean;
  min_cov int; uncovered int; done boolean;
begin
  select * into a from public.diagnostic_assessments where id = p_id and user_id = uid for update;
  if not found then raise exception 'Diagnostic not found'; end if;
  if a.status <> 'in_progress' then return public._diag_state(p_id); end if;
  if exists (select 1 from public.diagnostic_responses where assessment_id = p_id and question_id = p_question_id) then
    return public._diag_state(p_id);
  end if;
  select sa.is_correct into ok from public.student_attempts sa
   where sa.id = p_attempt_id and sa.user_id = uid and sa.question_id = p_question_id;
  if not found then raise exception 'Attempt does not match this question'; end if;
  select skill_id into skill from public.questions where id = p_question_id;
  select count(*) into answered from public.diagnostic_responses where assessment_id = p_id;

  insert into public.diagnostic_responses (assessment_id, position, question_id, attempt_id, skill_id, is_correct)
  values (p_id, answered + 1, p_question_id, p_attempt_id, skill, ok);
  answered := answered + 1;

  min_cov := coalesce((select (config->'diagnostic'->>'min_per_category')::int from public.algorithm_versions where version = a.algorithm_version), 2);
  select count(*) into uncovered from public._diag_coverage(p_id) where responses < min_cov;
  done := answered >= a.max_questions or (answered >= a.min_questions and uncovered = 0);
  if done then
    update public.diagnostic_assessments
       set status = 'completed', completed_at = now(), report = public._diag_report(p_id)
     where id = p_id;
  end if;
  return public._diag_state(p_id);
end $$;

-- Report built from the student's current skill profile, with evidence from this diagnostic.
create or replace function public._diag_report(p_id uuid) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare prof jsonb; cov jsonb; min_cov int; ver text; base jsonb; uid uuid := auth.uid();
begin
  select user_id into uid from public.diagnostic_assessments where id = p_id;
  select algorithm_version into ver from public.diagnostic_assessments where id = p_id;
  min_cov := coalesce((select (config->'diagnostic'->>'min_per_category')::int from public.algorithm_versions where version = ver), 2);
  prof := public.get_skill_profile();
  cov := (select coalesce(jsonb_object_agg(slug, responses), '{}'::jsonb) from public._diag_coverage(p_id));
  base := (select coalesce(jsonb_agg(jsonb_build_object(
            'slug', c->>'slug', 'name', c->>'name', 'sortOrder', (c->>'sortOrder')::int,
            'estimate', (c->>'estimate')::numeric, 'confidence', (c->>'confidence')::numeric,
            'label', c->>'label', 'evidenceCount', (c->>'evidenceCount')::int,
            'diagnosticResponses', coalesce((cov->>(c->>'slug'))::int, 0),
            'insufficientEvidence', coalesce((cov->>(c->>'slug'))::int, 0) < min_cov,
            'status', case when c->>'label' = 'established'
                           then case when (c->>'estimate')::numeric >= 3.75 then 'Strong'
                                     when (c->>'estimate')::numeric >= 2.5 then 'Developing' else 'Needs practice' end
                           else 'Preliminary' end) order by (c->>'sortOrder')::int), '[]'::jsonb)
           from jsonb_array_elements(prof->'categories') c);
  return jsonb_build_object(
    'algorithmVersion', ver,
    'generatedAt', now(),
    'categories', base,
    'overall', jsonb_build_object(
      'estimate', (select round(avg((x->>'estimate')::numeric), 2) from jsonb_array_elements(base) x),
      'label', case when (select bool_and(x->>'label' = 'established') from jsonb_array_elements(base) x) then 'established' else 'preliminary' end),
    'strongest', coalesce((select jsonb_agg(x order by (x->>'estimate')::numeric desc) from (
                  select x from jsonb_array_elements(base) x where x->>'label' <> 'not_started' order by (x->>'estimate')::numeric desc limit 3) s), '[]'::jsonb),
    'needsImprovement', coalesce((select jsonb_agg(x order by (x->>'estimate')::numeric asc) from (
                  select x from jsonb_array_elements(base) x where x->>'label' <> 'not_started' order by (x->>'estimate')::numeric asc limit 3) s), '[]'::jsonb),
    'suggestedSequence', coalesce((select jsonb_agg(x->>'slug' order by (x->>'estimate')::numeric asc) from jsonb_array_elements(base) x), '[]'::jsonb),
    'insufficientEvidence', coalesce((select jsonb_agg(x->>'slug') from jsonb_array_elements(base) x where (x->>'insufficientEvidence')::boolean), '[]'::jsonb)
  );
end $$;

create or replace function public.get_diagnostic_report(p_id uuid) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare uid uuid := public._require_auth(); r jsonb;
begin
  select report into r from public.diagnostic_assessments where id = p_id and user_id = uid and status = 'completed';
  if r is null then raise exception 'No completed report for this diagnostic'; end if;
  return r;
end $$;

create or replace function public.list_diagnostics() returns jsonb
language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_agg(jsonb_build_object('id', id, 'status', status, 'startedAt', started_at, 'completedAt', completed_at,
           'answered', (select count(*) from public.diagnostic_responses r where r.assessment_id = a.id))
         order by started_at desc), '[]'::jsonb)
    from public.diagnostic_assessments a where user_id = public._require_auth()
$$;

revoke execute on function public._diag_coverage(uuid) from public, anon, authenticated;
revoke execute on function public._diag_state(uuid) from public, anon, authenticated;
revoke execute on function public._diag_report(uuid) from public, anon, authenticated;
revoke execute on function public.start_diagnostic() from public, anon;
revoke execute on function public.restart_diagnostic() from public, anon;
revoke execute on function public.next_diagnostic_question(uuid) from public, anon;
revoke execute on function public.record_diagnostic_response(uuid, uuid, uuid) from public, anon;
revoke execute on function public.get_diagnostic_report(uuid) from public, anon;
revoke execute on function public.list_diagnostics() from public, anon;
grant execute on function public.start_diagnostic() to authenticated;
grant execute on function public.restart_diagnostic() to authenticated;
grant execute on function public.next_diagnostic_question(uuid) to authenticated;
grant execute on function public.record_diagnostic_response(uuid, uuid, uuid) to authenticated;
grant execute on function public.get_diagnostic_report(uuid) to authenticated;
grant execute on function public.list_diagnostics() to authenticated;
