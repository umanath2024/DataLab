# Database schema & security

Migrations: `supabase/migrations/` (schema → functions → taxonomy/storage → hardening).

## Tables

| Group | Tables |
|---|---|
| Identity | `profiles`, `roles`, `user_roles`, `entitlements` |
| Taxonomy | `topics`, `skills`, `tags` |
| Content | `questions`, `passages`, `datasets`, `dataset_columns`, `dataset_rows` (`values` JSONB), `visualizations` (`config`, `interactions` JSONB), `answer_options`, `answer_keys`, `explanations`, `hints`, `question_tags` |
| Workflow | `question_versions` (full JSON snapshot per save), `content_reviews`, `publications`, `audit_logs` |
| Learning | `student_attempts`, `student_progress`, `bookmarks` |

Every table has RLS enabled. Client roles have **no** insert/update/delete privileges on any table; all writes go through RPCs.

`student_attempts.question_id` and `student_progress.question_id` use `ON DELETE RESTRICT`, so a question with attempts can never be hard-deleted (archive instead).

## RPCs

| Function | Who | Purpose |
|---|---|---|
| `list_topics()` | anyone | topics + skills |
| `list_questions(p_topic)` | signed in | published summaries + own progress, `locked` for premium |
| `get_question(p_slug)` | signed in | published question **without answer key/explanations**; enforces entitlements |
| `submit_answer(...)` | signed in | server grading, attempt + progress upsert, returns explanations; 20/min rate limit |
| `get_review(p_question_id)` | signed in | explanations only if the user has attempted |
| `get_dashboard()`, `toggle_bookmark()`, `update_my_profile()`, `get_my_roles()` | signed in | student data |
| `admin_dashboard`, `admin_list_questions`, `admin_get_question`, `admin_question_history` | staff | read |
| `admin_save_question(p_doc)` | staff | validated save (draft/pending only), new version, audit; 30/min |
| `admin_transition_question(p_id, p_to, p_comment)` | staff | workflow; publish/archive are admin-only |
| `admin_restore_version`, `admin_log` | staff | versioning, audit |
| `admin_set_role(email, role, grant)` | admin | role management |

## Workflow
`draft → pending_review → approved → published → archived`, with `pending_review/approved → draft` (send back), `published → draft` (unpublish to edit) and `archived → draft`. Mirrored in `packages/shared` (`STATUS_TRANSITIONS`) for the UI.

## Storage
Bucket `reference-images`: private, 5 MB limit, PNG/JPEG/WebP only. Staff can read/upload; only admins can delete.

## Tests
`tests/sql/security_and_workflow.sql` runs 42 checks inside a transaction that always rolls back (RLS isolation, answer-key secrecy, staff-only RPCs, self-promotion blocked, workflow permissions, grading incl. fractions, premium enforcement, rate limit, versioning/restore, audit visibility, anon restrictions, delete protection).
