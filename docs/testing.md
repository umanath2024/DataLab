# Testing

| Layer | Command | Covers |
|---|---|---|
| Unit (Vitest) | `pnpm test` | statistics, table sort/filter immutability, what-if simulation, cell formatting, numeric parsing & grading parity, topic accuracy, chart geometry (bars, toggles, regression, nearest point), question validation, workflow transitions, OCR parser, **all 31 launch answers recomputed from data** |
| Mobile (Jest) | `pnpm --filter @satdl/mobile test` | auth-gated navigation (signed out → login, deep-link blocking, tabs), secure chunked session storage |
| Database (SQL) | `psql $DATABASE_URL -f tests/sql/security_and_workflow.sql` | 42 checks — see docs/database.md |
| E2E (Playwright) | `pnpm test:e2e` | the critical acceptance flow, admin access control, auth redirects, responsive landing (desktop + Pixel 7) |
| Builds | CI | Next.js production build, Expo iOS/Android bundles |

E2E environment: `E2E_BASE_URL`, `E2E_ADMIN_EMAIL`, `E2E_ADMIN_PASSWORD`, `E2E_STUDENT_EMAIL`, `E2E_STUDENT_PASSWORD` (use dedicated, confirmed test accounts; never real student accounts).

## Cross-device sync check (manual, per release)
1. Sign in on the web as a test student; answer a question.
2. Sign in on the phone build with the same account → Home shows the attempt in "Recently attempted" and the topic bar updates.
3. Answer a different question on the phone → refresh the web dashboard → it appears.
4. Turn on airplane mode → Home/Learn/Review still show cached data with the "Offline" banner; Submit shows the offline message.
