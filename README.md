# SAT DataLab

_Project codename: **InQuDaA** (Interactive Quantities Data Analysis). Repository: DataLab._

**Understand Data. Explore Evidence. Master the SAT.**

Interactive practice for the SAT Reading & Writing questions that pair a short passage with a table or graph (Information and Ideas — Command of Evidence: Quantitative). Students don't just pick an answer: they sort tables, inspect chart points, toggle series and mark passage evidence, then see exactly why the right choice is both accurate to the data and relevant to the claim.

| Surface | Stack | Location |
|---|---|---|
| Web (students + admin Content Studio) | Next.js 16 App Router, React 19, Tailwind 4 | `apps/web` |
| iOS & Android | Expo SDK 58, Expo Router, react-native-svg | `apps/mobile` |
| Backend | Supabase Postgres, Auth, Storage, RLS, RPC functions | `supabase/` |
| Shared logic | Types, validation, question engine, API client, design tokens, launch content | `packages/*` |

One database, one auth system, one API client and one question engine are used by web and mobile, so progress is synchronized across all platforms.

## Quick start

```bash
pnpm install
cp apps/web/.env.example apps/web/.env.local        # fill in Supabase URL + anon/publishable key
cp apps/mobile/.env.example apps/mobile/.env        # same values
pnpm dev:web                                         # http://localhost:3000
pnpm dev:mobile                                      # Expo dev server (scan QR with Expo Go or a dev build)
```

## Quality gates

```bash
pnpm typecheck        # every package + web + mobile
pnpm test             # 32 unit tests: engine, stats, grading, validation, OCR parser, content verifier
pnpm seed:sql         # re-verifies all 31 launch questions against their own data, emits seed SQL
pnpm --filter @satdl/mobile test   # mobile navigation + secure session storage
pnpm test:e2e         # critical acceptance test (needs E2E_* env vars, see docs/testing.md)
psql "$DATABASE_URL" -f tests/sql/security_and_workflow.sql   # 42 database security/workflow checks
```

## Documentation

- [Architecture](docs/architecture.md)
- [Setup: web, mobile, Supabase, environment variables](docs/setup.md)
- [Database schema & security model](docs/database.md)
- [Deployment: GitHub workflow, Vercel, EAS builds & store submission](docs/deployment.md)
- [Administrator guide: creating, importing & publishing questions](docs/admin-guide.md)
- [Testing](docs/testing.md)
- [Operations: backup & recovery, troubleshooting, maintenance](docs/operations.md)

SAT® is a trademark registered by the College Board, which is not affiliated with, and does not endorse, this product. All questions are original.
