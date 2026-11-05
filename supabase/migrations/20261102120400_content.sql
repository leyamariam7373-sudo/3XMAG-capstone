-- ============================================================================
-- 3XMAG  |  Phase 1 / 04  |  website content: site_content, content_revisions,
--                            case_studies, site_images, seo_settings
-- ----------------------------------------------------------------------------
-- Draft / publish:
--   * Editors save to draft_value (column-level grant: only draft columns are writable).
--   * published_value / published and content_revisions are written ONLY by the
--     publish_* functions (role-checked), so history cannot be forged from the browser.
--   * Anonymous visitors read ONLY published values via public_* views; draft
--     columns are never exposed.
--   * A NULL/empty published value means "use the hardcoded fallback" in the site.
-- Editors: role 'editor' (super_admin also passes has_role('editor')).
-- ============================================================================

-- ----------------------------------------------------------------------------
-- site_content
-- ----------------------------------------------------------------------------
create table if not exists public.site_content (
  key              text primary key,
  section          text not null,
  type             text not null check (type in ('text', 'richtext', 'image')),
                   -- text = single line, richtext = multi-line PLAIN text (no HTML is rendered), image = URL/path
  draft_value      text,
  published_value  text,
  published_at     timestamptz,
  updated_at       timestamptz not null default now(),
  updated_by       uuid references auth.users (id) on delete set null
);

create index if not exists idx_site_content_section on public.site_content (section);

create or replace function public.touch_content_row()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  new.updated_by := (select auth.uid());
  return new;
end;
$$;

drop trigger if exists trg_site_content_touch on public.site_content;
create trigger trg_site_content_touch
  before update on public.site_content
  for each row execute function public.touch_content_row();

-- ----------------------------------------------------------------------------
-- seo_settings: per-page title / description (+ keywords), with draft/publish
-- draft / published are JSON: {"title": "...", "description": "...", "keywords": "..."}
-- ----------------------------------------------------------------------------
create table if not exists public.seo_settings (
  page_key      text primary key,
  draft         jsonb,
  published     jsonb,
  published_at  timestamptz,
  updated_at    timestamptz not null default now(),
  updated_by    uuid references auth.users (id) on delete set null
);

drop trigger if exists trg_seo_settings_touch on public.seo_settings;
create trigger trg_seo_settings_touch
  before update on public.seo_settings
  for each row execute function public.touch_content_row();

-- ----------------------------------------------------------------------------
-- content_revisions: one row per publish (value that went live)
-- ----------------------------------------------------------------------------
create table if not exists public.content_revisions (
  id               uuid primary key default gen_random_uuid(),
  entity           text not null check (entity in ('site_content', 'seo_settings')),
  entity_key       text not null,
  value            text,           -- site_content: the text/URL; seo_settings: the JSON as text
  created_by       uuid references auth.users (id) on delete set null,
  created_by_email text,
  created_at       timestamptz not null default now()
);

create index if not exists idx_content_revisions_lookup
  on public.content_revisions (entity, entity_key, created_at desc);

-- ----------------------------------------------------------------------------
-- publish_content(keys): copy draft -> published, writing a revision for each key.
-- Pass NULL to publish every key with unpublished changes. Returns the count.
-- ----------------------------------------------------------------------------
create or replace function public.publish_content(p_keys text[] default null)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  n integer := 0;
  r record;
begin
  if not public.has_role('editor') then
    raise exception 'Not authorized to publish content' using errcode = '42501';
  end if;

  for r in
    select sc.key, sc.draft_value
    from public.site_content sc
    where sc.draft_value is not null
      and sc.draft_value is distinct from sc.published_value
      and (p_keys is null or sc.key = any (p_keys))
    for update
  loop
    insert into public.content_revisions (entity, entity_key, value, created_by, created_by_email)
    values ('site_content', r.key, r.draft_value, (select auth.uid()), (select auth.jwt() ->> 'email'));

    update public.site_content
       set published_value = r.draft_value,
           published_at    = now()
     where key = r.key;

    n := n + 1;
  end loop;

  return n;
end;
$$;

-- publish_seo(page_key): same for one SEO page.
create or replace function public.publish_seo(p_page_key text)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  r record;
begin
  if not public.has_role('editor') then
    raise exception 'Not authorized to publish SEO settings' using errcode = '42501';
  end if;

  select s.page_key, s.draft into r
  from public.seo_settings s
  where s.page_key = p_page_key
    and s.draft is not null
    and s.draft is distinct from s.published
  for update;

  if not found then
    return false;
  end if;

  insert into public.content_revisions (entity, entity_key, value, created_by, created_by_email)
  values ('seo_settings', r.page_key, r.draft::text, (select auth.uid()), (select auth.jwt() ->> 'email'));

  update public.seo_settings
     set published = r.draft,
         published_at = now()
   where page_key = r.page_key;

  return true;
end;
$$;

revoke all on function public.publish_content(text[]) from public;
revoke all on function public.publish_seo(text) from public;
grant execute on function public.publish_content(text[]) to authenticated, service_role;
grant execute on function public.publish_seo(text) to authenticated, service_role;

-- ----------------------------------------------------------------------------
-- case_studies
-- ----------------------------------------------------------------------------
create table if not exists public.case_studies (
  id          uuid primary key default gen_random_uuid(),
  slug        text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  tag         text,
  title       text not null check (length(btrim(title)) > 0),
  summary     text,
  body        text,
  images      text[] not null default '{}',   -- public URLs or site-relative paths
  results     text,
  project_id  uuid references public.projects (id) on delete set null,
  route_key   text,                            -- public page the tile links to, e.g. 'client-defense'
  sort_order  integer not null default 0,
  published   boolean not null default false,
  created_by  uuid default auth.uid() references auth.users (id) on delete set null,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

create index if not exists idx_case_studies_published on public.case_studies (published, sort_order);

drop trigger if exists trg_case_studies_updated_at on public.case_studies;
create trigger trg_case_studies_updated_at
  before update on public.case_studies
  for each row execute function public.set_updated_at();

-- ----------------------------------------------------------------------------
-- site_images: metadata for files in the public 'site-images' bucket
-- ----------------------------------------------------------------------------
create table if not exists public.site_images (
  id            uuid primary key default gen_random_uuid(),
  storage_path  text not null unique,
  file_name     text not null,
  alt_text      text not null default '',
  mime_type     text,
  size_bytes    bigint,
  uploaded_by   uuid default auth.uid() references auth.users (id) on delete set null,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);

drop trigger if exists trg_site_images_updated_at on public.site_images;
create trigger trg_site_images_updated_at
  before update on public.site_images
  for each row execute function public.set_updated_at();

-- Deleting an image that is referenced by content is blocked IN THE DATABASE.
create or replace function public.site_images_block_delete_if_used()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if exists (
       select 1
       from public.site_content sc
       where sc.type = 'image'
         and (position(old.storage_path in coalesce(sc.draft_value, '')) > 0
              or position(old.storage_path in coalesce(sc.published_value, '')) > 0)
     )
     or exists (
       select 1
       from public.case_studies cs, unnest(cs.images) as img
       where position(old.storage_path in img) > 0
     )
  then
    raise exception 'Image "%" is in use and cannot be deleted', old.file_name
      using errcode = '23503';
  end if;
  return old;
end;
$$;

drop trigger if exists trg_site_images_block_delete on public.site_images;
create trigger trg_site_images_block_delete
  before delete on public.site_images
  for each row execute function public.site_images_block_delete_if_used();

-- ----------------------------------------------------------------------------
-- RLS + grants
-- ----------------------------------------------------------------------------
alter table public.site_content       enable row level security;
alter table public.seo_settings       enable row level security;
alter table public.content_revisions  enable row level security;
alter table public.case_studies       enable row level security;
alter table public.site_images        enable row level security;

revoke all on public.site_content, public.seo_settings, public.content_revisions,
              public.case_studies, public.site_images
  from public, anon, authenticated;

-- site_content / seo_settings: editors may read and change ONLY draft columns.
grant select on public.site_content, public.seo_settings to authenticated;
grant update (draft_value) on public.site_content to authenticated;
grant update (draft) on public.seo_settings to authenticated;
grant select on public.content_revisions to authenticated;
grant select, insert, update, delete on public.case_studies, public.site_images to authenticated;
grant all on public.site_content, public.seo_settings, public.content_revisions,
             public.case_studies, public.site_images to service_role;

drop policy if exists site_content_editor_select on public.site_content;
create policy site_content_editor_select on public.site_content
  for select to authenticated using (public.has_role('editor'));

drop policy if exists site_content_editor_update on public.site_content;
create policy site_content_editor_update on public.site_content
  for update to authenticated
  using (public.has_role('editor')) with check (public.has_role('editor'));

drop policy if exists seo_settings_editor_select on public.seo_settings;
create policy seo_settings_editor_select on public.seo_settings
  for select to authenticated using (public.has_role('editor'));

drop policy if exists seo_settings_editor_update on public.seo_settings;
create policy seo_settings_editor_update on public.seo_settings
  for update to authenticated
  using (public.has_role('editor')) with check (public.has_role('editor'));

drop policy if exists content_revisions_editor_select on public.content_revisions;
create policy content_revisions_editor_select on public.content_revisions
  for select to authenticated using (public.has_role('editor'));

-- case_studies: the public reads PUBLISHED rows; editors manage all.
drop policy if exists case_studies_public_select on public.case_studies;
create policy case_studies_public_select on public.case_studies
  for select to anon, authenticated using (published);

drop policy if exists case_studies_editor_all on public.case_studies;
create policy case_studies_editor_all on public.case_studies
  for all to authenticated
  using (public.has_role('editor')) with check (public.has_role('editor'));

grant select on public.case_studies to anon;

-- site_images: editors only (the files themselves are served from the public bucket).
drop policy if exists site_images_editor_all on public.site_images;
create policy site_images_editor_all on public.site_images
  for all to authenticated
  using (public.has_role('editor')) with check (public.has_role('editor'));

-- ----------------------------------------------------------------------------
-- Public read-only views: PUBLISHED values only.
-- ----------------------------------------------------------------------------
create or replace view public.public_site_content as
select sc.key, sc.published_value as value
from public.site_content sc
where sc.published_value is not null
  and btrim(sc.published_value) <> '';

create or replace view public.public_seo_settings as
select
  s.page_key,
  s.published ->> 'title'       as title,
  s.published ->> 'description' as description,
  s.published ->> 'keywords'    as keywords
from public.seo_settings s
where s.published is not null;

revoke all on public.public_site_content, public.public_seo_settings from public, anon, authenticated;
grant select on public.public_site_content, public.public_seo_settings to anon, authenticated;
grant select on public.public_site_content, public.public_seo_settings to service_role;

