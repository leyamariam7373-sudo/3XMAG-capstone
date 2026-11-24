# 3XMAG Technologies: Supabase

Supabase stores the website's own data (map entries, categories, website content, inquiries) and runs the
HubSpot sync. HubSpot is the CRM; no CRM data is mirrored here except HubSpot record ids.

**Setting up a new project, or moving to a client's own account: follow [`docs/MIGRATING.md`](../docs/MIGRATING.md).**
**Something stopped syncing: see [`docs/hubspot-sync-runbook.md`](../docs/hubspot-sync-runbook.md).**

## Layout
```
supabase/
  migrations/20261201000000_baseline.sql   the ONE schema file to run on a new, empty project
  reset/drop_all_public_tables.sql         destructive clean slate (run, then re-run the baseline)
  functions/hubspot-sync/                  Edge Function: core.ts (logic), hubspot.ts (API client), index.ts (HTTP), core.test.ts
  archive/                                 superseded SQL, history only: do not run
scripts/
  verify-setup.mjs     checks a project is configured correctly (npm run verify-setup)
  create-admin.mjs     creates / resets an admin user        (npm run create-admin -- email)
  hubspot-demo.mjs     checks a HubSpot key and runs live acceptance tests against a demo account
```

## Data and security model
| Table | Public site (anon key) | Signed-in admin |
|---|---|---|
| `categories`, `projects`, `site_content` | read | read + write |
| `content_revisions` | none | read + write |
| `inquiries` | **insert only** (never read: it holds personal data) | none directly; the dashboard uses counts from `inquiry_sync_health()` |
| storage `site-images` | read | read + write |
| storage `inquiry-attachments` | upload + read | upload + read |

Admins sign in at `/admin` (Supabase Auth, email + password). **Public sign-ups must be switched off**, or anyone could register as an admin.
`node scripts/verify-setup.mjs` tests this.

## How an inquiry reaches HubSpot
Form -> `inquiries` row (unique `submission_id`) -> `hubspot-sync` function claims it atomically -> contact matched by email
(existing non-blank values and lifecycle stage are never overwritten) -> company matched by supplied domain only -> one note per
inquiry -> one follow-up task only if owner, due-date policy and permission are configured (otherwise it stays queued).
Failures retry with backoff, then become `requires_attention` and raise a chat alert if `ALERT_WEBHOOK_URL` is set.
No deals, no emails, no marketing enrollment.

## Tests
- `npm run test:sync`: sync logic against an in-memory fake HubSpot and database (no network).
- `node scripts/hubspot-demo.mjs accept`: the same scenarios live against a **demo** HubSpot account.
- `npm run verify-setup`: configuration check of a real Supabase project.
