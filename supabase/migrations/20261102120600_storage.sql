-- ============================================================================
-- 3XMAG  |  Phase 1 / 06  |  storage buckets and policies
-- ----------------------------------------------------------------------------
--  site-images   PUBLIC read (marketing images), write: editors (+ super admins)
--  project-files PRIVATE. Never public. Project managers manage files; a client
--                can read an object ONLY if it belongs to a READY file of a
--                project they are linked to. The app always uses short-lived
--                signed URLs (createSignedUrl), never public URLs.
-- Path convention (project-files): <project_id>/<category>/<uuid>-<filename>
-- ============================================================================

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'site-images', 'site-images', true, 10485760,
  array['image/png', 'image/jpeg', 'image/webp', 'image/gif', 'image/svg+xml', 'image/avif']
)
on conflict (id) do update
  set public = excluded.public,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

-- No size/mime restriction here beyond the project-wide Storage limit
-- (raise it in Dashboard > Storage > Settings for large survey grids).
insert into storage.buckets (id, name, public)
values ('project-files', 'project-files', false)
on conflict (id) do update
  set public = false;

-- ----------------------------------------------------------------------------
-- site-images policies (reads of a public bucket go through the public URL)
-- ----------------------------------------------------------------------------
drop policy if exists site_images_objects_select on storage.objects;
create policy site_images_objects_select on storage.objects
  for select to authenticated
  using (bucket_id = 'site-images' and public.has_role('editor'));

drop policy if exists site_images_objects_insert on storage.objects;
create policy site_images_objects_insert on storage.objects
  for insert to authenticated
  with check (bucket_id = 'site-images' and public.has_role('editor'));

drop policy if exists site_images_objects_update on storage.objects;
create policy site_images_objects_update on storage.objects
  for update to authenticated
  using (bucket_id = 'site-images' and public.has_role('editor'))
  with check (bucket_id = 'site-images' and public.has_role('editor'));

drop policy if exists site_images_objects_delete on storage.objects;
create policy site_images_objects_delete on storage.objects
  for delete to authenticated
  using (bucket_id = 'site-images' and public.has_role('editor'));

-- ----------------------------------------------------------------------------
-- project-files policies
-- ----------------------------------------------------------------------------
drop policy if exists project_files_objects_staff_select on storage.objects;
create policy project_files_objects_staff_select on storage.objects
  for select to authenticated
  using (bucket_id = 'project-files' and public.has_role('project_manager'));

drop policy if exists project_files_objects_client_select on storage.objects;
create policy project_files_objects_client_select on storage.objects
  for select to authenticated
  using (
    bucket_id = 'project-files'
    and exists (
      select 1
      from public.project_files pf
      where pf.storage_path = storage.objects.name
        and pf.is_ready
        and public.is_client_of(pf.project_id)
    )
  );

drop policy if exists project_files_objects_insert on storage.objects;
create policy project_files_objects_insert on storage.objects
  for insert to authenticated
  with check (bucket_id = 'project-files' and public.has_role('project_manager'));

drop policy if exists project_files_objects_update on storage.objects;
create policy project_files_objects_update on storage.objects
  for update to authenticated
  using (bucket_id = 'project-files' and public.has_role('project_manager'))
  with check (bucket_id = 'project-files' and public.has_role('project_manager'));

drop policy if exists project_files_objects_delete on storage.objects;
create policy project_files_objects_delete on storage.objects
  for delete to authenticated
  using (bucket_id = 'project-files' and public.has_role('project_manager'));

