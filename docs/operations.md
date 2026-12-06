# Operations

## Backup & recovery
- **Database:** Supabase Free includes daily backups for 7 days (Pro: 7 days + optional Point-in-Time Recovery). Before launch, upgrade to Pro and enable PITR for student data.
- **Logical export (any plan):** `supabase db dump --data-only -f backup.sql` (and `--schema` separately) on a schedule; store encrypted off-site.
- **Content-only recovery:** every question save is in `question_versions.snapshot`; restore any version from Content Studio → History.
- **Storage:** reference images are not included in DB dumps; sync the `reference-images` bucket with the Storage API/CLI if they must be retained.
- **Restore drill:** quarterly, restore a dump into a branch/staging project and run `tests/sql/security_and_workflow.sql`.

## Troubleshooting
| Symptom | Likely cause / fix |
|---|---|
| Signup "email rate limit exceeded" | Built-in Supabase email sender limits; configure custom SMTP. |
| Confirmation/reset link opens the wrong site | Supabase Auth → URL configuration: Site URL + `/auth/callback` redirect. |
| Student sees "Question not found" | Question isn't **Published**, or slug changed. |
| "This question is premium content" | `access_tier = premium` and the user has no active entitlement. |
| Admin sees "Move this question back to Draft before editing" | Approved/published content is locked by design. |
| "Rate limit exceeded" | >20 answers/min (students) or >30 saves/min (staff). |
| OCR stuck at 0% | Browser blocked the jsDelivr CDN (CSP or network). Check the console; the CSP allows `cdn.jsdelivr.net`. |
| Web build fails on Vercel resolving `@satdl/*` | Root Directory must be `apps/web` with files outside root included. |
| Mobile can't log in | `EXPO_PUBLIC_SUPABASE_*` missing in the EAS environment for that profile. |

Logs: Vercel → Project → Logs (runtime errors); Supabase → Logs (API, Postgres, Auth); `audit_logs` table for admin activity.

## Maintenance
- Weekly: check Supabase advisors (Security + Performance) and Vercel runtime errors.
- Monthly: `pnpm up -r --interactive`, run full CI, review `audit_logs` for role changes.
- Each Expo SDK release (~3/yr): `npx expo install expo@latest --fix`, rebuild dev client, retest.
- Adding a topic/skill: insert rows into `topics`/`skills` (and add to `packages/shared/TOPICS` for the landing page). The learning engine reads topics dynamically.
- Secrets rotation: rotate the Supabase anon/publishable key in the dashboard → update Vercel + EAS env → redeploy.
