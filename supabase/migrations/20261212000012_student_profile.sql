-- Phase 4: expanded student profile. ADDITIVE: new tables only (RLS on, own rows only).
-- Writes go through save_profile_section(), which accepts only known keys. Every optional
-- field may stay empty, no parent account is required, and notifications default to off.
-- Data minimisation: age is stored as a range only; school name and guardian email are optional.

create table public.student_profiles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  avatar_key text not null default 'default' check (length(avatar_key) <= 40),
  age_range text check (age_range in ('under_13','13_15','16_17','18_plus','prefer_not')),
  country text check (length(country) <= 80),
  state_region text check (length(state_region) <= 80),
  time_zone text check (length(time_zone) <= 64),
  language text not null default 'en' check (length(language) <= 16),
  updated_at timestamptz not null default now()
);

create table public.student_academics (
  user_id uuid primary key references auth.users(id) on delete cascade,
  grade_level text check (grade_level in ('6','7','8','9','10','11','12','college','not_in_school','prefer_not')),
  school_year text check (length(school_year) <= 20),
  graduation_year int check (graduation_year between 2020 and 2045),
  school_name text check (length(school_name) <= 120),
  math_course text check (length(math_course) <= 80),
  english_course text check (length(english_course) <= 80),
  academic_level text check (academic_level in ('standard','honors','ap','ib','other','prefer_not')),
  prior_sat_experience text not null default 'prefer_not' check (prior_sat_experience in ('none','once','twice_or_more','prefer_not')),
  updated_at timestamptz not null default now()
);

create table public.student_goals (
  user_id uuid primary key references auth.users(id) on delete cascade,
  goals text[] not null default '{}' check (goals <@ array['improve_data_reading','prepare_for_sat','build_confidence','learn_for_school','other']::text[]),
  target_test_date date,
  target_score int check (target_score between 400 and 1600),
  updated_at timestamptz not null default now()
);

create table public.student_learning_preferences (
  user_id uuid primary key references auth.users(id) on delete cascade,
  preferences text[] not null default '{}' check (preferences <@ array['visual_examples','step_by_step','short_practice','timed_practice','explanations_first','practice_first']::text[]),
  updated_at timestamptz not null default now()
);

create table public.student_study_schedules (
  user_id uuid primary key references auth.users(id) on delete cascade,
  weekly_minutes int not null default 0 check (weekly_minutes between 0 and 1200),
  study_days text[] not null default '{}' check (study_days <@ array['mon','tue','wed','thu','fri','sat','sun']::text[]),
  preferred_time text not null default 'flexible' check (preferred_time in ('morning','afternoon','evening','flexible')),
  updated_at timestamptz not null default now()
);

create table public.notification_preferences (
  user_id uuid primary key references auth.users(id) on delete cascade,
  practice_reminders boolean not null default false,
  weekly_summary boolean not null default false,
  new_content boolean not null default false,
  channel_email boolean not null default false,
  channel_push boolean not null default false,
  updated_at timestamptz not null default now()
);

create table public.accessibility_preferences (
  user_id uuid primary key references auth.users(id) on delete cascade,
  font_size text not null default 'default' check (font_size in ('default','large','xlarge')),
  high_contrast boolean not null default false,
  reduce_motion boolean not null default false,
  sound_effects boolean not null default false,
  haptics boolean not null default false,
  chart_descriptions boolean not null default false,
  preferred_visualization text not null default 'auto' check (preferred_visualization in ('auto','table','bar','line')),
  updated_at timestamptz not null default now()
);

create table public.privacy_preferences (
  user_id uuid primary key references auth.users(id) on delete cascade,
  -- optional; a guardian is never required and nothing is shared with one unless the student turns it on
  guardian_email text check (guardian_email is null or (position('@' in guardian_email) > 1 and length(guardian_email) <= 254)),
  guardian_involvement text not null default 'none' check (guardian_involvement in ('none','weekly_summary')),
  guardian_consent_confirmed boolean not null default false,
  analytics_opt_in boolean not null default false,
  marketing_opt_in boolean not null default false,
  updated_at timestamptz not null default now()
);

create table public.account_deletion_requests (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  requested_at timestamptz not null default now(),
  status text not null default 'requested' check (status in ('requested','processing','completed','cancelled'))
);
create unique index account_deletion_one_open on public.account_deletion_requests(user_id) where status in ('requested','processing');

do $$
declare t text;
begin
  foreach t in array array['student_profiles','student_academics','student_goals','student_learning_preferences',
                           'student_study_schedules','notification_preferences','accessibility_preferences',
                           'privacy_preferences','account_deletion_requests'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('create policy %I on public.%I for select to authenticated using (user_id = auth.uid())', t || '_own', t);
    execute format('revoke all on public.%I from anon', t);
    execute format('revoke insert, update, delete on public.%I from authenticated', t);
    execute format('grant select on public.%I to authenticated', t);
  end loop;
end $$;

create or replace function public.get_profile_sections() returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare uid uuid := public._require_auth(); r jsonb;
begin
  select jsonb_build_object(
    'personal', (select jsonb_build_object('avatarKey', avatar_key, 'ageRange', age_range, 'country', country,
                   'stateRegion', state_region, 'timeZone', time_zone, 'language', language)
                 from public.student_profiles where user_id = uid),
    'academic', (select jsonb_build_object('gradeLevel', grade_level, 'schoolYear', school_year, 'graduationYear', graduation_year,
                   'schoolName', school_name, 'mathCourse', math_course, 'englishCourse', english_course,
                   'academicLevel', academic_level, 'priorSatExperience', prior_sat_experience)
                 from public.student_academics where user_id = uid),
    'goals', (select jsonb_build_object('goals', to_jsonb(goals), 'targetTestDate', target_test_date, 'targetScore', target_score)
                 from public.student_goals where user_id = uid),
    'learning', (select jsonb_build_object('preferences', to_jsonb(preferences)) from public.student_learning_preferences where user_id = uid),
    'schedule', (select jsonb_build_object('weeklyMinutes', weekly_minutes, 'studyDays', to_jsonb(study_days), 'preferredTime', preferred_time)
                 from public.student_study_schedules where user_id = uid),
    'accessibility', (select jsonb_build_object('fontSize', font_size, 'highContrast', high_contrast, 'reduceMotion', reduce_motion,
                   'soundEffects', sound_effects, 'haptics', haptics, 'chartDescriptions', chart_descriptions,
                   'preferredVisualization', preferred_visualization)
                 from public.accessibility_preferences where user_id = uid),
    'notifications', (select jsonb_build_object('practiceReminders', practice_reminders, 'weeklySummary', weekly_summary,
                   'newContent', new_content, 'channelEmail', channel_email, 'channelPush', channel_push)
                 from public.notification_preferences where user_id = uid),
    'privacy', (select jsonb_build_object('guardianEmail', guardian_email, 'guardianInvolvement', guardian_involvement,
                   'guardianConsentConfirmed', guardian_consent_confirmed, 'analyticsOptIn', analytics_opt_in,
                   'marketingOptIn', marketing_opt_in)
                 from public.privacy_preferences where user_id = uid),
    'deletionRequested', exists (select 1 from public.account_deletion_requests where user_id = uid and status in ('requested','processing'))
  ) into r;
  return r;
end $$;

-- One section at a time. Unknown sections are rejected; check constraints guard the values.
create or replace function public.save_profile_section(p_section text, p_data jsonb) returns jsonb
language plpgsql volatile security definer set search_path = public as $$
declare uid uuid := public._require_auth(); p jsonb := coalesce(p_data, '{}'::jsonb);
begin
  case p_section
  when 'personal' then
    insert into public.student_profiles (user_id, avatar_key, age_range, country, state_region, time_zone, language)
    values (uid, coalesce(nullif(p->>'avatarKey',''), 'default'), nullif(p->>'ageRange',''), nullif(p->>'country',''),
            nullif(p->>'stateRegion',''), nullif(p->>'timeZone',''), coalesce(nullif(p->>'language',''), 'en'))
    on conflict (user_id) do update set avatar_key = excluded.avatar_key, age_range = excluded.age_range, country = excluded.country,
      state_region = excluded.state_region, time_zone = excluded.time_zone, language = excluded.language, updated_at = now();
  when 'academic' then
    insert into public.student_academics (user_id, grade_level, school_year, graduation_year, school_name, math_course, english_course, academic_level, prior_sat_experience)
    values (uid, nullif(p->>'gradeLevel',''), nullif(p->>'schoolYear',''), nullif(p->>'graduationYear','')::int, nullif(p->>'schoolName',''),
            nullif(p->>'mathCourse',''), nullif(p->>'englishCourse',''), nullif(p->>'academicLevel',''), coalesce(nullif(p->>'priorSatExperience',''), 'prefer_not'))
    on conflict (user_id) do update set grade_level = excluded.grade_level, school_year = excluded.school_year, graduation_year = excluded.graduation_year,
      school_name = excluded.school_name, math_course = excluded.math_course, english_course = excluded.english_course,
      academic_level = excluded.academic_level, prior_sat_experience = excluded.prior_sat_experience, updated_at = now();
  when 'goals' then
    insert into public.student_goals (user_id, goals, target_test_date, target_score)
    values (uid, coalesce(array(select jsonb_array_elements_text(coalesce(p->'goals', '[]'::jsonb))), '{}'),
            nullif(p->>'targetTestDate','')::date, nullif(p->>'targetScore','')::int)
    on conflict (user_id) do update set goals = excluded.goals, target_test_date = excluded.target_test_date, target_score = excluded.target_score, updated_at = now();
  when 'learning' then
    insert into public.student_learning_preferences (user_id, preferences)
    values (uid, coalesce(array(select jsonb_array_elements_text(coalesce(p->'preferences', '[]'::jsonb))), '{}'))
    on conflict (user_id) do update set preferences = excluded.preferences, updated_at = now();
  when 'schedule' then
    insert into public.student_study_schedules (user_id, weekly_minutes, study_days, preferred_time)
    values (uid, coalesce(nullif(p->>'weeklyMinutes','')::int, 0),
            coalesce(array(select jsonb_array_elements_text(coalesce(p->'studyDays', '[]'::jsonb))), '{}'),
            coalesce(nullif(p->>'preferredTime',''), 'flexible'))
    on conflict (user_id) do update set weekly_minutes = excluded.weekly_minutes, study_days = excluded.study_days, preferred_time = excluded.preferred_time, updated_at = now();
  when 'accessibility' then
    insert into public.accessibility_preferences (user_id, font_size, high_contrast, reduce_motion, sound_effects, haptics, chart_descriptions, preferred_visualization)
    values (uid, coalesce(nullif(p->>'fontSize',''), 'default'), coalesce((p->>'highContrast')::boolean, false), coalesce((p->>'reduceMotion')::boolean, false),
            coalesce((p->>'soundEffects')::boolean, false), coalesce((p->>'haptics')::boolean, false), coalesce((p->>'chartDescriptions')::boolean, false),
            coalesce(nullif(p->>'preferredVisualization',''), 'auto'))
    on conflict (user_id) do update set font_size = excluded.font_size, high_contrast = excluded.high_contrast, reduce_motion = excluded.reduce_motion,
      sound_effects = excluded.sound_effects, haptics = excluded.haptics, chart_descriptions = excluded.chart_descriptions,
      preferred_visualization = excluded.preferred_visualization, updated_at = now();
  when 'notifications' then
    insert into public.notification_preferences (user_id, practice_reminders, weekly_summary, new_content, channel_email, channel_push)
    values (uid, coalesce((p->>'practiceReminders')::boolean, false), coalesce((p->>'weeklySummary')::boolean, false),
            coalesce((p->>'newContent')::boolean, false), coalesce((p->>'channelEmail')::boolean, false), coalesce((p->>'channelPush')::boolean, false))
    on conflict (user_id) do update set practice_reminders = excluded.practice_reminders, weekly_summary = excluded.weekly_summary,
      new_content = excluded.new_content, channel_email = excluded.channel_email, channel_push = excluded.channel_push, updated_at = now();
  when 'privacy' then
    insert into public.privacy_preferences (user_id, guardian_email, guardian_involvement, guardian_consent_confirmed, analytics_opt_in, marketing_opt_in)
    values (uid, nullif(p->>'guardianEmail',''), coalesce(nullif(p->>'guardianInvolvement',''), 'none'),
            coalesce((p->>'guardianConsentConfirmed')::boolean, false), coalesce((p->>'analyticsOptIn')::boolean, false),
            coalesce((p->>'marketingOptIn')::boolean, false))
    on conflict (user_id) do update set guardian_email = excluded.guardian_email, guardian_involvement = excluded.guardian_involvement,
      guardian_consent_confirmed = excluded.guardian_consent_confirmed, analytics_opt_in = excluded.analytics_opt_in,
      marketing_opt_in = excluded.marketing_opt_in, updated_at = now();
  else
    raise exception 'Unknown profile section: %', p_section;
  end case;
  return public.get_profile_sections();
end $$;

-- Everything the student has, in one file: profile, answers (no answer keys), skill profile, checks.
create or replace function public.export_my_learning_data() returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare uid uuid := public._require_auth();
begin
  return jsonb_build_object(
    'exportedAt', now(),
    'profile', public.get_profile_sections(),
    'attempts', coalesce((select jsonb_agg(jsonb_build_object('question', qq.title, 'slug', qq.slug, 'isCorrect', a.is_correct,
                  'answeredAt', a.created_at) order by a.created_at)
                 from public.student_attempts a join public.questions qq on qq.id = a.question_id where a.user_id = uid), '[]'::jsonb),
    'skillProfile', public.get_skill_profile(),
    'skillChecks', coalesce((select jsonb_agg(jsonb_build_object('startedAt', started_at, 'completedAt', completed_at, 'status', status))
                 from public.diagnostic_assessments where user_id = uid), '[]'::jsonb)
  );
end $$;

-- Starts the deletion process. Deletion itself is carried out by staff after checks; this only records the request.
create or replace function public.request_account_deletion() returns jsonb
language plpgsql volatile security definer set search_path = public as $$
declare uid uuid := public._require_auth();
begin
  insert into public.account_deletion_requests (user_id) values (uid) on conflict do nothing;
  return jsonb_build_object('requested', true, 'status', (select status from public.account_deletion_requests
                                                          where user_id = uid and status in ('requested','processing') limit 1));
end $$;

revoke execute on function public.get_profile_sections() from public, anon;
revoke execute on function public.save_profile_section(text, jsonb) from public, anon;
revoke execute on function public.export_my_learning_data() from public, anon;
revoke execute on function public.request_account_deletion() from public, anon;
grant execute on function public.get_profile_sections() to authenticated;
grant execute on function public.save_profile_section(text, jsonb) to authenticated;
grant execute on function public.export_my_learning_data() to authenticated;
grant execute on function public.request_account_deletion() to authenticated;
