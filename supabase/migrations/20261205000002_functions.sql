-- SAT DataLab — RPC layer.
-- Every function that touches question content is SECURITY DEFINER with a
-- pinned search_path and performs its own authorization checks.

-- ============================================================== utilities
create or replace function public.parse_numeric_response(p text) returns numeric
language plpgsql immutable as $$
declare s text := trim(coalesce(p, '')); neg boolean; parts text[];
begin
  if s !~ '^-?([0-9]+(\.[0-9]*)?|\.[0-9]+|[0-9]+/[0-9]+)$' then return null; end if;
  if position('/' in s) > 0 then
    neg := left(s, 1) = '-';
    parts := string_to_array(replace(s, '-', ''), '/');
    if parts[2]::numeric = 0 then return null; end if;
    return (case when neg then -1 else 1 end) * (parts[1]::numeric / parts[2]::numeric);
  end if;
  return s::numeric;
end $$;

create or replace function public._require_auth() returns uuid
language plpgsql stable as $$
begin
  if auth.uid() is null then raise exception 'Not authenticated' using errcode = '28000'; end if;
  return auth.uid();
end $$;

create or replace function public._require_staff() returns uuid
language plpgsql stable security definer set search_path = public as $$
declare uid uuid := public._require_auth();
begin
  if not public.is_staff() then raise exception 'Staff access required' using errcode = '42501'; end if;
  return uid;
end $$;

create or replace function public._audit(p_actor uuid, p_action text, p_entity text, p_entity_id uuid, p_details jsonb)
returns void language sql security definer set search_path = public as $$
  insert into public.audit_logs(actor_id, action, entity, entity_id, details)
  values (p_actor, p_action, p_entity, p_entity_id, coalesce(p_details, '{}'::jsonb))
$$;

-- ============================================================== document assembly
create or replace function public._question_doc(p_id uuid, p_full boolean) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare q record; doc jsonb; k record;
begin
  select qq.*, t.slug topic_slug, t.name topic_name, s.slug skill_slug, s.name skill_name
    into q from public.questions qq
    join public.topics t on t.id = qq.topic_id
    join public.skills s on s.id = qq.skill_id
   where qq.id = p_id;
  if not found then return null; end if;

  doc := jsonb_build_object(
    'id', q.id, 'slug', q.slug, 'title', q.title, 'satDomain', q.sat_domain,
    'topicSlug', q.topic_slug, 'topicName', q.topic_name,
    'skillSlug', q.skill_slug, 'skillName', q.skill_name,
    'difficulty', q.difficulty, 'questionType', q.question_type, 'accessTier', q.access_tier,
    'learningObjective', q.learning_objective, 'questionText', q.question_text,
    'answerFormat', q.answer_format, 'version', q.current_version,
    'passage', (select p.body from public.passages p where p.question_id = q.id),
    'options', coalesce((select jsonb_agg(jsonb_build_object('label', o.label, 'body', o.body) order by o.sort_order, o.label)
                         from public.answer_options o where o.question_id = q.id), '[]'::jsonb),
    'hints', coalesce((select jsonb_agg(h.body order by h.sort_order) from public.hints h where h.question_id = q.id), '[]'::jsonb),
    'tags', coalesce((select jsonb_agg(tg.name order by tg.name) from public.question_tags qt join public.tags tg on tg.id = qt.tag_id
                      where qt.question_id = q.id), '[]'::jsonb),
    'datasets', coalesce((select jsonb_agg(jsonb_build_object(
        'key', d.key, 'title', d.title, 'caption', d.caption,
        'columns', coalesce((select jsonb_agg(jsonb_build_object('key', c.key, 'label', c.label, 'type', c.column_type, 'unit', c.unit) order by c.sort_order)
                             from public.dataset_columns c where c.dataset_id = d.id), '[]'::jsonb),
        'rows', coalesce((select jsonb_agg(r."values" order by r.row_index) from public.dataset_rows r where r.dataset_id = d.id), '[]'::jsonb)
      ) order by d.sort_order) from public.datasets d where d.question_id = q.id), '[]'::jsonb),
    'visualizations', coalesce((select jsonb_agg(jsonb_build_object(
        'kind', v.kind, 'datasetKey', d.key, 'title', v.title, 'config', v.config, 'interactions', v.interactions
      ) order by v.sort_order) from public.visualizations v join public.datasets d on d.id = v.dataset_id
      where v.question_id = q.id), '[]'::jsonb)
  );

  if p_full then
    select * into k from public.answer_keys where question_id = q.id;
    doc := doc || jsonb_build_object(
      'status', q.status,
      'referenceImagePath', q.reference_image_path,
      'answerKey', case when k.correct_label is not null
        then jsonb_build_object('format', 'multiple_choice', 'correctLabel', k.correct_label)
        else jsonb_build_object('format', 'numeric', 'value', k.numeric_value, 'tolerance', k.numeric_tolerance,
                                'acceptedForms', to_jsonb(coalesce(k.accepted_forms, '{}'))) end,
      'explanations', public._explanations_json(q.id));
  end if;
  return doc;
end $$;

create or replace function public._explanations_json(p_id uuid) returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'solution', coalesce((select body from public.explanations where question_id = p_id and kind = 'solution'), ''),
    'passageEvidence', (select body from public.explanations where question_id = p_id and kind = 'passage_evidence'),
    'dataEvidence', (select body from public.explanations where question_id = p_id and kind = 'data_evidence'),
    'options', coalesce((select jsonb_object_agg(option_label, body) from public.explanations
                         where question_id = p_id and kind = 'option'), '{}'::jsonb))
$$;

-- ============================================================== save (staff + seed)
create or replace function public._save_question_doc(p_doc jsonb, p_actor uuid) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  v_id uuid := nullif(p_doc->>'id', '')::uuid;
  v_topic uuid; v_skill uuid; v_status public.question_status; v_version int;
  v_format public.answer_format := (p_doc->>'answerFormat')::public.answer_format;
  v_key jsonb := p_doc->'answerKey';
  ds jsonb; col jsonb; rw jsonb; viz jsonb; opt jsonb; v_ds uuid; i int; j int; k text; v jsonb;
  v_cols jsonb; v_tag uuid; t text; v_labels text[];
begin
  -- ---- validation (client validates too; server is authoritative)
  select id into v_topic from public.topics where slug = p_doc->>'topicSlug';
  if v_topic is null then raise exception 'Unknown topic %', p_doc->>'topicSlug'; end if;
  select id into v_skill from public.skills where slug = p_doc->>'skillSlug' and topic_id = v_topic;
  if v_skill is null then raise exception 'Skill % does not belong to topic %', p_doc->>'skillSlug', p_doc->>'topicSlug'; end if;
  if coalesce(trim(p_doc->>'questionText'), '') = '' then raise exception 'Question text is required'; end if;
  if char_length(p_doc->>'questionText') > 1500 or char_length(coalesce(p_doc->>'passage', '')) > 4000 then
    raise exception 'Question or passage text is too long'; end if;
  if v_key->>'format' is distinct from v_format::text then raise exception 'Answer key format must match answer format'; end if;
  if coalesce(trim(p_doc#>>'{explanations,solution}'), '') = '' then raise exception 'A step-by-step solution is required'; end if;

  select coalesce(array_agg(o->>'label' order by ord), '{}') into v_labels
    from jsonb_array_elements(coalesce(p_doc->'options', '[]')) with ordinality as x(o, ord);
  if v_format = 'multiple_choice' then
    if array_length(v_labels, 1) is null or array_length(v_labels, 1) < 2 then raise exception 'Multiple-choice questions need at least 2 options'; end if;
    for i in 1..array_length(v_labels, 1) loop
      if v_labels[i] <> chr(64 + i) then raise exception 'Options must be labelled A, B, C… in order'; end if;
    end loop;
    if not (v_key->>'correctLabel' = any(v_labels)) then raise exception 'Correct answer must be one of the options'; end if;
  else
    if array_length(v_labels, 1) is not null then raise exception 'Numeric questions cannot have options'; end if;
    if jsonb_typeof(v_key->'value') <> 'number' then raise exception 'Numeric answer value is required'; end if;
  end if;

  for ds in select * from jsonb_array_elements(coalesce(p_doc->'datasets', '[]')) loop
    v_cols := ds->'columns';
    if jsonb_array_length(coalesce(ds->'rows', '[]')) > 200 then raise exception 'Datasets are limited to 200 rows'; end if;
    for rw in select * from jsonb_array_elements(coalesce(ds->'rows', '[]')) loop
      for k, v in select * from jsonb_each(rw) loop
        if not exists (select 1 from jsonb_array_elements(v_cols) c where c->>'key' = k) then
          raise exception 'Dataset % has a value for unknown column %', ds->>'key', k; end if;
        if jsonb_typeof(v) not in ('null')
           and exists (select 1 from jsonb_array_elements(v_cols) c where c->>'key' = k and c->>'type' in ('number','percent'))
           and jsonb_typeof(v) <> 'number' then
          raise exception 'Column % in dataset % must contain numbers', k, ds->>'key'; end if;
      end loop;
    end loop;
  end loop;
  for viz in select * from jsonb_array_elements(coalesce(p_doc->'visualizations', '[]')) loop
    if not exists (select 1 from jsonb_array_elements(coalesce(p_doc->'datasets', '[]')) d where d->>'key' = viz->>'datasetKey') then
      raise exception 'Visualization references unknown dataset %', viz->>'datasetKey'; end if;
  end loop;

  -- ---- upsert question row
  if v_id is null then
    insert into public.questions(slug, title, sat_domain, topic_id, skill_id, difficulty, question_type, answer_format,
                                 access_tier, learning_objective, question_text, reference_image_path, current_version, created_by, updated_by)
    values (p_doc->>'slug', p_doc->>'title', coalesce(p_doc->>'satDomain', 'Problem-Solving and Data Analysis'), v_topic, v_skill,
            (p_doc->>'difficulty')::smallint, (p_doc->>'questionType')::public.question_type, v_format,
            coalesce(p_doc->>'accessTier', 'free')::public.access_tier, coalesce(p_doc->>'learningObjective', ''),
            p_doc->>'questionText', nullif(p_doc->>'referenceImagePath', ''), 1, p_actor, p_actor)
    returning id, current_version into v_id, v_version;
  else
    select status into v_status from public.questions where id = v_id for update;
    if not found then raise exception 'Question not found'; end if;
    if v_status not in ('draft', 'pending_review') then
      raise exception 'Move this question back to Draft before editing (current status: %)', v_status; end if;
    update public.questions set
      slug = p_doc->>'slug', title = p_doc->>'title', sat_domain = coalesce(p_doc->>'satDomain', sat_domain),
      topic_id = v_topic, skill_id = v_skill, difficulty = (p_doc->>'difficulty')::smallint,
      question_type = (p_doc->>'questionType')::public.question_type, answer_format = v_format,
      access_tier = coalesce(p_doc->>'accessTier', 'free')::public.access_tier,
      learning_objective = coalesce(p_doc->>'learningObjective', ''), question_text = p_doc->>'questionText',
      reference_image_path = nullif(p_doc->>'referenceImagePath', ''),
      status = 'draft', current_version = current_version + 1, updated_by = p_actor
    where id = v_id returning current_version into v_version;
    delete from public.passages where question_id = v_id;
    delete from public.visualizations where question_id = v_id;
    delete from public.datasets where question_id = v_id;
    delete from public.answer_options where question_id = v_id;
    delete from public.answer_keys where question_id = v_id;
    delete from public.explanations where question_id = v_id;
    delete from public.hints where question_id = v_id;
    delete from public.question_tags where question_id = v_id;
  end if;

  -- ---- children
  if coalesce(trim(p_doc->>'passage'), '') <> '' then
    insert into public.passages(question_id, body) values (v_id, p_doc->>'passage');
  end if;

  i := 0;
  for ds in select * from jsonb_array_elements(coalesce(p_doc->'datasets', '[]')) loop
    insert into public.datasets(question_id, key, title, caption, sort_order)
    values (v_id, ds->>'key', ds->>'title', nullif(ds->>'caption', ''), i) returning id into v_ds;
    j := 0;
    for col in select * from jsonb_array_elements(ds->'columns') loop
      insert into public.dataset_columns(dataset_id, key, label, column_type, unit, sort_order)
      values (v_ds, col->>'key', col->>'label', (col->>'type')::public.column_type, nullif(col->>'unit', ''), j);
      j := j + 1;
    end loop;
    j := 0;
    for rw in select * from jsonb_array_elements(coalesce(ds->'rows', '[]')) loop
      insert into public.dataset_rows(dataset_id, row_index, "values") values (v_ds, j, rw);
      j := j + 1;
    end loop;
    i := i + 1;
  end loop;

  i := 0;
  for viz in select * from jsonb_array_elements(coalesce(p_doc->'visualizations', '[]')) loop
    insert into public.visualizations(question_id, dataset_id, kind, title, config, interactions, sort_order)
    select v_id, d.id, (viz->>'kind')::public.viz_kind, nullif(viz->>'title', ''),
           coalesce(viz->'config', '{}'), coalesce(viz->'interactions', '{}'), i
      from public.datasets d where d.question_id = v_id and d.key = viz->>'datasetKey';
    i := i + 1;
  end loop;

  i := 0;
  for opt in select * from jsonb_array_elements(coalesce(p_doc->'options', '[]')) loop
    insert into public.answer_options(question_id, label, body, sort_order) values (v_id, opt->>'label', opt->>'body', i);
    i := i + 1;
  end loop;

  if v_format = 'multiple_choice' then
    insert into public.answer_keys(question_id, correct_label) values (v_id, v_key->>'correctLabel');
  else
    insert into public.answer_keys(question_id, numeric_value, numeric_tolerance, accepted_forms)
    values (v_id, (v_key->>'value')::numeric, coalesce((v_key->>'tolerance')::numeric, 0),
            coalesce((select array_agg(x) from jsonb_array_elements_text(coalesce(v_key->'acceptedForms', '[]')) x), '{}'));
  end if;

  insert into public.explanations(question_id, kind, body) values (v_id, 'solution', p_doc#>>'{explanations,solution}');
  if coalesce(trim(p_doc#>>'{explanations,passageEvidence}'), '') <> '' then
    insert into public.explanations(question_id, kind, body) values (v_id, 'passage_evidence', p_doc#>>'{explanations,passageEvidence}');
  end if;
  if coalesce(trim(p_doc#>>'{explanations,dataEvidence}'), '') <> '' then
    insert into public.explanations(question_id, kind, body) values (v_id, 'data_evidence', p_doc#>>'{explanations,dataEvidence}');
  end if;
  for k, v in select * from jsonb_each(coalesce(p_doc#>'{explanations,options}', '{}')) loop
    if coalesce(trim(v #>> '{}'), '') <> '' and k = any(v_labels) then
      insert into public.explanations(question_id, kind, option_label, body) values (v_id, 'option', k, v #>> '{}');
    end if;
  end loop;

  i := 0;
  for t in select * from jsonb_array_elements_text(coalesce(p_doc->'hints', '[]')) loop
    if trim(t) <> '' then insert into public.hints(question_id, body, sort_order) values (v_id, t, i); i := i + 1; end if;
  end loop;

  for t in select distinct lower(trim(x)) from jsonb_array_elements_text(coalesce(p_doc->'tags', '[]')) x where trim(x) <> '' loop
    insert into public.tags(name) values (left(t, 40)) on conflict (name) do nothing;
    select id into v_tag from public.tags where name = left(t, 40);
    insert into public.question_tags(question_id, tag_id) values (v_id, v_tag) on conflict do nothing;
  end loop;

  insert into public.question_versions(question_id, version, snapshot, created_by)
  values (v_id, v_version, public._question_doc(v_id, true), p_actor);
  perform public._audit(p_actor, case when v_version = 1 then 'question.create' else 'question.update' end,
                        'question', v_id, jsonb_build_object('version', v_version, 'slug', p_doc->>'slug'));
  return jsonb_build_object('id', v_id, 'version', v_version);
end $$;

-- ============================================================== student RPCs
create or replace function public.list_topics() returns jsonb
language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_agg(jsonb_build_object(
    'slug', t.slug, 'name', t.name, 'description', t.description, 'sortOrder', t.sort_order,
    'skills', coalesce((select jsonb_agg(jsonb_build_object('slug', s.slug, 'name', s.name) order by s.name)
                        from public.skills s where s.topic_id = t.id), '[]'::jsonb)
  ) order by t.sort_order), '[]'::jsonb) from public.topics t
$$;

create or replace function public.list_questions(p_topic text default null) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare uid uuid := public._require_auth(); prem boolean := public.has_premium();
begin
  return coalesce((
    select jsonb_agg(jsonb_build_object(
      'id', q.id, 'slug', q.slug, 'title', q.title, 'topicSlug', t.slug, 'topicName', t.name, 'skillName', s.name,
      'difficulty', q.difficulty, 'questionType', q.question_type, 'accessTier', q.access_tier,
      'locked', (q.access_tier = 'premium' and not prem),
      'attempted', sp.user_id is not null, 'lastCorrect', sp.last_is_correct,
      'bookmarked', exists (select 1 from public.bookmarks b where b.user_id = uid and b.question_id = q.id)
    ) order by t.sort_order, q.difficulty, q.title)
    from public.questions q
    join public.topics t on t.id = q.topic_id
    join public.skills s on s.id = q.skill_id
    left join public.student_progress sp on sp.question_id = q.id and sp.user_id = uid
    where q.status = 'published' and (p_topic is null or t.slug = p_topic)), '[]'::jsonb);
end $$;

create or replace function public.get_question(p_slug text) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare uid uuid := public._require_auth(); q record; doc jsonb; last record;
begin
  select id, access_tier into q from public.questions where slug = p_slug and status = 'published';
  if not found then raise exception 'Question not found' using errcode = 'P0002'; end if;
  if q.access_tier = 'premium' and not public.has_premium() then
    raise exception 'This question is premium content' using errcode = '42501'; end if;
  doc := public._question_doc(q.id, false);  -- no answer key, no explanations
  select is_correct, created_at into last from public.student_attempts
   where user_id = uid and question_id = q.id order by created_at desc limit 1;
  return doc || jsonb_build_object(
    'bookmarked', exists (select 1 from public.bookmarks where user_id = uid and question_id = q.id),
    'lastAttempt', case when last.created_at is null then null
                        else jsonb_build_object('isCorrect', last.is_correct, 'createdAt', last.created_at) end);
end $$;

create or replace function public.submit_answer(
  p_question_id uuid, p_selected_label text default null, p_numeric_response text default null,
  p_time_spent_ms int default 0, p_interactions jsonb default '{}'::jsonb)
returns jsonb language plpgsql volatile security definer set search_path = public as $$
declare
  uid uuid := public._require_auth(); q record; k record; ok boolean; v numeric; recent int;
  t int := least(greatest(coalesce(p_time_spent_ms, 0), 0), 86400000);
  inter jsonb := case when jsonb_typeof(p_interactions) = 'object' and pg_column_size(p_interactions) < 4000
                      then p_interactions else '{}'::jsonb end;
  v_attempt uuid;
begin
  -- rate limit: 20 submissions per minute per user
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

  insert into public.student_attempts(user_id, question_id, question_version, selected_label, numeric_response, is_correct, time_spent_ms, interactions)
  values (uid, q.id, q.current_version, p_selected_label, p_numeric_response, ok, t, inter) returning id into v_attempt;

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

-- Review a question the student has already attempted (explanations unlocked only after an attempt).
create or replace function public.get_review(p_question_id uuid) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare uid uuid := public._require_auth(); k record; last record; skill text;
begin
  select * into last from public.student_attempts where user_id = uid and question_id = p_question_id
   order by created_at desc limit 1;
  if not found then return null; end if;
  select * into k from public.answer_keys where question_id = p_question_id;
  select s.name into skill from public.questions q join public.skills s on s.id = q.skill_id where q.id = p_question_id;
  return jsonb_build_object(
    'result', jsonb_build_object('attemptId', last.id, 'isCorrect', last.is_correct, 'correctLabel', k.correct_label,
                                 'correctValue', k.numeric_value, 'explanations', public._explanations_json(p_question_id),
                                 'skillName', skill),
    'attempts', (select jsonb_agg(jsonb_build_object('isCorrect', a.is_correct, 'createdAt', a.created_at,
                                                     'response', coalesce(a.selected_label, a.numeric_response)) order by a.created_at desc)
                 from (select * from public.student_attempts where user_id = uid and question_id = p_question_id
                       order by created_at desc limit 20) a));
end $$;

create or replace function public.toggle_bookmark(p_question_id uuid) returns boolean
language plpgsql volatile security definer set search_path = public as $$
declare uid uuid := public._require_auth();
begin
  if not exists (select 1 from public.questions where id = p_question_id and status = 'published') then
    raise exception 'Question not found'; end if;
  delete from public.bookmarks where user_id = uid and question_id = p_question_id;
  if found then return false; end if;
  insert into public.bookmarks(user_id, question_id) values (uid, p_question_id);
  return true;
end $$;

create or replace function public.get_my_roles() returns jsonb
language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_agg(role order by role), '[]'::jsonb) from public.user_roles where user_id = auth.uid()
$$;

create or replace function public.update_my_profile(p_display_name text) returns void
language plpgsql volatile security definer set search_path = public as $$
declare uid uuid := public._require_auth(); n text := left(trim(coalesce(p_display_name, '')), 60);
begin
  if n = '' then raise exception 'Display name is required'; end if;
  insert into public.profiles(id, display_name) values (uid, n)
  on conflict (id) do update set display_name = excluded.display_name;
end $$;

create or replace function public.get_dashboard() returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare uid uuid := public._require_auth(); rec jsonb; weakest record;
begin
  -- recommendation: unattempted free/entitled question in the weakest topic (by accuracy, then fewest attempted)
  select t.slug, t.name into weakest
    from public.topics t
    join public.questions q on q.topic_id = t.id and q.status = 'published'
    left join public.student_progress sp on sp.question_id = q.id and sp.user_id = uid
   group by t.id
  having count(*) filter (where sp.user_id is null) > 0
   order by coalesce(avg(case when sp.last_is_correct then 1.0 when sp.user_id is not null then 0.0 end), 0.5), count(sp.user_id), t.sort_order
   limit 1;
  if weakest.slug is not null then
    select jsonb_build_object('slug', q.slug, 'title', q.title,
             'reason', case when exists (select 1 from public.student_progress sp join public.questions q2 on q2.id = sp.question_id
                                         join public.topics t2 on t2.id = q2.topic_id where sp.user_id = uid and t2.slug = weakest.slug)
                            then 'Build accuracy in ' || weakest.name else 'Start exploring ' || weakest.name end)
      into rec
      from public.questions q join public.topics t on t.id = q.topic_id
     where t.slug = weakest.slug and q.status = 'published'
       and (q.access_tier = 'free' or public.has_premium())
       and not exists (select 1 from public.student_progress sp where sp.user_id = uid and sp.question_id = q.id)
     order by q.difficulty, q.title limit 1;
  end if;
  if rec is null then
    select jsonb_build_object('slug', q.slug, 'title', q.title, 'reason', 'Review a question you missed')
      into rec from public.student_progress sp join public.questions q on q.id = sp.question_id
     where sp.user_id = uid and sp.last_is_correct = false and q.status = 'published'
     order by sp.last_attempt_at limit 1;
  end if;

  return jsonb_build_object(
    'displayName', (select display_name from public.profiles where id = uid),
    'totalPublished', (select count(*) from public.questions where status = 'published'),
    'attemptedQuestions', (select count(*) from public.student_progress sp join public.questions q on q.id = sp.question_id
                           where sp.user_id = uid and q.status = 'published'),
    'completed', (select count(*) from public.student_progress sp join public.questions q on q.id = sp.question_id
                  where sp.user_id = uid and sp.completed and q.status = 'published'),
    'attempts', (select count(*) from public.student_attempts where user_id = uid),
    'correctAttempts', (select count(*) from public.student_attempts where user_id = uid and is_correct),
    'accuracy', (select round(100.0 * count(*) filter (where last_is_correct) / nullif(count(*), 0))
                 from public.student_progress where user_id = uid),
    'totalTimeMs', (select coalesce(sum(total_time_ms), 0) from public.student_progress where user_id = uid),
    'topics', coalesce((select jsonb_agg(jsonb_build_object(
        'slug', t.slug, 'name', t.name, 'total', x.total, 'attempted', x.attempted, 'correct', x.correct,
        'accuracy', case when x.attempted > 0 then round(100.0 * x.correct / x.attempted) end) order by t.sort_order)
      from public.topics t
      cross join lateral (
        select count(q.id) total, count(sp.user_id) attempted, count(*) filter (where sp.last_is_correct) correct
          from public.questions q
          left join public.student_progress sp on sp.question_id = q.id and sp.user_id = uid
         where q.topic_id = t.id and q.status = 'published') x), '[]'::jsonb),
    'recent', coalesce((select jsonb_agg(r order by r->>'createdAt' desc) from (
        select jsonb_build_object('questionId', q.id, 'slug', q.slug, 'title', q.title, 'isCorrect', a.is_correct, 'createdAt', a.created_at) r
          from public.student_attempts a join public.questions q on q.id = a.question_id
         where a.user_id = uid and q.status = 'published' order by a.created_at desc limit 6) z), '[]'::jsonb),
    'bookmarks', coalesce((select jsonb_agg(jsonb_build_object('questionId', q.id, 'slug', q.slug, 'title', q.title) order by b.created_at desc)
        from public.bookmarks b join public.questions q on q.id = b.question_id
       where b.user_id = uid and q.status = 'published'), '[]'::jsonb),
    'recommended', rec);
end $$;

-- ============================================================== staff RPCs
create or replace function public.admin_dashboard() returns jsonb
language plpgsql stable security definer set search_path = public as $$
begin
  perform public._require_staff();
  return jsonb_build_object(
    'total', (select count(*) from public.questions),
    'byStatus', (select jsonb_object_agg(s, (select count(*) from public.questions where status = s))
                 from unnest(enum_range(null::public.question_status)) s),
    'byTopic', coalesce((select jsonb_agg(jsonb_build_object('name', t.name, 'count',
                 (select count(*) from public.questions q where q.topic_id = t.id and q.status <> 'archived')) order by t.sort_order)
                 from public.topics t), '[]'::jsonb),
    'recent', coalesce((select jsonb_agg(x order by x->>'at' desc) from (
        select jsonb_build_object('id', l.entity_id, 'title', coalesce(q.title, l.details->>'slug', l.entity), 'action', l.action,
                                  'at', l.created_at, 'actor', p.display_name) x
          from public.audit_logs l
          left join public.questions q on q.id = l.entity_id
          left join public.profiles p on p.id = l.actor_id
         where l.entity = 'question' order by l.created_at desc limit 12) z), '[]'::jsonb));
end $$;

create or replace function public.admin_list_questions(p_status text default null, p_search text default null) returns jsonb
language plpgsql stable security definer set search_path = public as $$
begin
  perform public._require_staff();
  return coalesce((select jsonb_agg(jsonb_build_object(
      'id', q.id, 'slug', q.slug, 'title', q.title, 'status', q.status, 'topicName', t.name,
      'difficulty', q.difficulty, 'accessTier', q.access_tier, 'version', q.current_version, 'updatedAt', q.updated_at,
      'attemptCount', (select count(*) from public.student_attempts a where a.question_id = q.id)) order by q.updated_at desc)
    from public.questions q join public.topics t on t.id = q.topic_id
    where (p_status is null or q.status::text = p_status)
      and (p_search is null or q.title ilike '%' || p_search || '%' or q.slug ilike '%' || p_search || '%')), '[]'::jsonb);
end $$;

create or replace function public.admin_get_question(p_id uuid) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare doc jsonb;
begin
  perform public._require_staff();
  doc := public._question_doc(p_id, true);
  if doc is null then raise exception 'Question not found'; end if;
  return doc;
end $$;

create or replace function public.admin_save_question(p_doc jsonb) returns jsonb
language plpgsql volatile security definer set search_path = public as $$
declare uid uuid := public._require_staff(); recent int;
begin
  select count(*) into recent from public.audit_logs
   where actor_id = uid and action in ('question.create', 'question.update') and created_at > now() - interval '1 minute';
  if recent >= 30 then raise exception 'Rate limit exceeded' using errcode = '54000'; end if;
  if pg_column_size(p_doc) > 200000 then raise exception 'Question document is too large'; end if;
  return public._save_question_doc(p_doc, uid);
end $$;

create or replace function public.admin_transition_question(p_id uuid, p_to text, p_comment text default null) returns jsonb
language plpgsql volatile security definer set search_path = public as $$
declare
  uid uuid := public._require_staff(); v_from public.question_status; v_to public.question_status := p_to::public.question_status;
  is_admin boolean := public.has_role('admin'); allowed boolean; v_version int;
begin
  select status, current_version into v_from, v_version from public.questions where id = p_id for update;
  if not found then raise exception 'Question not found'; end if;
  -- keep in sync with STATUS_TRANSITIONS in packages/shared
  allowed := case
    when v_from = 'draft' and v_to = 'pending_review' then true
    when v_from = 'draft' and v_to = 'archived' then is_admin
    when v_from = 'pending_review' and v_to in ('approved', 'draft') then true
    when v_from = 'approved' and v_to = 'published' then is_admin
    when v_from = 'approved' and v_to = 'draft' then true
    when v_from = 'published' and v_to in ('archived', 'draft') then is_admin
    when v_from = 'archived' and v_to = 'draft' then is_admin
    else false end;
  if not allowed then raise exception 'Transition % → % is not allowed for your role', v_from, v_to using errcode = '42501'; end if;

  update public.questions set status = v_to, updated_by = uid,
    published_at = case when v_to = 'published' then now() else published_at end,
    archived_at = case when v_to = 'archived' then now() when v_from = 'archived' then null else archived_at end
  where id = p_id;
  if v_to = 'published' then
    insert into public.publications(question_id, version, published_by) values (p_id, v_version, uid);
  elsif v_from = 'published' then
    update public.publications set unpublished_at = now() where question_id = p_id and unpublished_at is null;
  end if;
  insert into public.content_reviews(question_id, reviewer_id, from_status, to_status, comment)
  values (p_id, uid, v_from, v_to, nullif(left(trim(coalesce(p_comment, '')), 1000), ''));
  perform public._audit(uid, 'question.' || v_to::text, 'question', p_id,
                        jsonb_build_object('from', v_from, 'to', v_to, 'version', v_version));
  return jsonb_build_object('status', v_to);
end $$;

create or replace function public.admin_question_history(p_id uuid) returns jsonb
language plpgsql stable security definer set search_path = public as $$
begin
  perform public._require_staff();
  return jsonb_build_object(
    'versions', coalesce((select jsonb_agg(jsonb_build_object('version', v.version, 'createdAt', v.created_at, 'createdBy', p.display_name)
                 order by v.version desc) from public.question_versions v left join public.profiles p on p.id = v.created_by
                 where v.question_id = p_id), '[]'::jsonb),
    'reviews', coalesce((select jsonb_agg(jsonb_build_object('fromStatus', r.from_status, 'toStatus', r.to_status, 'comment', r.comment,
                 'createdAt', r.created_at, 'reviewer', p.display_name) order by r.created_at desc)
                 from public.content_reviews r left join public.profiles p on p.id = r.reviewer_id
                 where r.question_id = p_id), '[]'::jsonb));
end $$;

create or replace function public.admin_restore_version(p_id uuid, p_version int) returns jsonb
language plpgsql volatile security definer set search_path = public as $$
declare uid uuid := public._require_staff(); snap jsonb;
begin
  select snapshot into snap from public.question_versions where question_id = p_id and version = p_version;
  if snap is null then raise exception 'Version not found'; end if;
  return public._save_question_doc(snap || jsonb_build_object('id', p_id), uid);
end $$;

create or replace function public.admin_set_role(p_email text, p_role text, p_grant boolean) returns void
language plpgsql volatile security definer set search_path = public as $$
declare uid uuid := public._require_auth(); target uuid;
begin
  if not public.has_role('admin') then raise exception 'Admin access required' using errcode = '42501'; end if;
  if p_role not in ('reviewer', 'admin') then raise exception 'Only reviewer/admin roles can be managed here'; end if;
  select id into target from auth.users where lower(email) = lower(trim(p_email));
  if target is null then raise exception 'No account with that email'; end if;
  if target = uid and p_role = 'admin' and not p_grant then raise exception 'You cannot remove your own admin role'; end if;
  if p_grant then
    insert into public.user_roles(user_id, role, granted_by) values (target, p_role, uid) on conflict do nothing;
  else
    delete from public.user_roles where user_id = target and role = p_role;
  end if;
  perform public._audit(uid, case when p_grant then 'role.grant' else 'role.revoke' end, 'user', target, jsonb_build_object('role', p_role));
end $$;

create or replace function public.admin_log(p_action text, p_entity_id uuid, p_details jsonb) returns void
language plpgsql volatile security definer set search_path = public as $$
declare uid uuid := public._require_staff();
begin
  if p_action !~ '^[a-z_.]{3,40}$' then raise exception 'Invalid action'; end if;
  perform public._audit(uid, p_action, 'question', p_entity_id,
                        case when pg_column_size(p_details) < 4000 then p_details else '{}'::jsonb end);
end $$;

-- ============================================================== privileges
revoke execute on all functions in schema public from public, anon;
revoke execute on function public._question_doc(uuid, boolean), public._explanations_json(uuid),
  public._save_question_doc(jsonb, uuid), public._audit(uuid, text, text, uuid, jsonb),
  public.handle_new_user(), public.set_updated_at() from authenticated;
grant execute on function public.list_topics() to anon, authenticated;
