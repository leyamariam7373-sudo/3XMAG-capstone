-- ============================================================================
-- 3XMAG  |  Phase 1 / 03  |  projects, clients, client links, project files, views
-- ----------------------------------------------------------------------------
-- Access model:
--   * Base tables are readable/writable by project managers (and super admins) only.
--   * Anonymous visitors read ONLY the view public_map_projects (9 safe columns).
--   * Clients read ONLY client_project_view (no private_details, no notes) and the
--     READY files of projects they are linked to.
--   * Postgres RLS is row-level, so private_details is kept out of public/client
--     reach by never exposing the base table to them (views), not by UI.
-- ============================================================================

-- ----------------------------------------------------------------------------
-- projects
-- ----------------------------------------------------------------------------
create table if not exists public.projects (
  id                  uuid primary key default gen_random_uuid(),
  title               text not null check (length(btrim(title)) > 0),
  sector              text not null check (sector in ('mining', 'defense', 'env', 'collab')),
  method              text,
  status              text not null default 'active' check (status in ('active', 'archived')),
  location_label      text,
  lat                 double precision check (lat is null or lat between -90 and 90),
  lng                 double precision check (lng is null or lng between -180 and 180),
  show_on_map         boolean not null default false,
  pin_color           text check (pin_color is null or pin_color ~ '^#[0-9a-fA-F]{6}$'),  -- null = sector default
  public_summary      text,   -- shown on the public map popup
  private_details     text,   -- ADMIN ONLY: never selected by public/client views
  stage               text not null default 'planning'
                        check (stage in ('planning', 'data_collection', 'processing', 'delivery')),
  start_date          date,
  expected_delivery   date,
  project_lead        text,
  contact_email       text,
  timeline_months     integer check (timeline_months is null or timeline_months >= 0),  -- priority sorting
  budget_max          numeric check (budget_max is null or budget_max >= 0),            -- priority sorting
  inquiry_id          text references public.inquiries (id) on delete set null,
  created_by          uuid default auth.uid() references auth.users (id) on delete set null,
  created_at          timestamptz not null default now(),
  updated_at          timestamptz not null default now(),
  -- a pin needs coordinates
  constraint projects_map_requires_coords check (not show_on_map or (lat is not null and lng is not null))
);

create index if not exists idx_projects_status   on public.projects (status);
create index if not exists idx_projects_sector   on public.projects (sector);
create index if not exists idx_projects_map      on public.projects (show_on_map) where show_on_map;
create index if not exists idx_projects_inquiry  on public.projects (inquiry_id);

drop trigger if exists trg_projects_updated_at on public.projects;
create trigger trg_projects_updated_at
  before update on public.projects
  for each row execute function public.set_updated_at();

-- ----------------------------------------------------------------------------
-- client_profiles: display data + "disable access" flag for client accounts
-- (clients are ordinary auth users; admins cannot read auth.users from the browser)
-- ----------------------------------------------------------------------------
create table if not exists public.client_profiles (
  user_id       uuid primary key references auth.users (id) on delete cascade,
  email         text not null,
  full_name     text,
  organization  text,
  disabled      boolean not null default false,
  invited_by    uuid references auth.users (id) on delete set null,
  invited_at    timestamptz not null default now(),
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);

drop trigger if exists trg_client_profiles_updated_at on public.client_profiles;
create trigger trg_client_profiles_updated_at
  before update on public.client_profiles
  for each row execute function public.set_updated_at();

-- ----------------------------------------------------------------------------
-- client_projects: which client accounts can see which project
-- ----------------------------------------------------------------------------
create table if not exists public.client_projects (
  user_id     uuid not null references auth.users (id) on delete cascade,
  project_id  uuid not null references public.projects (id) on delete cascade,
  created_by  uuid default auth.uid() references auth.users (id) on delete set null,
  created_at  timestamptz not null default now(),
  primary key (user_id, project_id)
);

create index if not exists idx_client_projects_project on public.client_projects (project_id);

-- ----------------------------------------------------------------------------
-- project_files: deliverables stored in the PRIVATE bucket 'project-files'
-- Path convention: <project_id>/<category>/<uuid>-<filename>
-- ----------------------------------------------------------------------------
create table if not exists public.project_files (
  id            uuid primary key default gen_random_uuid(),
  project_id    uuid not null references public.projects (id) on delete cascade,
  name          text not null check (length(btrim(name)) > 0),
  category      text not null default 'other'
                  check (category in ('raw_data', 'processed_grids', 'kmz_kml', 'reports', 'imagery', 'other')),
  storage_path  text not null unique,
  size_bytes    bigint check (size_bytes is null or size_bytes >= 0),
  format        text,
  version       integer not null default 1 check (version >= 1),
  is_ready      boolean not null default false,
  uploaded_by   uuid default auth.uid() references auth.users (id) on delete set null,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);

create index if not exists idx_project_files_project on public.project_files (project_id, category);

drop trigger if exists trg_project_files_updated_at on public.project_files;
create trigger trg_project_files_updated_at
  before update on public.project_files
  for each row execute function public.set_updated_at();

-- ----------------------------------------------------------------------------
-- Client helper functions (defined after the tables they read)
-- ----------------------------------------------------------------------------

-- True when the caller's client account has not been disabled.
-- (A user with no client_profiles row is treated as enabled.)
create or replace function public.is_enabled_client()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select not exists (
    select 1
    from public.client_profiles cp
    where cp.user_id = (select auth.uid())
      and cp.disabled
  );
$$;

-- True when the caller is an enabled client linked to p_project.
create or replace function public.is_client_of(p_project uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select public.is_enabled_client()
     and exists (
       select 1
       from public.client_projects cp
       where cp.user_id = (select auth.uid())
         and cp.project_id = p_project
     );
$$;

revoke all on function public.is_enabled_client() from public;
revoke all on function public.is_client_of(uuid) from public;
grant execute on function public.is_enabled_client() to authenticated, service_role;
grant execute on function public.is_client_of(uuid) to authenticated, service_role;

-- ----------------------------------------------------------------------------
-- RLS (default deny)
-- ----------------------------------------------------------------------------
alter table public.projects        enable row level security;
alter table public.client_profiles enable row level security;
alter table public.client_projects enable row level security;
alter table public.project_files   enable row level security;

revoke all on public.projects, public.client_profiles, public.client_projects, public.project_files
  from public, anon, authenticated;
grant select, insert, update, delete
  on public.projects, public.client_profiles, public.client_projects, public.project_files
  to authenticated;
grant all
  on public.projects, public.client_profiles, public.client_projects, public.project_files
  to service_role;

-- projects: project managers (and super admins). Clients/editors/anon: no policy -> no access.
drop policy if exists projects_staff_all on public.projects;
create policy projects_staff_all on public.projects
  for all to authenticated
  using (public.has_role('project_manager'))
  with check (public.has_role('project_manager'));

-- client_profiles: project managers manage "Clients" screen.
drop policy if exists client_profiles_staff_all on public.client_profiles;
create policy client_profiles_staff_all on public.client_profiles
  for all to authenticated
  using (public.has_role('project_manager'))
  with check (public.has_role('project_manager'));

-- client_projects: staff manage links; a client can read only their own links.
drop policy if exists client_projects_staff_all on public.client_projects;
create policy client_projects_staff_all on public.client_projects
  for all to authenticated
  using (public.has_role('project_manager'))
  with check (public.has_role('project_manager'));

drop policy if exists client_projects_own_select on public.client_projects;
create policy client_projects_own_select on public.client_projects
  for select to authenticated
  using (user_id = (select auth.uid()) and public.is_enabled_client());

-- project_files: staff full access; a client sees only READY files of linked projects.
drop policy if exists project_files_staff_all on public.project_files;
create policy project_files_staff_all on public.project_files
  for all to authenticated
  using (public.has_role('project_manager'))
  with check (public.has_role('project_manager'));

drop policy if exists project_files_client_select on public.project_files;
create policy project_files_client_select on public.project_files
  for select to authenticated
  using (is_ready and public.is_client_of(project_id));

-- ----------------------------------------------------------------------------
-- Views (owner-privileged, so base tables stay closed). Each exposes a fixed
-- column list and is SELECT-only.
-- ----------------------------------------------------------------------------

-- Public map: active projects flagged show_on_map. Never exposes private_details.
create or replace view public.public_map_projects as
select
  p.id,
  p.title,
  p.sector,
  p.method,
  p.location_label,
  p.lat,
  p.lng,
  p.pin_color,
  p.public_summary
from public.projects p
where p.show_on_map
  and p.status = 'active'
  and p.lat is not null
  and p.lng is not null;

-- Client portal: only projects the caller is linked to. No private_details.
create or replace view public.client_project_view as
select
  p.id,
  p.title,
  p.sector,
  p.method,
  p.status,
  p.stage,
  p.location_label,
  p.lat,
  p.lng,
  p.start_date,
  p.expected_delivery,
  p.project_lead,
  p.contact_email,
  p.public_summary
from public.projects p
where public.is_client_of(p.id);

-- Lets non-PM admins (editors linking a case study) pick a project by title.
create or replace view public.admin_project_options as
select p.id, p.title, p.status
from public.projects p
where public.is_active_admin();

revoke all on public.public_map_projects, public.client_project_view, public.admin_project_options
  from public, anon, authenticated;
grant select on public.public_map_projects to anon, authenticated;
grant select on public.client_project_view, public.admin_project_options to authenticated;
grant select on public.public_map_projects, public.client_project_view, public.admin_project_options to service_role;

