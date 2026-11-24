# Moving 3XMAG to a new Supabase project

Use this to set up a fresh environment (a client's own Supabase account, a staging copy, or disaster recovery).
Allow about 30-45 minutes. Run commands in **cmd** or Git Bash if PowerShell blocks `npx` (see "Windows tips").

HubSpot is independent of Supabase: nothing about the CRM changes when the database moves.

## What you need before starting
- A new Supabase project (supabase.com -> New project). Save the database password.
- The project's **URL**, **anon key** and **service_role key** (Project Settings -> API).
- A HubSpot Service Key (contacts + companies, read/write; nothing else).
- Node.js 20+ and this repository.

## Steps

### 1. Create the schema
Dashboard -> SQL Editor -> paste and run **`supabase/migrations/20261201000000_baseline.sql`** once.
It creates all tables, security rules, functions, storage buckets and realtime settings.
(Files in `supabase/archive/` are history only. Do not run them.)

### 2. Turn OFF public sign-ups  (required)
Dashboard -> Authentication -> Sign In / Providers -> **Email** -> switch off **Allow new users to sign up**.
If this is left on, anyone can register and gets admin write access.

### 3. Create the admin users
```cmd
set SUPABASE_URL=https://YOUR-REF.supabase.co
set SUPABASE_SERVICE_ROLE_KEY=your-service-role-key
node scripts/create-admin.mjs admin@client.com
```
It asks for a password (min 12 characters, hidden). Re-run the same command to reset a password.
Never put the service-role key in `.env` or in git: it bypasses all security.

### 4. Point the website at the new project
Copy `.env.example` to `.env` and set `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY`.
For production hosting, set the same two variables in the host's environment settings.

### 5. Deploy the sync function and set its secrets
```cmd
npx supabase login
npx supabase link --project-ref YOUR-REF
npx supabase functions deploy hubspot-sync --use-api
npx supabase secrets set HUBSPOT_SERVICE_KEY=your-hubspot-key CRON_SECRET=64-random-characters
```
Generate the cron secret with: `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"`
and store it in a password manager. Optional settings are in the table below.

### 6. Schedule the retry job
SQL Editor (enable the `pg_cron` and `pg_net` extensions first under Database -> Extensions). Replace the three placeholders:
```sql
select cron.schedule('hubspot-sync-retry', '*/5 * * * *', $$
  select net.http_post(
    url := 'https://YOUR-REF.supabase.co/functions/v1/hubspot-sync',
    headers := jsonb_build_object('Content-Type','application/json',
                                  'Authorization','Bearer YOUR-ANON-KEY',
                                  'x-cron-secret','YOUR-CRON-SECRET'),
    body := '{"retryDue": true}'::jsonb);
$$);
```

### 7. Verify
```cmd
set SUPABASE_SERVICE_ROLE_KEY=your-service-role-key
set HUBSPOT_SERVICE_KEY=your-hubspot-key
node scripts/verify-setup.mjs
```
Every line should say PASS. Fix any FAIL (the message says what to do), then submit one fictional inquiry
(`test@example.com`) through the website and confirm the contact and note appear in HubSpot.
Finally sign in at `/admin` and check the HubSpot Sync card reads Healthy.

### 8. Move existing content (only if the old project has real data)
Map entries, categories and edited website content are stored in the database. Export them from the old project
(Dashboard -> Table Editor -> each table -> Export CSV, or `npx supabase db dump --data-only`) and import into the new one.
Files in the `site-images` bucket must be copied separately (Dashboard -> Storage -> download / upload).
Inquiry history lives in HubSpot; it does not need to be moved.

## Secrets and variables reference

| Name | Where it is set | Required | What it is for | Where to get it |
|---|---|---|---|---|
| `VITE_SUPABASE_URL` | `.env` / hosting env | yes | Website -> database | Supabase -> Project Settings -> API |
| `VITE_SUPABASE_ANON_KEY` | `.env` / hosting env | yes | Public (limited by security rules) | same page |
| `SUPABASE_SERVICE_ROLE_KEY` | your terminal only, never saved | for scripts | Creating admins, verify-setup | same page. Full access: guard it |
| `HUBSPOT_SERVICE_KEY` | `supabase secrets` | yes | Sync to HubSpot | HubSpot -> Settings -> Integrations -> Service Keys |
| `CRON_SECRET` | `supabase secrets` + the cron job | yes | Authorises retries / re-drives | generate (step 5) |
| `HUBSPOT_LIFECYCLE_STAGE` | `supabase secrets` | no (default `lead`) | Stage for brand-new contacts only | HubSpot lifecycle stage value |
| `HUBSPOT_CONTACT_OWNER_ID` | `supabase secrets` | no | Owner for new contacts | HubSpot owner id (not the user id) |
| `HUBSPOT_CREATE_COMPANIES` | `supabase secrets` | no (default off) | Create a company when a domain has no match | `true` / unset |
| `HUBSPOT_TASKS_ENABLED`, `HUBSPOT_TASK_OWNER_ID`, `HUBSPOT_TASK_DUE_DAYS` | `supabase secrets` | no | Auto follow-up tasks (all three needed) | owner id + days |
| `HUBSPOT_MAX_ATTEMPTS` | `supabase secrets` | no (default 5) | Retries before "needs attention" | number |
| `ALERT_WEBHOOK_URL` | `supabase secrets` | no | Chat alert when a sync needs attention | Slack incoming webhook |

## Windows tips
- PowerShell may say "running scripts is disabled": use **cmd**, or run `npx.cmd`, or once run
  `Set-Executionpolicy -Scope CurrentUser -ExecutionPolicy RemoteSigned`.
- Never paste `<angle brackets>` from examples: replace the whole placeholder.
- `npm install -g supabase` is not supported; always use `npx supabase ...`.

## If the client wants a non-Supabase database
That is a larger project, not a configuration change. The app also relies on Supabase for the REST API, file storage,
the Edge Function runtime, the scheduler and Auth. The code is organised so those live in a few small modules
(`src/lib/auth.js`, `src/lib/inquiryRepository.js`, `src/lib/supabaseService.js`, `supabase/functions/hubspot-sync/`).
