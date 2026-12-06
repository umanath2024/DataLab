# Setup

## Prerequisites
Node 22, pnpm 10 (`corepack enable`), a Supabase project. For native builds: an Expo account (EAS), and Apple Developer / Google Play accounts for store releases.

## Environment variables

| Variable | Where | Secret? | Notes |
|---|---|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | web (Vercel) | No | `https://<ref>.supabase.co` |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | web (Vercel) | No (public, RLS-protected) | anon or `sb_publishable_…` key |
| `NEXT_PUBLIC_SITE_URL` | web | No | absolute URL used in auth emails |
| `EXPO_PUBLIC_SUPABASE_URL` / `EXPO_PUBLIC_SUPABASE_ANON_KEY` | mobile (EAS env) | No | same values as web |
| `EXPO_PUBLIC_WEB_URL` | mobile | No | for password-reset/confirm links |
| `APP_IDENTIFIER`, `EAS_PROJECT_ID` | mobile | No | placeholders until approved |
| `EXPO_TOKEN` | GitHub Actions secret | **Yes** | EAS builds from CI |
| `E2E_*` | GitHub Actions secrets | **Yes** | test accounts |

**Never** put the Supabase service-role key, database password or store credentials in the repository, the web app or the mobile app. `.gitignore` blocks `.env*`, keystores, `.p8/.p12` and Google service-account JSON.

## Supabase

Production project: `sat-datalab` (ref `nscvmqnxzgceocmlqoyf`, region us-east-1).

Apply migrations in order (already applied to production):
```bash
supabase link --project-ref <ref>
supabase db push            # applies supabase/migrations/*
psql "$DATABASE_URL" -f supabase/seed/seed_questions.sql   # optional: loads + publishes 31 launch questions
```
Alternatively load launch content from **Content Studio → Launch content** (uses the normal authoring workflow).

Auth settings (Dashboard → Authentication):
- **URL configuration:** Site URL = production web URL; add `https://<web>/auth/callback` and `http://localhost:3000/auth/callback` to Redirect URLs.
- Email confirmations: on (recommended). Minimum password length: 8.
- Custom SMTP: configure before launch — the built-in email sender is heavily rate-limited.

First administrator: sign up normally, then run once in the SQL editor:
```sql
insert into public.user_roles(user_id, role)
select id, 'admin' from auth.users where email = 'you@example.com';
```
After that, manage roles in **Content Studio → Team & roles**.

## Web
```bash
cp apps/web/.env.example apps/web/.env.local
pnpm dev:web
```

## Mobile
```bash
cp apps/mobile/.env.example apps/mobile/.env
pnpm dev:mobile            # Expo dev server
```
Use Expo Go for quick checks or a development build (`eas build --profile development`) for full native behaviour.
