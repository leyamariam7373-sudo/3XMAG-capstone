-- ============================================================================
-- STEP 1 of 4: RESET the website database.  Only run this to start again.
-- Supabase Dashboard -> SQL Editor.   Then run 2_setup.sql, 3_content.sql and 4_hubspot_webhook.sql.
--
--   !!  Removes every table and function in the `public` schema: projects, page text and photos, enquiries,
--   !!  and all old leftover tables.
--
--   * Before removing anything it COPIES every table into a private schema named backup_<date>_<time>.
--   * Admin logins (Authentication) and uploaded files (Storage) are not touched.
--   * Nothing happens until you change 'no' to 'yes' on the first line below.
--   * It stops if an enquiry has not reached HubSpot yet, so none is forgotten.
-- ============================================================================

BEGIN;

SELECT set_config('app.confirm_reset', 'no', true);      -- <-- change 'no' to 'yes' to reset
SELECT set_config('app.allow_unsynced', 'no', true);     -- 'yes' also resets when enquiries have not reached HubSpot

DO $reset$
DECLARE
  r        RECORD;
  unsent   BIGINT := 0;
  backup   TEXT := 'backup_' || to_char(clock_timestamp(), 'YYYYMMDD_HH24MISS');
BEGIN
  IF current_setting('app.confirm_reset', true) IS DISTINCT FROM 'yes' THEN
    RAISE EXCEPTION 'Nothing was changed. To reset, change no to yes near the top of 1_reset.sql.';
  END IF;

  IF EXISTS (SELECT 1 FROM information_schema.columns
              WHERE table_schema = 'public' AND table_name = 'contact_inquiries' AND column_name = 'sync_status') THEN
    EXECUTE $q$ SELECT count(*) FROM public.contact_inquiries WHERE sync_status <> 'synced' $q$ INTO unsent;
  END IF;
  IF unsent > 0 AND current_setting('app.allow_unsynced', true) IS DISTINCT FROM 'yes' THEN
    RAISE EXCEPTION 'Nothing was changed: % enquiry(ies) have not reached HubSpot. Fix the sync or copy them first, then set app.allow_unsynced to yes.', unsent;
  END IF;

  -- 1. the safety copy (no one can read it through the website)
  EXECUTE format('CREATE SCHEMA %I', backup);
  FOR r IN SELECT tablename FROM pg_tables WHERE schemaname = 'public' LOOP
    EXECUTE format('CREATE TABLE %I.%I AS TABLE public.%I', backup, r.tablename, r.tablename);
  END LOOP;
  EXECUTE format('REVOKE ALL ON SCHEMA %I FROM PUBLIC', backup);

  -- 2. remove the website's tables and functions (extensions are left alone)
  FOR r IN SELECT tablename FROM pg_tables WHERE schemaname = 'public' LOOP
    EXECUTE format('DROP TABLE IF EXISTS public.%I CASCADE', r.tablename);
  END LOOP;
  FOR r IN SELECT p.oid::regprocedure AS sig
             FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
            WHERE n.nspname = 'public' AND p.prokind = 'f'
              AND NOT EXISTS (SELECT 1 FROM pg_depend d WHERE d.objid = p.oid AND d.deptype = 'e') LOOP
    EXECUTE format('DROP FUNCTION IF EXISTS %s CASCADE', r.sig);
  END LOOP;

  -- 3. old file rules that let anyone read or change files
  DROP POLICY IF EXISTS "Allow public uploads to inquiry attachments" ON storage.objects;
  DROP POLICY IF EXISTS "Allow public read for inquiry attachments" ON storage.objects;
  DROP POLICY IF EXISTS "Allow file uploads for project files" ON storage.objects;
  DROP POLICY IF EXISTS "Allow uploads and read for site images" ON storage.objects;
  UPDATE storage.buckets SET public = false WHERE id = 'inquiry-attachments';

  RAISE NOTICE 'Reset done. The old tables are copied in the schema %.', backup;
END $reset$;

COMMIT;

-- The backup holds personal data (enquiries). Once you are sure you do not need it, delete it:
--   SELECT nspname FROM pg_namespace WHERE nspname LIKE 'backup\_%';
--   DROP SCHEMA backup_YYYYMMDD_HHMMSS CASCADE;
