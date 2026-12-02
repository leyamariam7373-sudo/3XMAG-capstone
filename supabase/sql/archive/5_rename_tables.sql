-- ============================================================================
-- OPTIONAL STEP 5: give the five website tables clearer names, KEEPING ALL THEIR DATA.
-- Only needed on a database that was set up before the rename (a new project made with 2_setup.sql already has them).
--
--   inquiries          ->  contact_inquiries
--   projects           ->  map_projects
--   categories         ->  project_categories
--   site_content       ->  website_content
--   content_revisions  ->  website_content_history
--
-- Do these four things, in this order, and do them together (a few minutes apart is fine):
--   1. Run this file (Dashboard -> SQL Editor).
--   2. Run 2_setup.sql again. It is safe to repeat, and it refreshes the functions that mention the table names.
--   3. Deploy the sync-hubspot function again so it uses the new name:   supabase functions deploy sync-hubspot
--      (and hubspot-webhook too, if you use it)
--   4. Run   node scripts/verify-setup.mjs   to check everything.
-- Until step 3 is done, a new inquiry is saved but is not sent to HubSpot yet; it is picked up by the 5-minute retry
-- once the function is deployed.
--
-- Safe to run twice: a table that is already renamed is left alone. Nothing is deleted. Indexes, security rules,
-- triggers (including the HubSpot one) and the live-update setting move with their table.
-- ============================================================================

DO $$
DECLARE pair TEXT[];
BEGIN
  FOREACH pair SLICE 1 IN ARRAY ARRAY[
    ['inquiries', 'contact_inquiries'],
    ['projects', 'map_projects'],
    ['categories', 'project_categories'],
    ['site_content', 'website_content'],
    ['content_revisions', 'website_content_history']
  ] LOOP
    IF to_regclass('public.' || pair[1]) IS NOT NULL AND to_regclass('public.' || pair[2]) IS NULL THEN
      EXECUTE format('ALTER TABLE public.%I RENAME TO %I', pair[1], pair[2]);
    END IF;
  END LOOP;
END $$;

-- let the API see the new names straight away
NOTIFY pgrst, 'reload schema';

-- Check: all five new names should be listed.
SELECT tablename FROM pg_tables
 WHERE schemaname = 'public' AND tablename IN ('contact_inquiries', 'map_projects', 'project_categories', 'website_content', 'website_content_history')
 ORDER BY tablename;
