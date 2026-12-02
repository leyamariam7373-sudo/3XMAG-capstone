# HubSpot sync runbook

For whoever maintains the 3XMAG website. No coding needed for most of this.

## How it works in one paragraph
A visitor submits the form. The website uploads their file (if any) to the public bucket `inquiry-files` under a random UUID name, then
saves the inquiry in Supabase (table `contact_inquiries`). A **Database Webhook** then calls the Edge Function `sync-hubspot`, which creates a
HubSpot contact (or reuses the one with the same email), links a company by domain, adds one note, and creates the follow-up task when
configured, saving each HubSpot id on the row as it goes. **A HubSpot outage cannot lose an inquiry:** it is already saved, and a
schedule retries failures with growing delays (5 min, 10, 20 ... up to 6 h, at most 5 times) before asking for a person.

## What is in HubSpot for each contact
HubSpot **contact properties**: first and last name, email, phone, company, job title, website, a **Message** (the visitor's notes
followed by a "Project details" block: industry, project type, location, timeline, budget, services, preferred
contact method), (the permanent link to the uploaded file is in the inquiry's note). New contacts also get the lifecycle stage
`lead` and, if configured, an owner. Each inquiry also gets **one note** on the contact (and the company): message, submission time, page, campaign, project details and the
file link. A person who submits twice has **one** contact and **two** notes. A **company** is linked only when the form's website is a
reliable domain that matches exactly one HubSpot company (webmail domains and email domains are never used). A **follow-up task** is
created only when owner, due-date policy and permission are configured; otherwise it is **queued**. **No deals are ever created, no email
is sent, and nobody is enrolled in marketing.**

## Where to look first: the admin dashboard
Admin -> Dashboard -> **HubSpot Sync** card.

| Card says | Meaning | What to do |
|---|---|---|
| Healthy | Every inquiry is synced or only minutes old | Nothing |
| Needs attention + "N inquiries failed or need attention" | Some inquiries failed (a retry is scheduled) or ran out of tries | See "An inquiry is not in HubSpot" |
| Needs attention + "N not synced after 15 minutes" | The webhook or the retry is not running | Check the webhook and cron (below) |
| Amber line "N follow-ups queued" | Inquiries synced, but no HubSpot task was created (no owner, due policy or task permission) | Configure the task settings, or follow up by hand; see "Queued follow-ups" |
| Unavailable | The dashboard cannot read Supabase | Check Supabase status and the app's env vars |

## An inquiry is not in HubSpot
In Supabase -> Table Editor -> `contact_inquiries`, look at `sync_status` (`pending`, `processing`, `synced`, `failed`, `requires_attention`), `sync_attempts`,
`next_retry_at` and `sync_error` (never contains an email). `failed` retries by itself; `requires_attention` does not. Work down this list:
1. **Function logs:** Dashboard -> Edge Functions -> `sync-hubspot` -> Logs. A line `sync_failed` with an error tells you why (the logs never contain emails).
2. **Common causes**
   - `forbidden` / nothing in the logs at all: the webhook is not connected, or its `x-webhook-secret` header differs from the secret `WEBHOOK_SECRET`. Re-run `supabase/sql/3_hubspot_connection.sql` with the right value.
   - HubSpot **401**: the token was regenerated or is wrong. See "Replace the HubSpot token".
   - HubSpot **403** on contacts: the token lacks `crm.objects.contacts.read` / `write`. On companies: add `crm.objects.companies.read` (and `write` if companies are created). A 403 on **tasks** is not an error: the follow-up is queued.
   - HubSpot **429** or **5xx**: HubSpot is busy or down; the retry completes it when HubSpot is back (growing delays).
3. **Re-run one inquiry that needs attention** (after fixing the cause), SQL Editor:
   `update public.contact_inquiries set sync_status = 'pending', sync_attempts = 0, sync_error = null, alerted_at = null where id = 'THE-INQUIRY-ID';`
   The next 5-minute retry (about 2 minutes after the row is `pending`) processes it. The sync is safe to repeat: ids already saved on the row
   (contact, company, note, task) are reused, so nothing is created twice.
4. **Retry now:** wait up to 5 minutes, or run the "prove the retry wiring" lines at the end of `supabase/sql/3_hubspot_connection.sql`.
5. A `processing` row older than 10 minutes was a crashed run: the retry takes it over automatically.

### Queued follow-ups
`followup_status = 'queued'` means the inquiry synced but no task exists. Set `HUBSPOT_TASKS_ENABLED`, `HUBSPOT_TASK_OWNER_ID` and
`HUBSPOT_TASK_DUE_DAYS` (docs/MIGRATING.md step 6), then for each queued row set `sync_status = 'pending'`, `sync_attempts = 0` as in step 3: the
note and contact are reused and only the task is added.

## What happens when something is deleted
| You delete... | In... | Effect |
|---|---|---|
| An **inquiry row** | Supabase | The uploaded file, the HubSpot **note** and the **task** are deleted. The HubSpot contact is deleted **only if the website created it and no other inquiry uses it**. A contact that already existed in HubSpot (for example an existing customer who also used the form) is **kept**. |
| A **contact** | HubSpot | If the secret `HUBSPOT_DELETE_FROM_SUPABASE=true` is set (or the optional `hubspot-webhook` is set up): that contact's inquiries and files are deleted from Supabase. Otherwise nothing happens in Supabase. With the secret, the check runs with the 5-minute retry: the contact is first only marked as missing, and its inquiry and file are deleted after `HUBSPOT_DELETE_GRACE_HOURS` (default 24). A contact restored from HubSpot's recycle bin is cleared; a merged contact is re-linked; at most 5 are deleted per run; if HubSpot cannot be checked nothing changes. |
| Several inquiries from one person | Supabase | The contact goes only when the **last** of them is deleted. |

Notes
- To remove a person completely on request: delete their inquiry rows in Supabase (Table Editor or SQL). The webhook removes their files and, if the website created it, the HubSpot contact. If the person was already a HubSpot customer, delete the contact in HubSpot yourself.
- HubSpot keeps normally deleted contacts in a **recycle bin for up to 90 days** (with their data) before purging them. The website does not blank personal data first. If a regulator needs proof of immediate removal, use HubSpot's own permanent-delete tool.
- Uploaded files are reachable by **anyone who has the link** (that is how HubSpot staff open them later). The link cannot be guessed, but anyone you forward it to can open it. Deleting the inquiry deletes the file.
- Setting the secret `HUBSPOT_DELETE_EXISTING_CONTACTS=true` makes deletion also remove contacts that existed in HubSpot first. Use it only if that is truly what you want.

## Contacts added by hand in HubSpot (optional, HubSpot to Supabase)

The website sends inquiries to HubSpot (Supabase first, then HubSpot). `supabase/sql/4_import_from_hubspot.sql` adds the other
direction for ONE case: contacts a person adds by hand in HubSpot are copied into `contact_inquiries`, marked
`source = 'hubspot'`. It uses Supabase's read-only HubSpot Wrapper, so nothing is written to HubSpot.

- Only name, email, phone, job title and company are copied. Marketing consent is never copied.
- Rows marked `hubspot` are ignored by the sync function, so nothing is sent back, and the website never deletes such a contact.
- It starts with a DRY RUN that saves nothing and shows masked emails. Nothing runs by itself until you schedule it.
- The HubSpot token for the Wrapper is kept in Vault under the name `hubspot`; it is never written in a file or in git.
- The `hubspot` schema stays private (not in "Exposed schemas"). Do not put its foreign tables in materialized views.

## Replace the HubSpot token
Regenerating or deleting the key in HubSpot **stops the sync immediately** (inquiries stay saved and unlinked).
1. HubSpot -> Settings -> Integrations -> Service Keys (or Private Apps) -> create or regenerate. Scopes: contacts read + write, companies read (+ write only if companies are created). Nothing else.
2. `npx supabase secrets set HUBSPOT_ACCESS_TOKEN=the-new-token` (no redeploy needed). If the project still uses the older `HUBSPOT_SERVICE_KEY` secret, set that one instead or as well.
3. The 5-minute retry completes everything that was waiting. Rows already at `requires_attention` need step 3 above.
Tokens are never in the website code or in git. If one is ever pasted somewhere public, regenerate it.

## Replace the webhook secret
The secret lives in three places that must match: the function secret `WEBHOOK_SECRET`, the webhook's `x-webhook-secret` header, and
Vault (used by the retry). Generate a new value, run `npx supabase secrets set WEBHOOK_SECRET=...`, then re-run
`supabase/sql/3_hubspot_connection.sql` with the same value.

## Quarterly checklist (5 minutes)
- [ ] Submit one fictional test inquiry (use an `@example.com` email and a tiny KML file); confirm the HubSpot contact appears with a note and a working file link in the note.
- [ ] Delete that test inquiry in Supabase; confirm the contact (if created by the website), note, task and file disappear.
- [ ] Dashboard card reads Healthy.
- [ ] `select jobname, schedule, active from cron.job;` shows `sync-hubspot-retry` active.
- [ ] The HubSpot token still works (the test inquiry proves it).
- [ ] `node scripts/verify-setup.mjs` shows no FAIL.
