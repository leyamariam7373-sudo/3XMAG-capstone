# 3XMAG Technologies: Supabase

Supabase stores the website's own data (map entries, categories, website content, inquiries and their uploaded files) and runs the
sync to HubSpot. HubSpot is the CRM.

**Setting up a project, connecting HubSpot, or moving to a client's own account: [`docs/MIGRATING.md`](../docs/MIGRATING.md).**
**Something stopped syncing: [`docs/hubspot-sync-runbook.md`](../docs/hubspot-sync-runbook.md).**

## Layout
```
supabase/
  migrations/001_setup_inquiries.sql       inquiries table, inquiry-files bucket, RLS, health function (safe on an existing project)
  migrations/20261201000000_baseline.sql   map entries, categories, site content, site-images bucket and their security
  migrations/002_project_workflow.sql      draft/publish/archive/bin for map projects, the case study table, private drafts
  patches/20261207_webhook_and_retry.sql   template: connects the Database Webhook trigger and the 5-minute retry (placeholders, no secrets in git)
  reset/drop_all_public_tables.sql         destructive clean slate (run, then re-run both migrations)
  functions/sync-hubspot/                  Edge Function: core.ts (all logic), hubspot.ts (API client), index.ts (HTTP), core.test.ts (incl. handover acceptance 1-8)
  functions/hubspot-webhook/               Edge Function (optional): HubSpot contact.deletion -> delete inquiries and files
  archive/                                 superseded SQL and the first HubSpot design (its logic was ported into sync-hubspot): history only, not deployed
src/lib/
  repositories/                            what the app imports (provider-neutral)
  backends/supabase/                       ALL Supabase-specific browser code; backends/index.js is the one switch; backends/README.md is the contract
  inquiryForm.js                           the wizard's rules (steps, validation, file rules, saved draft)
src/components/InquiryForm.jsx             the five-step wizard
scripts/
  verify-setup.mjs     checks a Supabase project is configured correctly
  hubspot-check.mjs    runs the real sync code against a HubSpot (demo) account
  create-admin.mjs     creates / resets an admin user
  content-transfer.mjs exports / imports map entries, content and images between projects
```

## Data and security model
| Table / bucket | Public site (anon key) | Signed-in staff | Service role (the functions) |
|---|---|---|---|
| `categories`, `projects`, `site_content` | read | read + write | everything |
| `content_revisions` | none | read + write | everything |
| `inquiries` | **insert only**, and it may not pre-fill the HubSpot link columns | read, update, delete | everything |
| bucket `inquiry-files` (public) | **upload only** (`.kmz`, `.kml`, `.zip`; random-UUID name; 50 MB); no listing; anyone with a link can download | upload | delete |
| bucket `site-images` (public) | read | read + write | everything |

Admins sign in at `/admin` (Supabase Auth, email + password). **Public sign-ups must be switched off**, or anyone could register as an admin.
`node scripts/verify-setup.mjs` tests this.

## How an inquiry reaches HubSpot
Form -> file uploaded to `inquiry-files` -> row inserted into `inquiries` -> Database Webhook -> `sync-hubspot`:
- **INSERT**: atomically claims the row (`claim_inquiry_for_sync`), re-reads it from the database (the webhook body is never trusted), then runs contact -> company -> note -> task, saving each HubSpot id as it goes. Existing contacts are only filled where blank; lifecycle stage and owner are never touched; companies match by reliable domain only; one note per inquiry; the task only when owner + due-date policy + permission exist, else `followup_status = 'queued'`.
- **UPDATE**: pushes changed fields to the contact. An update that only changes bookkeeping columns is ignored (this prevents an endless webhook loop).
- **DELETE**: deletes the file, note and task; deletes the HubSpot contact only if the website created it and no other inquiry uses it.
- **Retry**: every 5 minutes `{"type":"RETRY"}` processes what is due (`claim_due_inquiries`): backoff 5 min doubling to 6 h, 5 tries, then `requires_attention` and one alert.
The HubSpot link is built from the validated file path, never from the browser-supplied `kmz_public_url`. Every call needs the `x-webhook-secret` header.

## Tests
- `npm test`: every offline suite (sync functions, the backend contract, content transfer, the form rules and the rendered wizard).
  `npm run test:sync`, `test:arch`, `test:scripts` and `test:form` run them separately.
- `node scripts/hubspot-check.mjs`: the real sync code against a **demo** HubSpot account.
- `node scripts/verify-setup.mjs`: configuration check of a real Supabase project.
