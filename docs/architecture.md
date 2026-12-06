# Architecture

```
apps/web ──┐                        ┌── packages/types          (shared contract)
           ├── packages/api-client ─┤── packages/validation     (zod + consistency checks)
apps/mobile┘     (typed RPC calls)  ├── packages/question-engine(stats, table ops, grading, chart geometry, OCR parser)
                                    ├── packages/shared         (topics, workflow rules, labels, limits)
                                    ├── packages/design-system  (colors, series palette, logo)
                                    └── packages/content        (31 verified launch questions)
                 │
                 ▼  HTTPS (anon/publishable key + user JWT)
        Supabase: Auth · Postgres (RLS) · SECURITY DEFINER RPCs · Storage (private bucket)
```

## Key decisions

**Answer keys never reach the client before submission.** Students cannot `select` from any question table (RLS allows staff only). They call `get_question(slug)`, which assembles the question *without* `answerKey`/`explanations`, and `submit_answer(...)`, which grades on the server, records the attempt, updates progress and only then returns explanations. Answer keys live in their own table (`answer_keys`).

**One chart implementation, two renderers.** `buildChartModel()` in `question-engine` computes all geometry (scales, nice ticks, bars, lines, points, regression line). The web draws it with `<svg>`; mobile draws the identical model with `react-native-svg`. Web chart libraries are not used in React Native.

**Original data is immutable.** Sorting/filtering work on indexed copies; the what-if slider produces a separate `SimulatedDataset` that is labelled "Simulated" in purple on both platforms.

**Questions travel as one JSON document** (`QuestionDocument`) but are stored normalized (questions, passages, datasets, dataset_columns, dataset_rows, visualizations, answer_options, answer_keys, explanations, hints, tags). `_save_question_doc()` is the single write path for the admin portal, the launch-content loader and the SQL seed, so validation, versioning and auditing are identical everywhere.

**Three layers of authorization for admin:** `proxy.ts` (session required), `app/admin/layout.tsx` (server-side role check via `get_my_roles`), and every admin RPC (`_require_staff()` / `has_role('admin')`).

**Freemium-ready.** `questions.access_tier` + `entitlements` table + `has_premium()`; enforced in `get_question`, `submit_answer` and `list_questions` (marks `locked`). A future payments webhook only needs to insert/expire `entitlements` rows.

## Web routes

| Route | Purpose |
|---|---|
| `/`, `/login`, `/signup`, `/forgot-password`, `/reset-password`, `/auth/callback` | Public + auth |
| `/dashboard`, `/learn`, `/q/[slug]`, `/review`, `/settings` | Student app |
| `/admin`, `/admin/questions`, `/admin/questions/new`, `/admin/questions/[id]`, `/admin/import`, `/admin/usage`, `/admin/content`, `/admin/users` | Content Studio (staff; usage, content and roles are admin-only) |

## Mobile screens (Expo Router)

`(auth)/login|signup|forgot` → `(tabs)/index (Home) | learn | review | account` → `q/[slug]`. Sessions are stored in the Keychain/Keystore via a chunked SecureStore adapter; read data is cached per user in AsyncStorage for offline viewing.
