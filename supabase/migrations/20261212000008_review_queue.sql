-- Spaced-repetition review queue. READ-ONLY function: derived entirely from
-- student_progress (no new tables or columns, no data changes).
--
-- Schedule (a simple Leitner-style ladder):
--   * last answer was wrong ............ due again 4 hours after that attempt
--   * correct, solved once ............. due after 3 days
--   * correct, solved twice ............ due after 7 days
--   * correct, solved 3+ times ......... due after 21 days
create or replace function public.get_review_queue() returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  uid uuid := public._require_auth();
  v_items jsonb; v_total int; v_next timestamptz;
begin
  create temp table if not exists _rq (slug text, title text, difficulty smallint, topic_name text, topic_slug text, last_attempt_at timestamptz, last_is_correct boolean, due_at timestamptz) on commit drop;
  delete from _rq;
  insert into _rq
    select q.slug, q.title, q.difficulty, t.name as topic_name, t.slug as topic_slug, sp.last_attempt_at, sp.last_is_correct,
           sp.last_attempt_at + case
             when sp.last_is_correct is not true then interval '4 hours'
             when sp.correct_count <= 1 then interval '3 days'
             when sp.correct_count = 2 then interval '7 days'
             else interval '21 days' end as due_at
      from public.student_progress sp
      join public.questions q on q.id = sp.question_id and q.status = 'published'
      join public.topics t on t.id = q.topic_id
     where sp.user_id = uid and sp.attempts_count > 0 and sp.last_attempt_at is not null;

  select count(*) into v_total from _rq where due_at <= now();
  select min(due_at) into v_next from _rq where due_at > now();
  select coalesce(jsonb_agg(jsonb_build_object(
           'slug', slug, 'title', title, 'difficulty', difficulty, 'topicName', topic_name, 'topicSlug', topic_slug,
           'reason', case when last_is_correct is not true then 'missed' else 'refresh' end,
           'dueAt', due_at) order by (last_is_correct is not true) desc, due_at), '[]'::jsonb)
    into v_items from (select * from _rq where due_at <= now() order by (last_is_correct is not true) desc, due_at limit 50) d;
  drop table _rq;
  return jsonb_build_object('dueCount', v_total, 'missedCount', (select count(*) from public.student_progress sp join public.questions q on q.id = sp.question_id and q.status = 'published' where sp.user_id = uid and sp.last_is_correct is false),
                            'items', v_items, 'nextDueAt', v_next);
end $$;

revoke execute on function public.get_review_queue() from public, anon;
grant execute on function public.get_review_queue() to authenticated;
