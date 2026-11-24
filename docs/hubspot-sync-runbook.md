# HubSpot sync runbook

For whoever maintains the 3XMAG website. No coding needed for most of this.

## How it works in one paragraph
A visitor submits the consultation form. The website saves it in Supabase (table `inquiries`) first, then asks a Supabase
Edge Function (`hubspot-sync`) to copy it to HubSpot: a contact, an optional company link, and one note. If HubSpot is
unavailable, the inquiry stays saved and a scheduled job retries it. **No inquiry is ever lost because HubSpot is down.**

## Where to look first: the admin dashboard
Admin -> Dashboard -> **HubSpot Sync** card.

| Card says | Meaning | What to do |
|---|---|---|
| Healthy | All inquiries synced or retrying normally | Nothing |
| Needs attention + "N inquiries not synced" | At least one inquiry failed or needs a human | See "Diagnose" below |
| "N waiting too long: retry job may not be running" | Inquiries waited over 30 minutes | See "Retry job" below |
| Unavailable | The dashboard cannot read Supabase | Check Supabase status and the app's env vars |

## Alerts
If `ALERT_WEBHOOK_URL` is set, the scheduled job posts one chat message per inquiry that needs attention (ids and error
text only, no personal data). Create a Slack (or compatible) incoming webhook and set:
```
supabase secrets set ALERT_WEBHOOK_URL=<webhook url>
```
If nobody receives these messages, check this secret and the channel first.

## Diagnose (Supabase -> Table editor -> inquiries)
Filter `sync_status` and read `sync_error` (sanitized, contains no email addresses).

| `sync_status` | Meaning |
|---|---|
| `pending` | Saved, not synced yet |
| `processing` | A worker is syncing it now (stuck over 10 min = it crashed; it is retried automatically) |
| `failed` | Temporary failure; `next_retry_at` shows the next try (5 min, then 10, 20, 40 ... up to 6 h) |
| `requires_attention` | Gave up after 5 tries or hit a non-retryable error. Needs a human |
| `synced` | Done. `hubspot_contact_id`, `hubspot_note_id` are filled in |
| `skipped` | Existed before the integration; intentionally never sent |

Common `sync_error` messages:
- `HubSpot 401 ...` -> the key was rejected. See "Rotate the HubSpot key".
- `HubSpot 403 ...` -> the key lacks a scope. It needs contacts and companies read + write.
- `HubSpot 429 ...` -> HubSpot rate limit; retries automatically.
- `validation: ...` -> the submission itself is invalid (for example a bad email). Fix the row or ignore it.
- `HubSpot service key is not configured` -> secret missing. See below.

## Rotate the HubSpot key
Regenerating or deleting the key in HubSpot **stops the sync immediately**.
1. HubSpot -> Settings -> Integrations -> Service Keys -> create or regenerate the key.
   Scopes: contacts read/write, companies read/write. Nothing else.
2. Update Supabase: `supabase secrets set HUBSPOT_SERVICE_KEY=<new key>` (no restart or redeploy needed).
3. Re-drive the failed inquiries (next section).

Keys are never in the website code or in git. If a key is ever pasted somewhere public, regenerate it.

## Re-drive inquiries stuck in `requires_attention`
After fixing the cause, call the function with the `CRON_SECRET` (kept in your password manager):
```powershell
curl.exe -X POST "https://<project-ref>.supabase.co/functions/v1/hubspot-sync" `
  -H "Authorization: Bearer <anon key>" -H "x-cron-secret: <CRON_SECRET>" -H "Content-Type: application/json" `
  -d '{\"inquiryId\":\"INQ-2026-XXXXXXXX\",\"force\":true}'
```
It resumes where it stopped and never creates a second note or contact.

## Retry job (the scheduler)
Failed inquiries are retried every 5 minutes by a Supabase `pg_cron` job named `hubspot-sync-retry`.
- Check it exists: SQL Editor -> `select jobname, schedule, active from cron.job;`
- Check recent runs: `select status, start_time from cron.job_run_details order by start_time desc limit 5;`
- If missing, run the `cron.schedule(...)` statement from step 6 of `docs/MIGRATING.md`.
- It needs the extensions `pg_cron` and `pg_net` (Supabase -> Database -> Extensions).
- It stops working if `CRON_SECRET` is changed without updating the job. Change both together.

## Quarterly checklist (5 minutes)
- [ ] Submit one fictional test inquiry (use an `example.com` email); confirm a contact and note appear in HubSpot.
- [ ] Dashboard card reads Healthy.
- [ ] `cron.job` shows `hubspot-sync-retry` active.
- [ ] Alert channel still receives messages (set the webhook to a test channel and trigger a failure if unsure).
- [ ] HubSpot key still valid (the test inquiry proves it).
- [ ] Delete test contacts in HubSpot afterwards.
