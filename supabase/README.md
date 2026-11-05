# 3XMAG – Supabase database (Phase 1)

There was no `supabase/` folder before this phase, so no migration convention existed. These are plain,
timestamped SQL files in the Supabase CLI layout (`supabase/migrations/`). **They are not applied yet:
you run them** (steps below). Nothing here touches existing tables destructively: only columns, tables,
policies, triggers, views and buckets are added; two old `inquiries` policies and one old insert policy are
replaced (see "What changes for the existing wizard").

## Prerequisite

`supabase-schema.sql` (repo root) must already be applied: it creates `inquiries`, the table every migration extends.
(You confirmed the live database matches that file.)

## Files and order

Run in this order (filename order):

| # | File | What it does |
|---|---|---|
| 01 | `20261102120100_admin_users_and_helpers.sql` | `admin_users`, `is_active_admin()`, `has_role()`, last-super-admin guard, RLS |
| 02 | `20261102120200_inquiries_notes.sql` | `inquiries`: `assignee_id`, `updated_at`, status normaliser, id collision fix, new RLS, column-level anon insert; `inquiry_notes` |
| 03 | `20261102120300_projects_clients_files.sql` | `projects`, `client_profiles`, `client_projects`, `project_files`, client helpers, views `public_map_projects`, `client_project_view`, `admin_project_options` |
| 04 | `20261102120400_content.sql` | `site_content`, `seo_settings`, `content_revisions`, `case_studies`, `site_images`, `publish_content()`, `publish_seo()`, public views |
| 04b | `20261102120450_seed.sql` | Seed: 7 map projects, 2 case studies, 264 `site_content` keys, 12 SEO pages. **No users, no passwords.** Runs before audit triggers on purpose |
| 05 | `20261102120500_audit_log.sql` | `audit_log` (append-only) + triggers on the 8 audited tables |
| 06 | `20261102120600_storage.sql` | Buckets `site-images` (public read) and `project-files` (private) + storage policies |

### Option A – SQL Editor (no CLI needed)
Supabase Dashboard → SQL Editor → New query → paste each file in the order above → Run.
Each file is idempotent (`if not exists` / `drop ... if exists` / `on conflict do nothing`), so re-running is safe.

### Option B – Supabase CLI
```powershell
# one-time, from the repo root (creates supabase/config.toml, keeps existing migrations)
npx supabase init
npx supabase login
npx supabase link --project-ref <YOUR_PROJECT_REF>
npx supabase db push
```
`db push` applies only migrations the remote has not seen. (The CLI is not installed in this repo; `npx` fetches it.)

## Create the first super admin (once)

Nothing in the seed creates a user. After running all migrations:

1. Dashboard → **Authentication → Users → Add user → Create new user**. Enter your email and a strong password and
   tick **Auto Confirm User**.
2. Dashboard → **SQL Editor**, run (replace the email):
   ```sql
   insert into public.admin_users (user_id, email, role, active)
   select id, email, 'super_admin', true
   from auth.users
   where email = 'you@example.com';
   ```
3. Dashboard → **Authentication → Providers → Email**: turn **off "Allow new users to sign up"**. Clients and staff are
   invited by an admin (Edge Function), never self-registered.

Further admins and clients are created from the portal (Phases 3 and 5) through Edge Functions.

## Design decisions (all approved or defaults you accepted)

- **Roles:** `has_role('x')` is true for role `x` *or* `super_admin`. `has_role('super_admin')` is true only for super admins.
- **Project manager:** inquiries (read/update), notes (read/add), projects, clients, client links, files, map.
  Only super admins delete inquiries and edit/delete notes.
- **Editor:** `site_content` (draft column only), `seo_settings` (draft only), `case_studies`, `site_images`.
  Published values and `content_revisions` can only be written by `publish_content()` / `publish_seo()`.
- **Clients:** read `client_project_view` (no `private_details`) and READY files of linked projects. They have no
  policy on `projects`, `inquiry_notes`, or `inquiries`. A "disabled" client (`client_profiles.disabled`) sees nothing.
- **Public:** can insert inquiries, read `public_map_projects`, `public_site_content`, `public_seo_settings`,
  and published `case_studies`. `private_details` is not in any public view, and the base `projects` table has no public policy.
- **Statuses:** canonical `new, in_review, quoted, won, lost`. Legacy mapping: `New`→`new`, `Under Review`→`in_review`,
  `Contacted`→`in_review`, `Closed`→`lost`.
- **Audit:** written by trigger from the caller's JWT. Nobody has INSERT/UPDATE/DELETE/TRUNCATE privileges on the table
  and triggers block UPDATE/DELETE/TRUNCATE for every role. Only super admins read. Changes by Edge Functions using the
  service role have a NULL actor; `admin_users.invited_by` / `client_profiles.invited_by` record who invited.
- **`site_content` seed values are NULL.** NULL means "use the hardcoded text/image in the component", so the public site is
  identical until something is published. Phase 4 adds the content manifest the editor uses to show the current text.

## What changes for the existing wizard (behaviour preserved)

- Still inserts the same 16 columns, still sends status `'New'`. A trigger stores `'new'`, forces `submission_date = now()`,
  and ignores `assignee_id`.
- **Collision fix:** the id is assigned by the database (`INQ-<year>-<sequence>`, starting above the highest existing suffix).
- The old policies "Allow authenticated select" and "Allow authenticated update" are **dropped** (they would have let every
  future client account read all inquiries). "Allow public insert" is replaced by one policy for `anon` **and** `authenticated`
  so the wizard keeps working if an admin/client session is still stored in the same browser.
- **Known follow-up:** the wizard's success screen prints the id it generated itself (`INQ-<year>-001`-style), which can differ
  from the stored id. Aligning them needs a 2-line change in `AppContext.jsx` / `Contact.jsx` (stop sending an id; show the
  returned one). Not done, because the wizard is out of scope unless you approve it.

## Edge Functions (later phases): code and commands

You asked for code plus commands rather than deploying yourself. Functions are added in later phases under
`supabase/functions/`:

| Phase | Function | Purpose |
|---|---|---|
| 3 | `invite-client` | Invite/resend/disable client accounts (service role, server side only) |
| 5 | `admin-users` | Invite admins, change role, deactivate |
| 6 | `zip-project` | Build ZIPs of READY files from signed URLs |

Each phase will include the exact commands, which will look like:
```powershell
npx supabase functions deploy invite-client
npx supabase secrets set SITE_URL=https://your-domain
```
The service-role key is available to Edge Functions as a built-in secret and is **never** placed in a `VITE_` variable
or shipped to the browser.

## Testing

See [`RLS_TEST_CHECKLIST.md`](./RLS_TEST_CHECKLIST.md).

> These migrations were reviewed by hand but **not executed**: there is no local Postgres in this environment.
> Run the checklist after applying them, and tell me about any error so I can fix it before Phase 2.

