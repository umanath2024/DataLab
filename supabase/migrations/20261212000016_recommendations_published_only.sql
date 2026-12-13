-- Recommendations only ever point at published questions. When questions are archived
-- (for example when the question bank is replaced), any open recommendation for them is
-- simply skipped and a published replacement is suggested instead. No data is changed.

create or replace function public.get_recommendations() returns jsonb
language plpgsql volatile security definer set search_path = public as $$
declare uid uuid := public._require_auth(); plan jsonb; ver text; active int; result jsonb;
begin
  select count(*)::int into active from public.question_recommendations r
    join public.questions q on q.id = r.question_id and q.status = 'published'
   where r.user_id = uid and r.dismissed_at is null and r.acted_at is null;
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
     where r.user_id = uid and r.dismissed_at is null and r.acted_at is null and qq.status = 'published'
     order by r.created_at
     limit 4
  ) z;
  return result;
end $$;
