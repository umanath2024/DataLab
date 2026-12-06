-- SAT DataLab — core schema
-- Security model: students NEVER read question content tables directly.
-- All question access goes through SECURITY DEFINER RPCs (see 0002) that
-- enforce publication status, entitlements and answer-key secrecy.

create extension if not exists pgcrypto;

-- ---------------------------------------------------------------- enums
create type public.question_status as enum ('draft','pending_review','approved','published','archived');
create type public.access_tier as enum ('free','premium');
create type public.answer_format as enum ('multiple_choice','numeric');
create type public.question_type as enum (
  'table','bar_chart','line_graph','scatterplot','passage_table','passage_graph',
  'percent_ratio','statistical_reasoning','data_mcq','numeric_entry');
create type public.viz_kind as enum ('table','bar','line','scatter');
create type public.column_type as enum ('text','number','percent');

-- ---------------------------------------------------------------- helpers
create or replace function public.set_updated_at() returns trigger
language plpgsql as $$
begin new.updated_at = now(); return new; end $$;

-- ---------------------------------------------------------------- identity
create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text check (char_length(display_name) <= 60),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.roles (
  key text primary key check (key in ('student','reviewer','admin')),
  description text not null
);
insert into public.roles(key, description) values
  ('student','Learner; default for every account'),
  ('reviewer','Can edit drafts and approve content'),
  ('admin','Full content and user-role management');

create table public.user_roles (
  user_id uuid not null references auth.users(id) on delete cascade,
  role text not null references public.roles(key),
  granted_by uuid references auth.users(id),
  created_at timestamptz not null default now(),
  primary key (user_id, role)
);

-- Freemium: entitlements are separate from roles so a payments integration can
-- later insert/expire rows without touching auth.
create table public.entitlements (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  tier public.access_tier not null,
  source text not null default 'manual',
  starts_at timestamptz not null default now(),
  expires_at timestamptz,
  created_at timestamptz not null default now()
);
create index entitlements_user_idx on public.entitlements(user_id);

-- ---------------------------------------------------------------- taxonomy
create table public.topics (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  name text not null,
  description text not null default '',
  sort_order int not null default 0,
  created_at timestamptz not null default now()
);

create table public.skills (
  id uuid primary key default gen_random_uuid(),
  topic_id uuid not null references public.topics(id) on delete restrict,
  slug text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  name text not null,
  created_at timestamptz not null default now()
);
create index skills_topic_idx on public.skills(topic_id);

create table public.tags (
  id uuid primary key default gen_random_uuid(),
  name text not null unique check (name = lower(name) and char_length(name) between 1 and 40)
);

-- ---------------------------------------------------------------- questions
create table public.questions (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  title text not null check (char_length(title) between 3 and 160),
  sat_domain text not null,
  topic_id uuid not null references public.topics(id) on delete restrict,
  skill_id uuid not null references public.skills(id) on delete restrict,
  difficulty smallint not null check (difficulty between 1 and 3),
  question_type public.question_type not null,
  answer_format public.answer_format not null,
  access_tier public.access_tier not null default 'free',
  status public.question_status not null default 'draft',
  learning_objective text not null default '',
  question_text text not null,
  reference_image_path text,
  current_version int not null default 1,
  created_by uuid references auth.users(id),
  updated_by uuid references auth.users(id),
  published_at timestamptz,
  archived_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index questions_status_topic_idx on public.questions(status, topic_id);
create index questions_skill_idx on public.questions(skill_id);
create trigger questions_updated before update on public.questions
  for each row execute function public.set_updated_at();

create table public.passages (
  id uuid primary key default gen_random_uuid(),
  question_id uuid not null unique references public.questions(id) on delete cascade,
  body text not null,
  created_at timestamptz not null default now()
);

create table public.datasets (
  id uuid primary key default gen_random_uuid(),
  question_id uuid not null references public.questions(id) on delete cascade,
  key text not null,
  title text not null,
  caption text,
  sort_order int not null default 0,
  unique (question_id, key)
);

create table public.dataset_columns (
  id uuid primary key default gen_random_uuid(),
  dataset_id uuid not null references public.datasets(id) on delete cascade,
  key text not null,
  label text not null,
  column_type public.column_type not null,
  unit text,
  sort_order int not null default 0,
  unique (dataset_id, key)
);

create table public.dataset_rows (
  id uuid primary key default gen_random_uuid(),
  dataset_id uuid not null references public.datasets(id) on delete cascade,
  row_index int not null,
  "values" jsonb not null check (jsonb_typeof("values") = 'object'),
  unique (dataset_id, row_index)
);

create table public.visualizations (
  id uuid primary key default gen_random_uuid(),
  question_id uuid not null references public.questions(id) on delete cascade,
  dataset_id uuid not null references public.datasets(id) on delete cascade,
  kind public.viz_kind not null,
  title text,
  config jsonb not null default '{}'::jsonb,
  interactions jsonb not null default '{}'::jsonb,
  sort_order int not null default 0
);
create index visualizations_question_idx on public.visualizations(question_id);

create table public.answer_options (
  id uuid primary key default gen_random_uuid(),
  question_id uuid not null references public.questions(id) on delete cascade,
  label text not null check (label ~ '^[A-F]$'),
  body text not null,
  sort_order int not null default 0,
  unique (question_id, label)
);

-- Answer keys live in their own table so no policy on question content can
-- ever leak them. Only staff RPCs and submit_answer read this table.
create table public.answer_keys (
  question_id uuid primary key references public.questions(id) on delete cascade,
  correct_label text check (correct_label ~ '^[A-F]$'),
  numeric_value numeric,
  numeric_tolerance numeric not null default 0 check (numeric_tolerance >= 0),
  accepted_forms text[] not null default '{}',
  check ((correct_label is not null) <> (numeric_value is not null))
);

create table public.explanations (
  id uuid primary key default gen_random_uuid(),
  question_id uuid not null references public.questions(id) on delete cascade,
  kind text not null check (kind in ('solution','passage_evidence','data_evidence','option')),
  option_label text check (option_label ~ '^[A-F]$'),
  body text not null,
  check ((kind = 'option') = (option_label is not null))
);
create unique index explanations_unique_idx on public.explanations(question_id, kind, coalesce(option_label, ''));

create table public.hints (
  id uuid primary key default gen_random_uuid(),
  question_id uuid not null references public.questions(id) on delete cascade,
  body text not null,
  sort_order int not null default 0
);
create index hints_question_idx on public.hints(question_id);

create table public.question_tags (
  question_id uuid not null references public.questions(id) on delete cascade,
  tag_id uuid not null references public.tags(id) on delete cascade,
  primary key (question_id, tag_id)
);
create index question_tags_tag_idx on public.question_tags(tag_id);

-- ---------------------------------------------------------------- workflow
create table public.question_versions (
  id uuid primary key default gen_random_uuid(),
  question_id uuid not null references public.questions(id) on delete cascade,
  version int not null,
  snapshot jsonb not null,
  created_by uuid references auth.users(id),
  created_at timestamptz not null default now(),
  unique (question_id, version)
);

create table public.content_reviews (
  id uuid primary key default gen_random_uuid(),
  question_id uuid not null references public.questions(id) on delete cascade,
  reviewer_id uuid references auth.users(id),
  from_status public.question_status not null,
  to_status public.question_status not null,
  comment text,
  created_at timestamptz not null default now()
);
create index content_reviews_question_idx on public.content_reviews(question_id, created_at desc);

create table public.publications (
  id uuid primary key default gen_random_uuid(),
  question_id uuid not null references public.questions(id) on delete cascade,
  version int not null,
  published_by uuid references auth.users(id),
  published_at timestamptz not null default now(),
  unpublished_at timestamptz
);
create index publications_question_idx on public.publications(question_id);

-- ---------------------------------------------------------------- learning data
-- ON DELETE RESTRICT: a question with attempts can never be hard-deleted.
create table public.student_attempts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  question_id uuid not null references public.questions(id) on delete restrict,
  question_version int not null,
  selected_label text check (selected_label ~ '^[A-F]$'),
  numeric_response text check (char_length(numeric_response) <= 12),
  is_correct boolean not null,
  time_spent_ms int not null default 0 check (time_spent_ms between 0 and 86400000),
  interactions jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);
create index attempts_user_created_idx on public.student_attempts(user_id, created_at desc);
create index attempts_user_question_idx on public.student_attempts(user_id, question_id);
create index attempts_question_idx on public.student_attempts(question_id);

create table public.student_progress (
  user_id uuid not null references auth.users(id) on delete cascade,
  question_id uuid not null references public.questions(id) on delete restrict,
  attempts_count int not null default 0,
  correct_count int not null default 0,
  last_is_correct boolean,
  completed boolean not null default false,
  total_time_ms bigint not null default 0,
  first_attempt_at timestamptz,
  last_attempt_at timestamptz,
  primary key (user_id, question_id)
);

create table public.bookmarks (
  user_id uuid not null references auth.users(id) on delete cascade,
  question_id uuid not null references public.questions(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, question_id)
);

create table public.audit_logs (
  id bigint generated always as identity primary key,
  actor_id uuid references auth.users(id) on delete set null,
  action text not null,
  entity text not null,
  entity_id uuid,
  details jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);
create index audit_logs_created_idx on public.audit_logs(created_at desc);
create index audit_logs_entity_idx on public.audit_logs(entity, entity_id);

-- ---------------------------------------------------------------- role helpers
create or replace function public.has_role(p_role text) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.user_roles where user_id = auth.uid() and role = p_role)
$$;

create or replace function public.is_staff() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.user_roles where user_id = auth.uid() and role in ('admin','reviewer'))
$$;

create or replace function public.has_premium() returns boolean
language sql stable security definer set search_path = public as $$
  select public.is_staff() or exists (
    select 1 from public.entitlements
    where user_id = auth.uid() and tier = 'premium'
      and starts_at <= now() and (expires_at is null or expires_at > now()))
$$;

-- New account → profile + student role. Display name comes from signup metadata.
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles(id, display_name)
  values (new.id, left(nullif(trim(new.raw_user_meta_data->>'display_name'), ''), 60))
  on conflict (id) do nothing;
  insert into public.user_roles(user_id, role) values (new.id, 'student') on conflict do nothing;
  return new;
end $$;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

create trigger profiles_updated before update on public.profiles
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------- RLS
alter table public.profiles enable row level security;
alter table public.roles enable row level security;
alter table public.user_roles enable row level security;
alter table public.entitlements enable row level security;
alter table public.topics enable row level security;
alter table public.skills enable row level security;
alter table public.tags enable row level security;
alter table public.questions enable row level security;
alter table public.passages enable row level security;
alter table public.datasets enable row level security;
alter table public.dataset_columns enable row level security;
alter table public.dataset_rows enable row level security;
alter table public.visualizations enable row level security;
alter table public.answer_options enable row level security;
alter table public.answer_keys enable row level security;
alter table public.explanations enable row level security;
alter table public.hints enable row level security;
alter table public.question_tags enable row level security;
alter table public.question_versions enable row level security;
alter table public.content_reviews enable row level security;
alter table public.publications enable row level security;
alter table public.student_attempts enable row level security;
alter table public.student_progress enable row level security;
alter table public.bookmarks enable row level security;
alter table public.audit_logs enable row level security;

-- Own data
create policy "own profile read" on public.profiles for select to authenticated using (id = auth.uid() or public.is_staff());
create policy "own roles read" on public.user_roles for select to authenticated using (user_id = auth.uid() or public.has_role('admin'));
create policy "own entitlements read" on public.entitlements for select to authenticated using (user_id = auth.uid() or public.is_staff());
create policy "own attempts read" on public.student_attempts for select to authenticated using (user_id = auth.uid());
create policy "own progress read" on public.student_progress for select to authenticated using (user_id = auth.uid());
create policy "own bookmarks read" on public.bookmarks for select to authenticated using (user_id = auth.uid());
-- Writes to attempts/progress/bookmarks/profiles happen only through RPCs (no insert/update policies).

-- Public taxonomy
create policy "roles readable" on public.roles for select to authenticated using (true);
create policy "topics readable" on public.topics for select to anon, authenticated using (true);
create policy "skills readable" on public.skills for select to anon, authenticated using (true);
create policy "tags readable" on public.tags for select to authenticated using (true);

-- Question content: STAFF ONLY via direct select. Students use RPCs.
create policy "staff read questions" on public.questions for select to authenticated using (public.is_staff());
create policy "staff read passages" on public.passages for select to authenticated using (public.is_staff());
create policy "staff read datasets" on public.datasets for select to authenticated using (public.is_staff());
create policy "staff read columns" on public.dataset_columns for select to authenticated using (public.is_staff());
create policy "staff read rows" on public.dataset_rows for select to authenticated using (public.is_staff());
create policy "staff read viz" on public.visualizations for select to authenticated using (public.is_staff());
create policy "staff read options" on public.answer_options for select to authenticated using (public.is_staff());
create policy "staff read keys" on public.answer_keys for select to authenticated using (public.is_staff());
create policy "staff read explanations" on public.explanations for select to authenticated using (public.is_staff());
create policy "staff read hints" on public.hints for select to authenticated using (public.is_staff());
create policy "staff read qtags" on public.question_tags for select to authenticated using (public.is_staff());
create policy "staff read versions" on public.question_versions for select to authenticated using (public.is_staff());
create policy "staff read reviews" on public.content_reviews for select to authenticated using (public.is_staff());
create policy "staff read publications" on public.publications for select to authenticated using (public.is_staff());
create policy "admin read audit" on public.audit_logs for select to authenticated using (public.has_role('admin'));

-- Defense in depth: strip default table privileges from anon on everything
-- except taxonomy, and remove write privileges from clients entirely.
revoke all on all tables in schema public from anon;
grant select on public.topics, public.skills to anon;
revoke insert, update, delete, truncate on all tables in schema public from authenticated;
