# Setting up 3XMAG on a Supabase project (new, existing, or the client's own)

Use this to set up a fresh environment, to upgrade the current project to the HubSpot webhook pipeline, or to move to a
client's own Supabase account. Allow about 45-60 minutes. Run commands in **cmd** or Git Bash if PowerShell blocks `npx`
(see "Windows tips"). Replace every `UPPER-CASE` placeholder with the real value (no angle brackets).

## How the pipeline works (30 seconds)
```
Visitor submits the form
  1. the file (if any) is uploaded to the public bucket  inquiry-files  under a random UUID name
  2. the inquiry row is saved in  inquiries  (it keeps the file path and the permanent link)
Supabase Database Webhook  ->  Edge Function  sync-hubspot
  INSERT  (the full CRM handover flow, each HubSpot id saved as soon as it exists so a retry never duplicates)
          1. contact   matched by email; an existing contact is only FILLED where blank, lifecycle stage/owner never touched
          2. company   matched by a reliable domain only, associated with the contact (created only if you allow it)
          3. note      exactly one per inquiry: message, time, page, campaign, project details, file link
          4. task      one follow-up, only if owner + due-date policy + permission are configured, else queued on the dashboard
  UPDATE  pushes changed fields to the contact
  DELETE  deletes the file, the note, the task and the contact (if the website created it and no other inquiry uses it)
HubSpot contact deleted  ->  (optional) Edge Function  hubspot-webhook  ->  deletes the inquiry rows and files
Every 5 minutes a schedule retries what failed (backoff 5 min doubling to 6 h, 5 tries, then "needs attention" + one alert)
```

## What you need before starting
- A Supabase project (supabase.com -> New project). Save the database password.
- The project's **URL**, **anon key** and **service_role key** (Project Settings -> API).
- A HubSpot **Service Key** (or private-app token) with these scopes and nothing else: `crm.objects.contacts.read`, `crm.objects.contacts.write`
  and `crm.objects.companies.read` (add `crm.objects.companies.write` only if you set `HUBSPOT_CREATE_COMPANIES=true`). Notes and tasks need no extra scope.
- Node.js 20+ and this repository.

## Steps

### 1. Create the database
Supabase Dashboard -> **SQL Editor**. Paste and run each file in `supabase/sql/`, in order:

| File | What it does |
|---|---|
| `1_setup.sql` | Creates the tables, security rules and file stores. Safe to run again. |
| `2_starter_content.sql` | Loads the four categories and the three projects with their case studies. Never overwrites. |
| `3_hubspot_connection.sql` | Connects HubSpot sync (step 7). Run it after deploying the function. Replace its three placeholders first. |
| `4_import_from_hubspot.sql` | **Optional.** Copies contacts that someone adds by hand in HubSpot into Supabase (read only; starts with a dry run). Needs a Vault secret named `hubspot` that holds the HubSpot token. |

Internal tools for the original developers (database reset, a one-off table rename, backup look-ups) are in `supabase/sql/archive/`.
A client setting up a new project does not need them.

### 2. Turn OFF public sign-ups  (required)
Dashboard -> Authentication -> Sign In / Providers -> **Email** -> switch off **Allow new users to sign up**.
If this is left on, anyone can register and gets admin write access.

### 3. Create the admin users
Double-click `scripts\create-admin.cmd` (or run `npm run create-admin`). It asks for the email, the service role key and a
password (min 12 characters); the key and password are hidden and never saved. Run it again to reset a password.
Never put the service role key in `.env` or in git: it bypasses all security.

You can also add a user in the dashboard: **Authentication -> Users -> Add user -> Create new user**, with *Auto Confirm
User* on. To remove an admin, delete the user there. Sign in at `/admin`.

### 4. Point the website at the project
Copy `.env.example` to `.env` and set `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY`.
For production hosting, set the same two variables in the host's environment settings.

### 5. Nothing to create in HubSpot
No custom property is needed. The uploaded file's permanent link is written into the inquiry's **note** on the contact (and company).

### 6. Deploy the functions and set their secrets
```cmd
npx supabase login
npx supabase link --project-ref YOUR-REF
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
npx supabase secrets set HUBSPOT_ACCESS_TOKEN=your-hubspot-token WEBHOOK_SECRET=the-64-characters-just-printed
npx supabase functions deploy sync-hubspot
```
Optional behaviour (set only what you want; all are listed in the reference table below):
```cmd
npx supabase secrets set HUBSPOT_CONTACT_OWNER_ID=owner-id HUBSPOT_CREATE_COMPANIES=true
npx supabase secrets set HUBSPOT_TASKS_ENABLED=true HUBSPOT_TASK_OWNER_ID=owner-id HUBSPOT_TASK_DUE_DAYS=2
npx supabase secrets set ALERT_WEBHOOK_URL=https://your-chat-incoming-webhook-url
```
Without the three task settings no task is created: the follow-up is **queued** and counted on the dashboard (it is never silently lost).
Keep the 64-character value in a password manager: you paste it into the webhook in step 7. (A project that already holds the secret
`HUBSPOT_SERVICE_KEY` does not need `HUBSPOT_ACCESS_TOKEN`: the function falls back to it.)
`npm install -g supabase` is not supported; always use `npx supabase ...`.

### 7. Connect the Database Webhook and the retry schedule
**Easiest (does both): SQL Editor -> open `supabase/sql/3_hubspot_connection.sql`**, replace its three placeholders
(project URL, anon key, the webhook secret) and run it. It creates the webhook trigger on `contact_inquiries` (INSERT, UPDATE, DELETE) and
the 5-minute retry. Do not commit the file with real values.

**Or click it in the dashboard:** Database -> **Webhooks** -> **Create a new hook**
- Name `sync_hubspot`, Table `contact_inquiries`, Events: **Insert**, **Update**, **Delete**
- Type: **Supabase Edge Functions**, Function `sync-hubspot`, Method `POST`
- HTTP Headers: add `x-webhook-secret` with the value from step 6 (the Authorization header is added for you)
- Confirm, then still run the retry part of that file (step 3 inside it).

The `x-webhook-secret` header is required: without it anyone holding your public key could call the function and forge events.

### 8. (Optional) Deletions that start in HubSpot
Makes a contact deleted in HubSpot also remove that person's inquiries and files from Supabase. It needs a HubSpot **developer app** (service keys cannot receive webhooks).
1. developers.hubspot.com -> create (or open) a developer account -> **Apps** -> **Create app** (menu names vary slightly by HubSpot version).
2. **Auth** tab: add the scope `crm.objects.contacts.read`. Copy the **Client secret**.
3. **Webhooks** tab: Target URL `https://YOUR-REF.supabase.co/functions/v1/hubspot-webhook` -> **Create subscription** -> Object **Contacts**, Event **Deleted** (and optionally *Privacy deletion*) -> activate it.
4. Install the app on your HubSpot account (Auth tab -> install URL).
5. Back in the terminal:
```cmd
npx supabase secrets set HUBSPOT_CLIENT_SECRET=the-client-secret
npx supabase functions deploy hubspot-webhook --no-verify-jwt
```
`--no-verify-jwt` is required (HubSpot cannot send a Supabase login); the HubSpot signature, checked on every request, is the protection.

### 9. Verify
```cmd
set SUPABASE_SERVICE_ROLE_KEY=your-service-role-key
set HUBSPOT_ACCESS_TOKEN=your-hubspot-token
node scripts/verify-setup.mjs
node scripts/hubspot-check.mjs
```
Every line should say PASS (WARN/INFO lines tell you what is still to do). Then submit one fictional inquiry (`test@example.com`,
with a small KML file) on the website and confirm: the row is in `contact_inquiries` with `sync_status = synced`, the contact is in HubSpot
the contact has one **note** with the file link, and the link opens the file.

### 10. Move existing content (only if the old project has real data)
Map entries, categories, website text and photos (stored inside the content rows), the edit history and the `site-images` files move with one tool:

```cmd
set SOURCE_SUPABASE_URL=https://OLD-REF.supabase.co
set SOURCE_SUPABASE_SERVICE_ROLE_KEY=old-project-service-key
node scripts/content-transfer.mjs export

set TARGET_SUPABASE_URL=https://NEW-REF.supabase.co
set TARGET_SUPABASE_SERVICE_ROLE_KEY=new-project-service-key
node scripts/content-transfer.mjs import content-export\YYYYMMDD-HHMMSS
node scripts/content-transfer.mjs import content-export\YYYYMMDD-HHMMSS --apply
```
The import without `--apply` is a dry run. With `--apply` it asks you to type the new project's host name first. It only inserts or updates (never deletes), is safe to repeat, rewrites image links to the new project, and checks the row counts afterwards.
Inquiries are deliberately not exported (they hold personal data and live on in HubSpot). The export folder holds project records that are not public: keep it private (it is git-ignored).

## Secrets and variables reference

| Name | Where it is set | Required | What it is for | Where to get it |
|---|---|---|---|---|
| `VITE_SUPABASE_URL` | `.env` / hosting env | yes | Website -> database | Supabase -> Project Settings -> API |
| `VITE_SUPABASE_ANON_KEY` | `.env` / hosting env | yes | Public (limited by security rules) | same page |
| `SUPABASE_SERVICE_ROLE_KEY` | your terminal only, never saved | for scripts | Creating admins, verify-setup | same page. Full access: guard it |
| `HUBSPOT_ACCESS_TOKEN` (or `HUBSPOT_SERVICE_KEY`) | `supabase secrets` | yes | Sync to HubSpot (contacts read + write) | HubSpot -> Settings -> Integrations -> Service Keys |
| `WEBHOOK_SECRET` | `supabase secrets` + the webhook header + Vault | yes | Proves a call to `sync-hubspot` came from your database | generate (step 6) |
| `HUBSPOT_CLIENT_SECRET` | `supabase secrets` | only for step 8 | Verifies HubSpot's deletion webhooks | your HubSpot developer app -> Auth |
| `HUBSPOT_LIFECYCLE_STAGE` | `supabase secrets` | no (default `lead`) | Stage for brand-new contacts only | HubSpot lifecycle stage value |
| `HUBSPOT_CONTACT_OWNER_ID` | `supabase secrets` | no | Owner for brand-new contacts | HubSpot owner id (not the user id) |
| `HUBSPOT_CREATE_COMPANIES` | `supabase secrets` | no (default off) | `true` = create a company when a reliable domain matches none (needs companies.write) | `true` / unset |
| `HUBSPOT_TASKS_ENABLED`, `HUBSPOT_TASK_OWNER_ID`, `HUBSPOT_TASK_DUE_DAYS` | `supabase secrets` | no | All three needed for the follow-up task (due 10:00 Toronto time, N days after submission); otherwise it is queued | owner id: HubSpot owner, not user |
| `HUBSPOT_MAX_ATTEMPTS` | `supabase secrets` | no (default 5) | Automatic tries before "needs attention" | number |
| `ALERT_WEBHOOK_URL` | `supabase secrets` | no | One alert per inquiry that needs a person (id + reason only, no personal data) | Slack / Teams / Chat incoming webhook |
| `HUBSPOT_DELETE_EXISTING_CONTACTS` | `supabase secrets` | no (default off) | `true` = deleting an inquiry may delete a HubSpot contact that existed before the website | `true` / unset |
| `HUBSPOT_DELETE_FROM_SUPABASE` | `supabase secrets` | no (default off) | `true` = a contact deleted in HubSpot also deletes its inquiry and uploaded file in Supabase, after the waiting period below | `true` / unset |
| `HUBSPOT_DELETE_GRACE_HOURS` | `supabase secrets` | no (default 24) | How long a contact must stay missing in HubSpot before its inquiry is deleted (the time to restore a mistake) | number |
| `HUBSPOT_WEBHOOK_URL` | `supabase secrets` | no | Only if HubSpot calls a custom domain for `hubspot-webhook` | the exact URL you gave HubSpot |

## Windows tips
- PowerShell may say "running scripts is disabled": use **cmd**, or run `npx.cmd`, or once run
  `Set-ExecutionPolicy -Scope CurrentUser -ExecutionPolicy RemoteSigned`.
- Never paste `<angle brackets>` from examples: replace the whole placeholder.

## If the client wants a non-Supabase database
That is a larger project, not a configuration change. The app also relies on Supabase for the REST API, file storage, the Edge Function
runtime, database webhooks, the scheduler and Auth. The code is organised so the website side lives in a few small modules
(`src/lib/auth.js`, `src/lib/repositories/`, `src/lib/backends/`) and the sync logic in two plain-TypeScript files
(`supabase/functions/*/core.ts`) that contain no platform code.
