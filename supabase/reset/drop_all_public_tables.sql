-- ============================================================================
-- DROP EVERY TABLE AND FUNCTION IN THE public SCHEMA
--
--   !!  DESTRUCTIVE. Permanently deletes all tables and data in `public`
--   !!  (inquiries, map pins, categories, website content...). It cannot be undone.
--   !!  Not touched: Supabase Auth users, Storage files, other schemas.
--
-- Use when you want a clean slate. Afterwards run supabase/migrations/20261201000000_baseline.sql.
-- Run once, on purpose, in Dashboard -> SQL Editor. Never place this file in supabase/migrations.
-- ============================================================================

DO $$
DECLARE r RECORD;
BEGIN
  FOR r IN SELECT tablename FROM pg_tables WHERE schemaname = 'public' LOOP
    EXECUTE format('DROP TABLE IF EXISTS public.%I CASCADE', r.tablename);
  END LOOP;
  FOR r IN SELECT p.oid::regprocedure AS sig
             FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
            WHERE n.nspname = 'public' AND p.prokind = 'f'
              AND NOT EXISTS (SELECT 1 FROM pg_depend d WHERE d.objid = p.oid AND d.deptype = 'e') LOOP
    EXECUTE format('DROP FUNCTION IF EXISTS %s CASCADE', r.sig);
  END LOOP;
END $$;
