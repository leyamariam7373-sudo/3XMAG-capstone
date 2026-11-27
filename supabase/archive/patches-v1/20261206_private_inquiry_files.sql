-- ============================================================================
-- Patch: make uploaded inquiry files PRIVATE and enforce what may be uploaded.
-- New projects do not need this: the current baseline already contains it.
-- Idempotent. Run in: Dashboard -> SQL Editor.
--
-- Before: the inquiry-attachments bucket was public AND anyone holding the public key could list and download every
--         visitor's boundary file (survey locations are sensitive).
-- After:  - the bucket is private; nobody can list or download with the public key
--         - visitors may still UPLOAD, but only into a folder named with a UUID, only the allowed file types,
--           and no file over 25 MB (all enforced by the database, not just by the form)
--         - staff open the files from HubSpot (the sync attaches them to the inquiry note) or the Supabase dashboard
-- Existing uploaded files are NOT deleted.
-- ============================================================================

UPDATE storage.buckets
   SET public = false,
       file_size_limit = 26214400            -- 25 MiB per file
 WHERE id = 'inquiry-attachments';

DROP POLICY IF EXISTS "Allow public read for inquiry attachments"    ON storage.objects;  -- no public listing / download
DROP POLICY IF EXISTS "Allow public uploads to inquiry attachments"  ON storage.objects;

CREATE POLICY "Allow public uploads to inquiry attachments" ON storage.objects
  FOR INSERT TO anon, authenticated
  WITH CHECK (
    bucket_id = 'inquiry-attachments'
    -- first folder must be a UUID (the submission id), so uploads cannot be written anywhere else
    AND (storage.foldername(name))[1] ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
    -- area-of-interest files: KML, KMZ, zipped or loose shapefile parts, GeoJSON, PDF
    AND lower(storage.extension(name)) IN ('kml', 'kmz', 'zip', 'shp', 'shx', 'dbf', 'prj', 'cpg', 'geojson', 'json', 'pdf')
  );
