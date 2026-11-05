-- ============================================================================
-- 3XMAG  |  Phase 1 / 02  |  inquiries: workflow status, assignee, notes, RLS
-- ----------------------------------------------------------------------------
-- Additive: no column of inquiries is dropped or renamed.
-- The public consultation wizard keeps working UNCHANGED:
--   * it still inserts exactly the same 16 columns, still sending status 'New'
--     and a client-generated id;
--   * a trigger normalises status ('New' -> 'new', legacy values mapped) and
--     assigns a collision-free id (the old client-side id was INQ-<year>-001
--     for every anonymous visitor, because anon cannot read the table to count).
-- NOTE: the wizard's success screen still prints the id it generated itself,
-- which may differ from the stored id (see supabase/README.md, "Known follow-up").
-- ============================================================================

alter table public.inquiries
  add column if not exists assignee_id uuid references auth.users (id) on delete set null,
  add column if not exists updated_at  timestamptz not null default now();

create index if not exists idx_inquiries_assignee on public.inquiries (assignee_id);

-- ----------------------------------------------------------------------------
-- Status normalisation. Canonical values: new, in_review, quoted, won, lost.
-- Legacy: 'Under Review' -> in_review, 'Contacted' -> in_review, 'Closed' -> lost.
-- ----------------------------------------------------------------------------
create or replace function public.normalize_inquiry_status(s text)
returns text
language sql
immutable
set search_path = ''
as $$
  select case lower(regexp_replace(btrim(coalesce(s, '')), '[\s-]+', '_', 'g'))
    when 'new'          then 'new'
    when 'in_review'    then 'in_review'
    when 'under_review' then 'in_review'
    when 'contacted'    then 'in_review'
    when 'quoted'       then 'quoted'
    when 'won'          then 'won'
    when 'lost'         then 'lost'
    when 'closed'       then 'lost'
    else 'new'
  end;
$$;

-- ----------------------------------------------------------------------------
-- Collision-free ids: INQ-<year>-<sequence>. The sequence starts above the
-- highest numeric suffix already stored, and the loop also skips any id in use.
-- ----------------------------------------------------------------------------
create sequence if not exists public.inquiry_id_seq;

do $$
declare
  m bigint;
begin
  select coalesce(max(((regexp_match(id, '^INQ-\d{4}-(\d+)$'))[1])::bigint), 0)
    into m
    from public.inquiries;
  perform setval('public.inquiry_id_seq', greatest(m, 1), m > 0);
end;
$$;

-- SECURITY DEFINER: anon needs no privilege on the sequence and cannot spoof
-- server-controlled columns.
create or replace function public.inquiries_before_write()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_id text;
begin
  new.status := public.normalize_inquiry_status(new.status);

  if tg_op = 'INSERT' then
    loop
      v_id := 'INQ-' || to_char(now(), 'YYYY') || '-' || lpad(nextval('public.inquiry_id_seq')::text, 3, '0');
      exit when not exists (select 1 from public.inquiries i where i.id = v_id);
    end loop;
    new.id := v_id;
    new.updated_at := now();

    -- Public submissions cannot choose workflow fields.
    if not public.is_active_admin() then
      new.status          := 'new';
      new.submission_date := now();
      new.assignee_id     := null;
    end if;
  else
    new.id         := old.id;      -- ids are immutable (notes and projects reference them)
    new.updated_at := now();
  end if;

  return new;
end;
$$;

drop trigger if exists trg_inquiries_before_write on public.inquiries;
create trigger trg_inquiries_before_write
  before insert or update on public.inquiries
  for each row execute function public.inquiries_before_write();

-- Backfill existing rows ('New' -> 'new', 'Under Review' -> 'in_review', ...).
update public.inquiries set status = status;

alter table public.inquiries alter column status set default 'new';

alter table public.inquiries drop constraint if exists inquiries_status_check;
alter table public.inquiries
  add constraint inquiries_status_check
  check (status in ('new', 'in_review', 'quoted', 'won', 'lost'));

-- ----------------------------------------------------------------------------
-- RLS on inquiries. The old "authenticated can read/update everything"
-- policies would expose all inquiries to every future client account: drop them.
-- ----------------------------------------------------------------------------
alter table public.inquiries enable row level security;

drop policy if exists "Allow authenticated select" on public.inquiries;
drop policy if exists "Allow authenticated update" on public.inquiries;
drop policy if exists "Allow public insert"        on public.inquiries;

-- The wizard must work for anonymous visitors AND for anyone signed in on the
-- same browser (a persisted admin/client session sends the authenticated role).
drop policy if exists inquiries_public_insert on public.inquiries;
create policy inquiries_public_insert on public.inquiries
  for insert to anon, authenticated
  with check (true);

drop policy if exists inquiries_staff_select on public.inquiries;
create policy inquiries_staff_select on public.inquiries
  for select to authenticated
  using (public.has_role('project_manager'));

drop policy if exists inquiries_staff_update on public.inquiries;
create policy inquiries_staff_update on public.inquiries
  for update to authenticated
  using (public.has_role('project_manager'))
  with check (public.has_role('project_manager'));

drop policy if exists inquiries_admin_delete on public.inquiries;
create policy inquiries_admin_delete on public.inquiries
  for delete to authenticated
  using (public.has_role('super_admin'));

-- Column-level INSERT: exactly the 16 columns the wizard sends (see
-- src/lib/backends/supabaseBackend.js toRow). Server-controlled columns
-- (assignee_id, updated_at) are not insertable by public callers.
revoke all on public.inquiries from public, anon, authenticated;
grant insert (
  id, name, email, phone, organization, industry, project_location,
  project_type, timeline, budget_range, services_of_interest,
  existing_datasets, aoi_file_name, preferred_contact_method,
  status, submission_date
) on public.inquiries to anon, authenticated;
grant select, update, delete on public.inquiries to authenticated;
grant all on public.inquiries to service_role;

-- ----------------------------------------------------------------------------
-- inquiry_notes: internal notes thread. Never visible to clients or the public
-- (no client or anon policy exists).
-- ----------------------------------------------------------------------------
create table if not exists public.inquiry_notes (
  id           uuid primary key default gen_random_uuid(),
  inquiry_id   text not null references public.inquiries (id) on delete cascade,
  author_id    uuid references auth.users (id) on delete set null,
  author_email text,
  body         text not null check (length(btrim(body)) > 0),
  created_at   timestamptz not null default now()
);

create index if not exists idx_inquiry_notes_inquiry on public.inquiry_notes (inquiry_id, created_at);

-- Author is always the caller; the client cannot forge it.
create or replace function public.inquiry_notes_set_author()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.author_id    := (select auth.uid());
  new.author_email := (select auth.jwt() ->> 'email');
  return new;
end;
$$;

drop trigger if exists trg_inquiry_notes_set_author on public.inquiry_notes;
create trigger trg_inquiry_notes_set_author
  before insert on public.inquiry_notes
  for each row execute function public.inquiry_notes_set_author();

alter table public.inquiry_notes enable row level security;

revoke all on public.inquiry_notes from public, anon, authenticated;
grant select, insert, update, delete on public.inquiry_notes to authenticated;
grant all on public.inquiry_notes to service_role;

drop policy if exists inquiry_notes_select on public.inquiry_notes;
create policy inquiry_notes_select on public.inquiry_notes
  for select to authenticated
  using (public.has_role('project_manager'));

drop policy if exists inquiry_notes_insert on public.inquiry_notes;
create policy inquiry_notes_insert on public.inquiry_notes
  for insert to authenticated
  with check (public.has_role('project_manager'));

-- Notes are an append-only thread for project managers; only super admins may edit/delete.
drop policy if exists inquiry_notes_update on public.inquiry_notes;
create policy inquiry_notes_update on public.inquiry_notes
  for update to authenticated
  using (public.has_role('super_admin'))
  with check (public.has_role('super_admin'));

drop policy if exists inquiry_notes_delete on public.inquiry_notes;
create policy inquiry_notes_delete on public.inquiry_notes
  for delete to authenticated
  using (public.has_role('super_admin'));

