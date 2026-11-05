-- ============================================================================
-- 3XMAG  |  Phase 1 / 05  |  audit_log (append-only) + audit triggers
-- ----------------------------------------------------------------------------
-- * Rows are written only by the SECURITY DEFINER trigger function below.
-- * Nobody (anon, authenticated, service_role) holds INSERT/UPDATE/DELETE/TRUNCATE
--   privileges, and triggers also reject UPDATE/DELETE/TRUNCATE for any role
--   (including the table owner), so the log cannot be altered through the API
--   or the SQL editor.
-- * Only super admins can read it.
-- * actor_id/actor_email come from the caller's JWT. Changes made by Edge Functions
--   using the service role have a NULL actor (admin_users.invited_by records the inviter).
-- ============================================================================

create table if not exists public.audit_log (
  id           bigint generated always as identity primary key,
  actor_id     uuid,                       -- no FK on purpose: history must survive user deletion
  actor_email  text,
  action       text not null check (action in ('INSERT', 'UPDATE', 'DELETE')),
  table_name   text not null,
  record_id    text,
  old_data     jsonb,
  new_data     jsonb,
  created_at   timestamptz not null default now()
);

create index if not exists idx_audit_log_created  on public.audit_log (created_at desc);
create index if not exists idx_audit_log_table    on public.audit_log (table_name, created_at desc);
create index if not exists idx_audit_log_actor    on public.audit_log (actor_id, created_at desc);

-- ----------------------------------------------------------------------------
-- Trigger function. Arguments (TG_ARGV) = primary-key column names, joined with ':'
-- to build record_id (e.g. 'user_id', 'project_id' for client_projects).
-- Updates that change nothing but updated_at are not logged.
-- ----------------------------------------------------------------------------
create or replace function public.audit_row_change()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_old jsonb;
  v_new jsonb;
  v_row jsonb;
  v_id  text;
begin
  if tg_op = 'INSERT' then
    v_new := to_jsonb(new);
    v_row := v_new;
  elsif tg_op = 'UPDATE' then
    v_old := to_jsonb(old);
    v_new := to_jsonb(new);
    if (v_old - 'updated_at') = (v_new - 'updated_at') then
      return null;
    end if;
    v_row := v_new;
  else
    v_old := to_jsonb(old);
    v_row := v_old;
  end if;

  select string_agg(coalesce(v_row ->> k, ''), ':' order by ord)
    into v_id
    from unnest(tg_argv) with ordinality as t(k, ord);

  insert into public.audit_log (actor_id, actor_email, action, table_name, record_id, old_data, new_data)
  values (
    (select auth.uid()),
    (select auth.jwt() ->> 'email'),
    tg_op,
    tg_table_name,
    v_id,
    v_old,
    v_new
  );

  return null;  -- AFTER trigger: return value is ignored
end;
$$;

revoke all on function public.audit_row_change() from public;

-- ----------------------------------------------------------------------------
-- Append-only enforcement
-- ----------------------------------------------------------------------------
create or replace function public.audit_log_reject_changes()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  raise exception 'audit_log is append-only' using errcode = '42501';
end;
$$;

drop trigger if exists trg_audit_log_no_update_delete on public.audit_log;
create trigger trg_audit_log_no_update_delete
  before update or delete on public.audit_log
  for each row execute function public.audit_log_reject_changes();

drop trigger if exists trg_audit_log_no_truncate on public.audit_log;
create trigger trg_audit_log_no_truncate
  before truncate on public.audit_log
  for each statement execute function public.audit_log_reject_changes();

alter table public.audit_log enable row level security;

revoke all on public.audit_log from public, anon, authenticated, service_role;
grant select on public.audit_log to authenticated;

drop policy if exists audit_log_super_admin_select on public.audit_log;
create policy audit_log_super_admin_select on public.audit_log
  for select to authenticated
  using (public.has_role('super_admin'));

-- ----------------------------------------------------------------------------
-- Audit triggers on the sensitive tables
-- ----------------------------------------------------------------------------
drop trigger if exists trg_audit_inquiries on public.inquiries;
create trigger trg_audit_inquiries
  after insert or update or delete on public.inquiries
  for each row execute function public.audit_row_change('id');

drop trigger if exists trg_audit_projects on public.projects;
create trigger trg_audit_projects
  after insert or update or delete on public.projects
  for each row execute function public.audit_row_change('id');

drop trigger if exists trg_audit_inquiry_notes on public.inquiry_notes;
create trigger trg_audit_inquiry_notes
  after insert or update or delete on public.inquiry_notes
  for each row execute function public.audit_row_change('id');

drop trigger if exists trg_audit_site_content on public.site_content;
create trigger trg_audit_site_content
  after insert or update or delete on public.site_content
  for each row execute function public.audit_row_change('key');

drop trigger if exists trg_audit_case_studies on public.case_studies;
create trigger trg_audit_case_studies
  after insert or update or delete on public.case_studies
  for each row execute function public.audit_row_change('id');

drop trigger if exists trg_audit_project_files on public.project_files;
create trigger trg_audit_project_files
  after insert or update or delete on public.project_files
  for each row execute function public.audit_row_change('id');

drop trigger if exists trg_audit_client_projects on public.client_projects;
create trigger trg_audit_client_projects
  after insert or update or delete on public.client_projects
  for each row execute function public.audit_row_change('user_id', 'project_id');

drop trigger if exists trg_audit_admin_users on public.admin_users;
create trigger trg_audit_admin_users
  after insert or update or delete on public.admin_users
  for each row execute function public.audit_row_change('user_id');

