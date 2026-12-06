# Deployment

## GitHub workflow
- `main` = production, `development` = integration. Work on feature branches → PR into `development` → PR `development` → `main`.
- CI (`.github/workflows/ci.yml`) on every push/PR: install, typecheck all packages, unit tests, content re-verification (fails if seed SQL drifts), mobile tests, web production build, mobile iOS/Android bundle, secret scan. On `main` it also runs the Playwright acceptance test against `E2E_BASE_URL`.
- Protect `main`: require PRs and the `checks` job.

## Vercel (web)
Project settings:
- **Root Directory:** `apps/web` (with "Include files outside the root directory" enabled — the app imports `packages/*`).
- **Framework:** Next.js. **Install:** `pnpm install` (auto). **Build:** `next build` (auto). Node 22.
- **Environment variables:** `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `NEXT_PUBLIC_SITE_URL` (Production + Preview).
- Production deploys from `main`; every PR/branch gets a Preview deployment.
- Custom domain: Project → Domains → add the domain, then update `NEXT_PUBLIC_SITE_URL` and Supabase Auth URL configuration. HTTPS is automatic.
- Security headers (CSP, HSTS, X-Frame-Options, etc.) are set in `apps/web/next.config.ts`.

> Vercel's Hobby plan is for non-commercial use. Move to Pro before charging users.

After each production deploy, verify: landing loads; signup/login; `/learn` lists questions; answer a question; `/admin` blocks students; image import uploads.

## Mobile (EAS)

One-time:
```bash
npm i -g eas-cli
cd apps/mobile
eas login
eas init                      # creates the EAS project; put the id in EAS_PROJECT_ID
eas env:create --name EXPO_PUBLIC_SUPABASE_ANON_KEY --value <anon key> --environment production --visibility plaintext
```
Set the final identifiers (replace `com.satdatalab.app.placeholder`) via `APP_IDENTIFIER` once approved.

Profiles (`apps/mobile/eas.json`):
| Profile | Output | Use |
|---|---|---|
| `development` | dev client (iOS simulator / Android APK) | local debugging |
| `preview` | internal distribution (Android APK, iOS ad-hoc) | testers |
| `production` | store builds (AAB / IPA), auto-incremented build numbers | store submission |

```bash
eas build --profile preview --platform android       # installable APK link
eas build --profile preview --platform ios           # needs registered test devices (eas device:create)
eas build --profile production --platform all
```
Or run the **EAS build (manual)** GitHub workflow (needs `EXPO_TOKEN` secret).

### iOS — what's needed
Apple Developer Program membership ($99/yr). Either sign in when `eas build` prompts (EAS manages certificates/profiles) or create an App Store Connect API key. Create the app in App Store Connect with the final bundle id, then fill `submit.production.ios` (`appleId`, `ascAppId`, `appleTeamId`) in `eas.json`.

### Android — what's needed
Google Play Console account ($25). Create the app, complete the content rating/data safety forms, create a service account with release permissions, save its JSON **outside git** at `apps/mobile/secrets/google-play-service-account.json` (gitignored). The first upload to a track must be done manually in Play Console; afterwards:
```bash
eas submit --platform android --profile production   # internal track, draft
eas submit --platform ios --profile production       # TestFlight
```
**Do not submit without the owner's explicit approval.**

### Privacy disclosures (both stores)
Collected: email address, display name, in-app learning activity (answers, timing, bookmarks). Purpose: app functionality and account sync. Not used for tracking or advertising; not sold; not shared with third parties. Data is encrypted in transit. Users can request deletion. The iOS privacy manifest is declared in `app.config.ts`. No camera, location, microphone or contacts permissions are requested.

### Store listing checklist
App name "SAT DataLab", subtitle "Interactive SAT data practice", category Education, age rating 4+/Everyone, support URL, privacy policy URL (required — publish one on the website before submission), screenshots (6.7" and 6.5" iPhone, 12.9" iPad if `supportsTablet`, Android phone), trademark disclaimer re: College Board.
