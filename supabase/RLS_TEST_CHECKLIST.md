# RLS test checklist (per role)

Run after applying all migrations. Everything below can be done in the **Supabase SQL Editor** inside a
transaction that you roll back, so no data is left behind.

## 0. Test accounts

Create 4 users in Authentication → Users (Auto Confirm), then register them:

```sql
-- replace the emails with your own test accounts
insert into public.admin_users (user_id, email, role) select id, email, 'super_admin'     from auth.users where email = 'sa@test.local';
insert into public.admin_users (user_id, email, role) select id, email, 'project_manager' from auth.users where email = 'pm@test.local';
insert into public.admin_users (user_id, email, role) select id, email, 'editor'          from auth.users where email = 'ed@test.local';
-- client: link to ONE project
insert into public.client_profiles (user_id, email) select id, email from auth.users where email = 'client@test.local';
insert into public.client_projects (user_id, project_id)
select id, 'a0000000-0000-4000-8000-000000000001' from auth.users where email = 'client@test.local';
```

## How to act as a role in the SQL Editor

Set the claims first (while you can still read `auth.users`), then switch role. End with `rollback`.

```sql
begin;
select set_config('request.jwt.claims',
  json_build_object('sub', (select id from auth.users where email = 'pm@test.local'),
                    'role', 'authenticated', 'email', 'pm@test.local')::text, true);
set local role authenticated;

-- ... statements to test ...

rollback;
```
For anonymous: `select set_config('request.jwt.claims', '{"role":"anon"}', true); set local role anon;`

## 1. Anonymous (visitor)

| Check | Expected |
|---|---|
| `insert into inquiries (...)` with the wizard's 16 columns, status `'New'` | succeeds; stored status = `new`; id = `INQ-<year>-NNN`; two inserts in a row get different ids |
| Same insert including `assignee_id` or `updated_at` | `permission denied` (column not granted) |
| `select * from inquiries`, `inquiry_notes`, `projects`, `client_projects`, `project_files`, `admin_users`, `audit_log`, `site_content`, `content_revisions`, `site_images` | `permission denied` |
| `select * from public_map_projects` | 7 seeded rows |
| `select private_details from public_map_projects` | error: column does not exist |
| `select * from public_site_content`, `public_seo_settings` | succeeds (empty until something is published) |
| `select * from case_studies` | only rows with `published = true` |
| `select draft_value from site_content` | `permission denied` |
| `insert/update/delete` on `projects` or via `public_map_projects` | `permission denied` |
| Storage: list/read `project-files` | denied |

## 2. Client (linked to project 1 only)

| Check | Expected |
|---|---|
| `select * from client_project_view` | exactly project 1; no `private_details` column |
| `select * from projects` | `permission denied` / 0 rows |
| `select * from project_files` | only `is_ready = true` files of project 1 |
| `select * from client_projects` | only their own link(s) |
| `select * from inquiries`, `inquiry_notes`, `audit_log`, `admin_users`, `site_content` | denied / 0 rows |
| Storage `project-files`: create a signed URL for a ready file of project 1 | works |
| Same for a not-ready file, or a file of another project | denied |
| After `update client_profiles set disabled = true ...` (as PM): `select * from client_project_view` | 0 rows |
| `insert into inquiries (...)` (wizard while signed in) | succeeds |

## 3. Editor

| Check | Expected |
|---|---|
| `select * from site_content`, `seo_settings`, `content_revisions`, `site_images`, `case_studies` | allowed |
| `update site_content set draft_value = 'x' where key = 'home.hero.est'` | allowed |
| `update site_content set published_value = 'x' ...` | `permission denied for table` (column not granted) |
| `select publish_content(array['home.hero.est'])` | returns 1; a `content_revisions` row exists; `published_value` updated |
| `insert into content_revisions ...` | `permission denied` |
| Create / edit / delete a case study | allowed |
| Delete a `site_images` row whose path is referenced in `site_content` or `case_studies.images` | error "is in use" |
| `select * from projects`, `inquiries`, `client_projects`, `project_files`, `audit_log` | denied / 0 rows |
| `select * from admin_users` | only their own row |
| `select * from admin_project_options` | works (id, title, status only) |

## 4. Project manager

| Check | Expected |
|---|---|
| `select`/`update` on `inquiries` | allowed (set status to `quoted`; `'Quoted'` is normalised to `quoted`) |
| `delete from inquiries` | 0 rows deleted (super admin only) |
| `insert into inquiry_notes (inquiry_id, body)` | allowed; `author_id`/`author_email` forced to the caller even if you pass others |
| `update`/`delete` on `inquiry_notes` | 0 rows (super admin only) |
| CRUD on `projects`, `client_profiles`, `client_projects`, `project_files` | allowed |
| `update projects set show_on_map = true` while `lat` is null | constraint error `projects_map_requires_coords` |
| `update projects set pin_color = 'red'` | check-constraint error (needs `#rrggbb`) |
| Storage `project-files`: upload / read / delete | allowed |
| `select * from site_content`, `seo_settings`, `site_images` | denied / 0 rows |
| `select publish_content()` | error 42501 |
| `select * from audit_log` | denied / 0 rows |
| `select * from admin_users` | only their own row; insert/update/delete denied |

## 5. Super admin

| Check | Expected |
|---|---|
| Everything above is allowed (reads, writes, publishing, storage) | yes |
| `select * from audit_log order by id desc limit 20` | rows exist for inquiries/projects/content changes you made |
| `update audit_log set action = 'x'`, `delete from audit_log`, `truncate audit_log` | error "audit_log is append-only" (even as `postgres` in the SQL Editor) |
| Demote or deactivate the **only** active super admin | error "last active super admin" |
| Demote or deactivate a super admin when **another** active one exists | allowed |
| `delete from admin_users` for the last super admin | same error |

## 6. Cross-cutting

| Check | Expected |
|---|---|
| Wizard end-to-end from the website: submit twice in a row | two rows with different ids, both `status = 'new'` |
| Legacy statuses after migration 02 | `select status, count(*) from inquiries group by 1` shows only `new, in_review, quoted, won, lost` |
| Audit coverage: insert/update/delete one row in each of `projects`, `inquiries`, `inquiry_notes`, `site_content`, `case_studies`, `project_files`, `client_projects`, `admin_users` | one audit row each, with correct `table_name`, `record_id`, `old_data`/`new_data` |
| Audit noise: `update projects set title = title` | no audit row (only `updated_at` changed) |
| Seed audit rows | none for the seed data (seed runs before the audit triggers) |

