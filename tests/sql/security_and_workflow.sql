-- SAT DataLab database test suite (RLS, answer-key secrecy, entitlements,
-- grading, progress, publishing workflow, versioning, delete protection).
--
-- Runs entirely inside one transaction and ALWAYS rolls back: the suite ends
-- by raising an exception whose message is the result report. Run with:
--   psql "$DATABASE_URL" -f tests/sql/security_and_workflow.sql
-- or via the Supabase SQL editor / MCP execute_sql. Expect the final error
-- "TEST REPORT: … passed=N failed=0".

create or replace function pg_temp.act_as(p_user uuid, p_role text default 'authenticated') returns void
language plpgsql as $$
begin
  execute 'reset role';
  perform set_config('request.jwt.claims', json_build_object('sub', p_user, 'role', p_role)::text, true);
  perform set_config('request.jwt.claim.sub', coalesce(p_user::text, ''), true);
  execute format('set local role %I', p_role);
end $$;

create or replace function pg_temp.run() returns text language plpgsql as $$
declare
  s1 uuid := gen_random_uuid(); s2 uuid := gen_random_uuid(); rv uuid := gen_random_uuid(); ad uuid := gen_random_uuid();
  qid uuid; pid uuid; doc jsonb; res jsonb; n int; ok boolean; err text;
  passed int := 0; failed int := 0; report text := '';
  base jsonb := '{
    "slug":"zz-test-question","title":"Test question","satDomain":"PSDA","topicSlug":"tables","skillSlug":"read-tables",
    "difficulty":1,"questionType":"table","accessTier":"free","learningObjective":"test","passage":null,
    "questionText":"Which is largest?","answerFormat":"multiple_choice",
    "options":[{"label":"A","body":"One"},{"label":"B","body":"Two"}],
    "answerKey":{"format":"multiple_choice","correctLabel":"B"},
    "explanations":{"solution":"Two is the largest value here.","options":{"A":"One is smaller."}},
    "hints":["Compare"],"tags":["test"],
    "datasets":[{"key":"d","title":"D","columns":[{"key":"n","label":"N","type":"text"},{"key":"v","label":"V","type":"number"}],
                 "rows":[{"n":"One","v":1},{"n":"Two","v":2}]}],
    "visualizations":[{"kind":"table","datasetKey":"d","config":{"x":"n","y":[]},"interactions":{"sort":true}}]}';
begin
  -- ------------------------------------------------ fixtures (as postgres)
  insert into auth.users(id, email, aud, role, raw_user_meta_data) values
    (s1, 'zz-s1@test.local', 'authenticated', 'authenticated', '{"display_name":"Student One"}'),
    (s2, 'zz-s2@test.local', 'authenticated', 'authenticated', '{}'),
    (rv, 'zz-rv@test.local', 'authenticated', 'authenticated', '{}'),
    (ad, 'zz-ad@test.local', 'authenticated', 'authenticated', '{}');
  insert into public.user_roles(user_id, role) values (rv, 'reviewer'), (ad, 'admin');

  -- T: signup trigger created profile + student role
  ok := (select count(*) from public.user_roles where user_id = s1 and role = 'student') = 1
        and (select display_name from public.profiles where id = s1) = 'Student One';
  if ok then passed := passed + 1; else failed := failed + 1; report := report || ' FAIL:signup_trigger'; end if;

  -- ------------------------------------------------ authoring as reviewer
  perform pg_temp.act_as(rv);
  res := public.admin_save_question(base);
  qid := (res->>'id')::uuid;
  ok := (res->>'version')::int = 1;
  if ok then passed := passed + 1; else failed := failed + 1; report := report || ' FAIL:reviewer_create'; end if;

  -- T: server-side validation rejects a key that is not an option
  begin
    perform public.admin_save_question(base || '{"slug":"zz-bad","answerKey":{"format":"multiple_choice","correctLabel":"D"}}');
    failed := failed + 1; report := report || ' FAIL:validation_key';
  exception when others then passed := passed + 1; end;

  -- T: student cannot see the draft via RPC or tables
  perform pg_temp.act_as(s1);
  begin perform public.get_question('zz-test-question'); failed := failed + 1; report := report || ' FAIL:draft_visible';
  exception when others then passed := passed + 1; end;
  select count(*) into n from public.questions;
  if n = 0 then passed := passed + 1; else failed := failed + 1; report := report || ' FAIL:rls_questions'; end if;
  select count(*) into n from public.answer_keys;
  if n = 0 then passed := passed + 1; else failed := failed + 1; report := report || ' FAIL:rls_answer_keys'; end if;
  select count(*) into n from public.explanations;
  if n = 0 then passed := passed + 1; else failed := failed + 1; report := report || ' FAIL:rls_explanations'; end if;

  -- T: student cannot call staff RPCs or write tables directly
  begin perform public.admin_save_question(base || '{"slug":"zz-student"}'); failed := failed + 1; report := report || ' FAIL:student_admin_rpc';
  exception when others then passed := passed + 1; end;
  begin perform public.admin_get_question(qid); failed := failed + 1; report := report || ' FAIL:student_admin_get';
  exception when others then passed := passed + 1; end;
  begin insert into public.student_attempts(user_id, question_id, question_version, is_correct) values (s1, qid, 1, true);
    failed := failed + 1; report := report || ' FAIL:direct_insert';
  exception when others then passed := passed + 1; end;
  begin insert into public.user_roles(user_id, role) values (s1, 'admin'); failed := failed + 1; report := report || ' FAIL:self_promote';
  exception when others then passed := passed + 1; end;

  -- ------------------------------------------------ publishing workflow
  perform pg_temp.act_as(rv);
  perform public.admin_transition_question(qid, 'pending_review', 'ready');
  perform public.admin_transition_question(qid, 'approved', 'checked');
  begin perform public.admin_transition_question(qid, 'published'); failed := failed + 1; report := report || ' FAIL:reviewer_publish';
  exception when others then passed := passed + 1; end;
  perform pg_temp.act_as(ad);
  begin perform public.admin_transition_question(qid, 'archived'); failed := failed + 1; report := report || ' FAIL:skip_transition';
  exception when others then passed := passed + 1; end;
  perform public.admin_transition_question(qid, 'published', 'go');
  select count(*) into n from public.content_reviews where question_id = qid;
  if n = 3 then passed := passed + 1; else failed := failed + 1; report := report || ' FAIL:review_log=' || n; end if;

  -- T: published content cannot be edited in place
  begin perform public.admin_save_question(base || jsonb_build_object('id', qid)); failed := failed + 1; report := report || ' FAIL:edit_published';
  exception when others then passed := passed + 1; end;

  -- ------------------------------------------------ student experience
  perform pg_temp.act_as(s1);
  doc := public.get_question('zz-test-question');
  ok := doc is not null and not (doc ? 'answerKey') and not (doc ? 'explanations') and not (doc ? 'status')
        and position('"correctLabel"' in doc::text) = 0 and jsonb_array_length(doc->'datasets'->0->'rows') = 2;
  if ok then passed := passed + 1; else failed := failed + 1; report := report || ' FAIL:answer_key_hidden'; end if;

  select count(*) into n from jsonb_array_elements(public.list_questions(null)) e where e->>'slug' = 'zz-test-question';
  if n = 1 then passed := passed + 1; else failed := failed + 1; report := report || ' FAIL:list_questions'; end if;

  res := public.submit_answer(qid, 'A', null, 12000, '{"sort":2}');
  ok := (res->>'isCorrect')::boolean = false and res->>'correctLabel' = 'B' and res#>>'{explanations,options,A}' = 'One is smaller.';
  if ok then passed := passed + 1; else failed := failed + 1; report := report || ' FAIL:grade_wrong'; end if;
  res := public.submit_answer(qid, 'B', null, 5000, '{}');
  if (res->>'isCorrect')::boolean then passed := passed + 1; else failed := failed + 1; report := report || ' FAIL:grade_right'; end if;
  begin perform public.submit_answer(qid, 'Z', null, 0, '{}'); failed := failed + 1; report := report || ' FAIL:invalid_label';
  exception when others then passed := passed + 1; end;

  select count(*) into n from public.student_progress where user_id = s1 and question_id = qid
     and attempts_count = 2 and correct_count = 1 and completed and last_is_correct and total_time_ms = 17000;
  if n = 1 then passed := passed + 1; else failed := failed + 1; report := report || ' FAIL:progress'; end if;

  res := public.get_dashboard();
  ok := (res->>'attemptedQuestions')::int >= 1 and (res->>'attempts')::int = 2 and res->>'displayName' = 'Student One';
  if ok then passed := passed + 1; else failed := failed + 1; report := report || ' FAIL:dashboard'; end if;

  ok := public.toggle_bookmark(qid);  -- separate statement: get_question is STABLE and reads a fresh snapshot
  if ok and (public.get_question('zz-test-question')->>'bookmarked')::boolean
  then passed := passed + 1; else failed := failed + 1; report := report || ' FAIL:bookmark'; end if;

  res := public.get_review(qid);
  if jsonb_array_length(res->'attempts') = 2 then passed := passed + 1; else failed := failed + 1; report := report || ' FAIL:review'; end if;

  -- T: another student sees none of s1's data and no review before attempting
  perform pg_temp.act_as(s2);
  select count(*) into n from public.student_attempts;
  if n = 0 then passed := passed + 1; else failed := failed + 1; report := report || ' FAIL:attempt_isolation'; end if;
  select count(*) into n from public.bookmarks;
  if n = 0 then passed := passed + 1; else failed := failed + 1; report := report || ' FAIL:bookmark_isolation'; end if;
  if public.get_review(qid) is null then passed := passed + 1; else failed := failed + 1; report := report || ' FAIL:review_leak'; end if;

  -- T: numeric grading incl. fractions and tolerance, via a numeric question
  perform pg_temp.act_as(ad);
  res := public.admin_save_question(base || '{"slug":"zz-numeric","answerFormat":"numeric","options":[],
    "answerKey":{"format":"numeric","value":0.375,"tolerance":0.001,"acceptedForms":[]},"accessTier":"premium",
    "explanations":{"solution":"Three eighths is 0.375.","options":{}}}');
  pid := (res->>'id')::uuid;
  perform public.admin_transition_question(pid, 'pending_review');
  perform public.admin_transition_question(pid, 'approved');
  perform public.admin_transition_question(pid, 'published');

  -- T: premium entitlement enforced on the server
  perform pg_temp.act_as(s2);
  begin perform public.get_question('zz-numeric'); failed := failed + 1; report := report || ' FAIL:premium_open';
  exception when others then passed := passed + 1; end;
  begin perform public.submit_answer(pid, null, '3/8', 0, '{}'); failed := failed + 1; report := report || ' FAIL:premium_submit';
  exception when others then passed := passed + 1; end;
  execute 'reset role';
  insert into public.entitlements(user_id, tier) values (s2, 'premium');
  perform pg_temp.act_as(s2);
  if public.get_question('zz-numeric') is not null then passed := passed + 1; else failed := failed + 1; report := report || ' FAIL:premium_grant'; end if;
  ok := (public.submit_answer(pid, null, '3/8', 0, '{}')->>'isCorrect')::boolean
        and (public.submit_answer(pid, null, '.375', 0, '{}')->>'isCorrect')::boolean
        and not (public.submit_answer(pid, null, '0.38', 0, '{}')->>'isCorrect')::boolean;
  if ok then passed := passed + 1; else failed := failed + 1; report := report || ' FAIL:numeric_grading'; end if;
  begin perform public.submit_answer(pid, null, '1e9', 0, '{}'); failed := failed + 1; report := report || ' FAIL:numeric_invalid';
  exception when others then passed := passed + 1; end;

  -- T: rate limit (20 submissions per minute)
  begin
    for n in 1..25 loop perform public.submit_answer(pid, null, '1', 0, '{}'); end loop;
    failed := failed + 1; report := report || ' FAIL:rate_limit';
  exception when others then
    if sqlerrm ilike '%rate limit%' then passed := passed + 1; else failed := failed + 1; report := report || ' FAIL:rate_limit_err=' || sqlerrm; end if;
  end;

  -- ------------------------------------------------ versioning
  perform pg_temp.act_as(ad);
  perform public.admin_transition_question(qid, 'draft', 'revise');
  res := public.admin_save_question(base || jsonb_build_object('id', qid, 'title', 'Test question v2'));
  ok := (res->>'version')::int = 2
        and jsonb_array_length(public.admin_question_history(qid)->'versions') = 2
        and public.admin_get_question(qid)->>'title' = 'Test question v2';
  if ok then passed := passed + 1; else failed := failed + 1; report := report || ' FAIL:versioning'; end if;
  res := public.admin_restore_version(qid, 1);
  if (res->>'version')::int = 3 and public.admin_get_question(qid)->>'title' = 'Test question'
  then passed := passed + 1; else failed := failed + 1; report := report || ' FAIL:restore'; end if;

  -- T: unpublished (draft) question disappears for students
  perform pg_temp.act_as(s1);
  begin perform public.get_question('zz-test-question'); failed := failed + 1; report := report || ' FAIL:unpublished_visible';
  exception when others then passed := passed + 1; end;

  -- T: reviewer cannot read the audit log; admin can
  perform pg_temp.act_as(rv);
  select count(*) into n from public.audit_logs;
  if n = 0 then passed := passed + 1; else failed := failed + 1; report := report || ' FAIL:audit_reviewer'; end if;
  perform pg_temp.act_as(ad);
  select count(*) into n from public.audit_logs where entity_id in (qid, pid);
  if n >= 8 then passed := passed + 1; else failed := failed + 1; report := report || ' FAIL:audit_admin=' || n; end if;

  -- T: anon may read topics but nothing else
  perform pg_temp.act_as(null, 'anon');
  if jsonb_array_length(public.list_topics()) = 9 then passed := passed + 1; else failed := failed + 1; report := report || ' FAIL:anon_topics'; end if;
  begin perform public.list_questions(null); failed := failed + 1; report := report || ' FAIL:anon_list';
  exception when others then passed := passed + 1; end;
  begin perform count(*) from public.profiles; failed := failed + 1; report := report || ' FAIL:anon_profiles';
  exception when others then passed := passed + 1; end;

  -- T: a question with attempts can never be hard-deleted
  execute 'reset role';
  begin delete from public.questions where id = qid; failed := failed + 1; report := report || ' FAIL:delete_with_attempts';
  exception when foreign_key_violation then passed := passed + 1; end;

  return format('passed=%s failed=%s%s', passed, failed, report);
end $$;

do $$ begin raise exception 'TEST REPORT: %', pg_temp.run(); end $$;
