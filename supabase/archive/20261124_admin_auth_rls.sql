-- ============================================================================
-- 3XMAG Technologies — Admin authentication: tighten row-level security
-- Migration: 20261124_admin_auth_rls.sql   (idempotent, safe to re-run)
-- Run in: Supabase Dashboard -> SQL Editor
--
-- Before: every website table was readable AND writable by anyone holding the public anon key.
-- After:  the public site can still READ what it displays; only signed-in admins
--         (Supabase Auth role `authenticated`) can write.
--
-- REQUIRED MANUAL STEP (Dashboard): Authentication -> Sign In / Providers -> Email ->
-- turn OFF "Allow new users to sign up". Otherwise anyone could register and become an
-- "authenticated" admin. Create the admin users by hand in Authentication -> Users.
-- ============================================================================

-- ── Website tables: public read, admin-only write ──────────────────────────
DO $$
DECLARE t TEXT;
BEGIN
  FOREACH t IN ARRAY ARRAY['categories', 'projects', 'site_content'] LOOP
    EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', t);
    EXECUTE format('DROP POLICY IF EXISTS %I ON public.%I', t || '_all_access', t);
    EXECUTE format('DROP POLICY IF EXISTS %I ON public.%I', t || '_public_read', t);
    EXECUTE format('DROP POLICY IF EXISTS %I ON public.%I', t || '_admin_write', t);
    EXECUTE format('CREATE POLICY %I ON public.%I FOR SELECT TO anon, authenticated USING (true)', t || '_public_read', t);
    EXECUTE format('CREATE POLICY %I ON public.%I FOR ALL TO authenticated USING (true) WITH CHECK (true)', t || '_admin_write', t);
  END LOOP;
END $$;

-- Content revision history is admin-only (including reads).
ALTER TABLE public.content_revisions ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS content_revisions_all_access ON public.content_revisions;
DROP POLICY IF EXISTS content_revisions_admin ON public.content_revisions;
CREATE POLICY content_revisions_admin ON public.content_revisions
  FOR ALL TO authenticated USING (true) WITH CHECK (true);

-- Inquiries stay insert-only for the public key (unchanged); admins read through
-- inquiry_sync_health() counts. Nobody reads inquiry rows with the anon key.
ALTER TABLE public.inquiries ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS inquiries_all_access ON public.inquiries;
DROP POLICY IF EXISTS "Allow public insert" ON public.inquiries;
DROP POLICY IF EXISTS "Allow authenticated select" ON public.inquiries;
DROP POLICY IF EXISTS "Allow authenticated update" ON public.inquiries;
DROP POLICY IF EXISTS "Allow authenticated delete" ON public.inquiries;
DROP POLICY IF EXISTS inquiries_public_insert ON public.inquiries;
CREATE POLICY inquiries_public_insert ON public.inquiries
  FOR INSERT TO anon, authenticated WITH CHECK (true);

-- ── Storage ────────────────────────────────────────────────────────────────
-- site-images: anyone may view (the site displays them); only admins may add / change / delete.
DROP POLICY IF EXISTS "Allow uploads and read for site images" ON storage.objects;
DROP POLICY IF EXISTS "site images public read" ON storage.objects;
DROP POLICY IF EXISTS "site images admin write" ON storage.objects;
CREATE POLICY "site images public read" ON storage.objects
  FOR SELECT TO anon, authenticated USING (bucket_id = 'site-images');
CREATE POLICY "site images admin write" ON storage.objects
  FOR ALL TO authenticated USING (bucket_id = 'site-images') WITH CHECK (bucket_id = 'site-images');

-- project-files bucket is no longer used by the app: remove its open policy.
DROP POLICY IF EXISTS "Allow file uploads for project files" ON storage.objects;
-- inquiry-attachments keeps: public upload (visitors attach boundary files) + public read.
