-- Per-skill proficiency model (phase 1 of the adaptive engine).
--
-- ADDITIVE ONLY: new tables, a seed, and an AFTER INSERT trigger on
-- student_attempts. No existing table, column, function or row is changed.
-- submit_answer() is untouched; the trigger records evidence after it inserts.
--
-- Model (algorithm version 'wacc-1', weighted accuracy with a prior):
--   evidence weight  w = difficulty weight x (1 for the first attempt at a
--                        question, repeat_weight for every later attempt)
--   proficiency      p = (correct_w + prior_obs/2) / (total_w + prior_obs)
--   estimate         = 1 + 4p   (scale 1..5; no evidence = 3, shown as preliminary)
--   confidence       = total_w / (total_w + confidence_k)
-- Parameters live in algorithm_versions.config so admins can tune them, and
-- every estimate records the version it was computed with.

create table public.assessment_categories (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  name text not null,
  description text not null default '',
  sort_order int not null default 0,
  active boolean not null default true,
  created_at timestamptz not null default now()
);

-- Several skills can feed one category; weight sets how much each contributes.
create table public.category_skills (
  category_id uuid not null references public.assessment_categories(id) on delete cascade,
  skill_id uuid not null references public.skills(id) on delete restrict,
  weight numeric(3,2) not null default 1 check (weight > 0 and weight <= 1),
  primary key (category_id, skill_id)
);

create table public.algorithm_versions (
  version text primary key check (version ~ '^[a-z0-9.-]+$'),
  description text not null,
  config jsonb not null,
  active boolean not null default false,
  created_at timestamptz not null default now()
);
create unique index algorithm_one_active on public.algorithm_versions (active) where active;

-- Append-only ledger: one row per attempt. Source of truth for every estimate,
-- and the audit trail for "why was this student shown this".
create table public.skill_evidence (
  attempt_id uuid primary key references public.student_attempts(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  question_id uuid not null references public.questions(id) on delete restrict,
  skill_id uuid not null references public.skills(id) on delete restrict,
  difficulty smallint not null,
  is_correct boolean not null,
  is_repeat boolean not null default false,
  weight numeric(6,3) not null,
  algorithm_version text not null references public.algorithm_versions(version),
  created_at timestamptz not null default now()
);
create index skill_evidence_user_skill_idx on public.skill_evidence (user_id, skill_id, created_at);

-- Current estimate per student and skill (derived; rebuilt from the ledger).
create table public.student_skill_proficiency (
  user_id uuid not null references auth.users(id) on delete cascade,
  skill_id uuid not null references public.skills(id) on delete restrict,
  estimate numeric(4,2) not null default 3 check (estimate between 1 and 5),
  confidence numeric(4,3) not null default 0 check (confidence between 0 and 1),
  evidence_count int not null default 0,
  evidence_weight numeric(8,3) not null default 0,
  correct_weight numeric(8,3) not null default 0,
  last_assessed_at timestamptz,
  algorithm_version text not null references public.algorithm_versions(version),
  updated_at timestamptz not null default now(),
  primary key (user_id, skill_id)
);

-- ---------------------------------------------------------------- RLS
alter table public.assessment_categories enable row level security;
alter table public.category_skills enable row level security;
alter table public.algorithm_versions enable row level security;
alter table public.skill_evidence enable row level security;
alter table public.student_skill_proficiency enable row level security;

create policy categories_read on public.assessment_categories for select to authenticated using (true);
create policy category_skills_read on public.category_skills for select to authenticated using (true);
create policy algorithm_read on public.algorithm_versions for select to authenticated using (true);
create policy evidence_own on public.skill_evidence for select to authenticated using (user_id = auth.uid());
create policy proficiency_own on public.student_skill_proficiency for select to authenticated using (user_id = auth.uid());
-- No insert/update/delete policies: students cannot write these tables directly.

revoke all on public.assessment_categories, public.category_skills, public.algorithm_versions,
  public.skill_evidence, public.student_skill_proficiency from anon;
grant select on public.assessment_categories, public.category_skills, public.algorithm_versions,
  public.skill_evidence, public.student_skill_proficiency to authenticated;
-- Writes happen only inside security definer functions.
revoke insert, update, delete on public.assessment_categories, public.category_skills, public.algorithm_versions,
  public.skill_evidence, public.student_skill_proficiency from authenticated;

-- ---------------------------------------------------------------- seed
insert into public.algorithm_versions (version, description, config, active) values (
  'wacc-1',
  'Weighted accuracy with a prior. Difficulty-weighted; repeat exposure counts less.',
  '{"prior_obs": 2, "repeat_weight": 0.25, "diff_weights": {"1": 1.0, "2": 1.5, "3": 2.0}, "confidence_k": 4, "established_min_evidence": 5, "established_min_confidence": 0.5}',
  true)
on conflict (version) do nothing;

insert into public.assessment_categories (slug, name, sort_order) values
  ('table-interpretation', 'Table interpretation', 1),
  ('trends-comparisons', 'Identifying trends and comparisons', 2),
  ('bar-charts', 'Bar chart interpretation', 3),
  ('line-graphs', 'Line graph interpretation', 4),
  ('scatterplots', 'Scatterplot interpretation', 5),
  ('ratios-proportions', 'Ratios and proportions', 6),
  ('percentages-comparisons', 'Percentages and quantitative comparisons', 7),
  ('statistical-reasoning', 'Statistical reasoning', 8),
  ('passage-and-data', 'Combining passages with tables or graphs', 9),
  ('evidence-conclusions', 'Evidence-based conclusions and claims', 10)
on conflict (slug) do nothing;

-- Mapping from the 18 existing skills. Weights are a starting point for admins to tune.
insert into public.category_skills (category_id, skill_id, weight)
select c.id, s.id, m.w from (values
  ('table-interpretation', 'table-locate', 1), ('table-interpretation', 'table-compare', 1),
  ('trends-comparisons', 'line-trend', 1), ('trends-comparisons', 'line-compare', 1), ('trends-comparisons', 'bar-groups', 0.5),
  ('bar-charts', 'bar-read', 1), ('bar-charts', 'bar-groups', 1),
  ('line-graphs', 'line-trend', 1), ('line-graphs', 'line-compare', 1),
  ('scatterplots', 'scatter-relationship', 1), ('scatterplots', 'scatter-exception', 1),
  ('ratios-proportions', 'percent-share', 1), ('ratios-proportions', 'percent-change', 0.5),
  ('percentages-comparisons', 'percent-share', 1), ('percentages-comparisons', 'percent-change', 1),
  ('statistical-reasoning', 'overgeneralization', 1), ('statistical-reasoning', 'hypothesis-weaken', 0.5), ('statistical-reasoning', 'true-but-irrelevant', 0.5),
  ('passage-and-data', 'text-condition', 1), ('passage-and-data', 'data-illustrates', 1),
  ('evidence-conclusions', 'claim-support', 1), ('evidence-conclusions', 'claim-complete', 1),
  ('evidence-conclusions', 'hypothesis-support', 0.5), ('evidence-conclusions', 'hypothesis-weaken', 0.5)
) m(cat, skill, w)
join public.assessment_categories c on c.slug = m.cat
join public.skills s on s.slug = m.skill
on conflict do nothing;

-- ---------------------------------------------------------------- engine
-- Recompute one student's estimate for one skill from the ledger, using the active config.
create or replace function public._recompute_skill(p_user uuid, p_skill uuid) returns void
language plpgsql security definer set search_path = public as $$
declare
  cfg jsonb; ver text; prior numeric; k numeric; ev int; w numeric; cw numeric; p numeric;
begin
  select version, config into ver, cfg from public.algorithm_versions where active limit 1;
  prior := coalesce((cfg->>'prior_obs')::numeric, 2);
  k := coalesce((cfg->>'confidence_k')::numeric, 4);
  select count(*), coalesce(sum(weight), 0), coalesce(sum(weight) filter (where is_correct), 0)
    into ev, w, cw
    from public.skill_evidence where user_id = p_user and skill_id = p_skill;
  p := (cw + prior / 2) / (w + prior);
  insert into public.student_skill_proficiency as sp
    (user_id, skill_id, estimate, confidence, evidence_count, evidence_weight, correct_weight, last_assessed_at, algorithm_version, updated_at)
  values (p_user, p_skill, round(1 + 4 * p, 2), round(w / (w + k), 3), ev, w, cw,
          (select max(created_at) from public.skill_evidence where user_id = p_user and skill_id = p_skill), ver, now())
  on conflict (user_id, skill_id) do update set
    estimate = excluded.estimate, confidence = excluded.confidence, evidence_count = excluded.evidence_count,
    evidence_weight = excluded.evidence_weight, correct_weight = excluded.correct_weight,
    last_assessed_at = excluded.last_assessed_at, algorithm_version = excluded.algorithm_version, updated_at = now();
end $$;

-- Record evidence for each new attempt. Runs inside the insert that submit_answer already performs.
create or replace function public._on_attempt_evidence() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  q record; cfg jsonb; ver text; repeat_w numeric; dw numeric; prior_seen boolean; wt numeric;
begin
  select id, skill_id, difficulty into q from public.questions where id = new.question_id;
  -- never block a student's answer: questions without a skill or difficulty simply add no evidence
  if q.id is null or q.skill_id is null or q.difficulty is null then return new; end if;
  select version, config into ver, cfg from public.algorithm_versions where active limit 1;
  repeat_w := coalesce((cfg->>'repeat_weight')::numeric, 0.25);
  dw := coalesce((cfg->'diff_weights'->>q.difficulty::text)::numeric, 1);
  prior_seen := exists (select 1 from public.skill_evidence where user_id = new.user_id and question_id = new.question_id and skill_id = q.skill_id);
  wt := dw * case when prior_seen then repeat_w else 1 end;
  insert into public.skill_evidence (attempt_id, user_id, question_id, skill_id, difficulty, is_correct, is_repeat, weight, algorithm_version)
  values (new.id, new.user_id, new.question_id, q.skill_id, q.difficulty, new.is_correct, prior_seen, wt, ver)
  on conflict (attempt_id) do nothing;
  perform public._recompute_skill(new.user_id, q.skill_id);
  return new;
end $$;

drop trigger if exists student_attempts_skill_evidence on public.student_attempts;
create trigger student_attempts_skill_evidence after insert on public.student_attempts
  for each row execute function public._on_attempt_evidence();

-- Backfill from existing attempts, replayed in order so repeat detection matches
-- what the trigger produces for new attempts. Idempotent (on conflict do nothing).
do $$
declare
  a record; cfg jsonb; ver text; repeat_w numeric; dw numeric; prior_seen boolean; wt numeric;
begin
  select version, config into ver, cfg from public.algorithm_versions where active limit 1;
  repeat_w := coalesce((cfg->>'repeat_weight')::numeric, 0.25);
  for a in
    select sa.id, sa.user_id, sa.question_id, q.skill_id, q.difficulty
      from public.student_attempts sa join public.questions q on q.id = sa.question_id
     where q.skill_id is not null and q.difficulty is not null
     order by sa.created_at, sa.id
  loop
    dw := coalesce((cfg->'diff_weights'->>a.difficulty::text)::numeric, 1);
    prior_seen := exists (select 1 from public.skill_evidence e where e.user_id = a.user_id and e.question_id = a.question_id and e.skill_id = a.skill_id);
    wt := dw * case when prior_seen then repeat_w else 1 end;
    insert into public.skill_evidence (attempt_id, user_id, question_id, skill_id, difficulty, is_correct, is_repeat, weight, algorithm_version)
    select a.id, a.user_id, a.question_id, a.skill_id, a.difficulty, sa.is_correct, prior_seen, wt, ver
      from public.student_attempts sa where sa.id = a.id
    on conflict (attempt_id) do nothing;
  end loop;
  for a in select distinct user_id, skill_id from public.skill_evidence loop
    perform public._recompute_skill(a.user_id, a.skill_id);
  end loop;
end $$;

-- ---------------------------------------------------------------- read API
-- Labels follow the spec's rule: never present a definitive score from thin evidence.
--   not_started  no evidence yet
--   preliminary  some evidence, below the established thresholds
--   developing   enough evidence, but confidence still low
--   established  enough evidence and confidence
create or replace function public._proficiency_label(p_count bigint, p_conf numeric, cfg jsonb) returns text
language sql immutable as $$
  select case
    when p_count = 0 then 'not_started'
    when p_count < coalesce((cfg->>'established_min_evidence')::bigint, 5) then 'preliminary'
    when p_conf < coalesce((cfg->>'established_min_confidence')::numeric, 0.5) then 'developing'
    else 'established' end
$$;

create or replace function public.get_skill_profile() returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare
  uid uuid := public._require_auth();
  cfg jsonb; ver text;
begin
  select version, config into ver, cfg from public.algorithm_versions where active limit 1;
  return jsonb_build_object(
    'algorithmVersion', ver,
    'categories', coalesce((
      select jsonb_agg(jsonb_build_object(
        'slug', c.slug, 'name', c.name, 'sortOrder', c.sort_order,
        'estimate', case when z.w > 0 then round(z.est::numeric, 2) else 3 end,
        'confidence', case when z.w > 0 then round((z.w / (z.w + 4))::numeric, 3) else 0 end,
        'evidenceCount', coalesce(z.n, 0),
        'label', public._proficiency_label(coalesce(z.n, 0), coalesce(z.w / (z.w + 4), 0), cfg),
        'skills', z.skills
      ) order by c.sort_order)
      from public.assessment_categories c
      left join lateral (
        select sum(p.evidence_weight * cs.weight) w,
               sum(p.estimate * p.evidence_weight * cs.weight) / nullif(sum(p.evidence_weight * cs.weight), 0) est,
               sum(p.evidence_count) n,
               jsonb_agg(jsonb_build_object('slug', s.slug, 'name', s.name, 'estimate', round(p.estimate, 2), 'confidence', p.confidence,
                                           'evidenceCount', p.evidence_count, 'label', public._proficiency_label(p.evidence_count, p.confidence, cfg))
                         order by s.slug) skills
          from public.category_skills cs
          join public.skills s on s.id = cs.skill_id
          join public.student_skill_proficiency p on p.skill_id = s.id and p.user_id = uid
         where cs.category_id = c.id
      ) z on true
      where c.active
    ), '[]'::jsonb)
  );
end $$;

revoke execute on function public._proficiency_label(bigint, numeric, jsonb) from public, anon;
revoke execute on function public._recompute_skill(uuid, uuid) from public, anon, authenticated;
revoke execute on function public._on_attempt_evidence() from public, anon, authenticated;
revoke execute on function public.get_skill_profile() from public, anon;
grant execute on function public.get_skill_profile() to authenticated;
