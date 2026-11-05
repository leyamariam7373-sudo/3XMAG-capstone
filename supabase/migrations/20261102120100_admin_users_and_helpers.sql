-- ============================================================================
-- 3XMAG  |  Phase 1 / 01  |  admin_users + role helper functions
-- ----------------------------------------------------------------------------
-- Additive only. Run migrations in filename order (see supabase/README.md).
--
-- Roles:  super_admin  -> everything, plus users and the audit log
--         project_manager -> inquiries, notes, projects, client links, files, map, clients
--         editor       -> website content, case studies, images and SEO only
-- Clients are NOT in admin_users: they are auth users linked via client_projects.
-- ============================================================================

-- Generic trigger function: keep updated_at fresh (used by several tables).
create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

-- ----------------------------------------------------------------------------
-- admin_users
-- ----------------------------------------------------------------------------
create table if not exists public.admin_users (
  user_id     uuid primary key references auth.users (id) on delete cascade,
  email       text,                       -- display copy (auth.users is not readable from the browser)
  role        text not null check (role in ('super_admin', 'project_manager', 'editor')),
  active      boolean not null default true,
  invited_by  uuid references auth.users (id) on delete set null,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

drop trigger if exists trg_admin_users_updated_at on public.admin_users;
create trigger trg_admin_users_updated_at
  before update on public.admin_users
  for each row execute function public.set_updated_at();

-- ----------------------------------------------------------------------------
-- Helper functions (SECURITY DEFINER so policies on admin_users cannot recurse)
-- ----------------------------------------------------------------------------

-- True when the caller has an ACTIVE admin_users row (any role).
create or replace function public.is_active_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.admin_users au
    where au.user_id = (select auth.uid())
      and au.active
  );
$$;

-- True when the caller is an active admin holding p_role.
-- super_admin satisfies every role check, so has_role('editor') is also true for super admins.
create or replace function public.has_role(p_role text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.admin_users au
    where au.user_id = (select auth.uid())
      and au.active
      and (au.role = p_role or au.role = 'super_admin')
  );
$$;

revoke all on function public.is_active_admin() from public;
revoke all on function public.has_role(text) from public;
grant execute on function public.is_active_admin() to authenticated, service_role;
grant execute on function public.has_role(text) to authenticated, service_role;

-- ----------------------------------------------------------------------------
-- Never allow the last active super admin to be removed, demoted or deactivated.
-- Fires for every caller (including the service role used by Edge Functions).
-- ----------------------------------------------------------------------------
create or replace function public.admin_users_guard_last_super_admin()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op = 'UPDATE' and new.user_id <> old.user_id then
    raise exception 'admin_users.user_id cannot be changed' using errcode = '23514';
  end if;

  if old.role = 'super_admin'
     and old.active
     and (tg_op = 'DELETE' or new.role <> 'super_admin' or not new.active)
  then
    if not exists (
      select 1
      from public.admin_users au
      where au.role = 'super_admin'
        and au.active
        and au.user_id <> old.user_id
    ) then
      raise exception 'Cannot remove, demote or deactivate the last active super admin'
        using errcode = '23514';
    end if;
  end if;

  if tg_op = 'DELETE' then
    return old;
  end if;
  return new;
end;
$$;

drop trigger if exists trg_admin_users_guard_last_super_admin on public.admin_users;
create trigger trg_admin_users_guard_last_super_admin
  before update or delete on public.admin_users
  for each row execute function public.admin_users_guard_last_super_admin();

-- ----------------------------------------------------------------------------
-- RLS: default deny. A user can read their own row (needed by the route guard);
-- only super admins can read everyone or change anything.
-- ----------------------------------------------------------------------------
alter table public.admin_users enable row level security;

revoke all on public.admin_users from public, anon, authenticated;
grant select, insert, update, delete on public.admin_users to authenticated;
grant all on public.admin_users to service_role;

drop policy if exists admin_users_select on public.admin_users;
create policy admin_users_select on public.admin_users
  for select to authenticated
  using (user_id = (select auth.uid()) or public.has_role('super_admin'));

drop policy if exists admin_users_insert on public.admin_users;
create policy admin_users_insert on public.admin_users
  for insert to authenticated
  with check (public.has_role('super_admin'));

drop policy if exists admin_users_update on public.admin_users;
create policy admin_users_update on public.admin_users
  for update to authenticated
  using (public.has_role('super_admin'))
  with check (public.has_role('super_admin'));

drop policy if exists admin_users_delete on public.admin_users;
create policy admin_users_delete on public.admin_users
  for delete to authenticated
  using (public.has_role('super_admin'));

