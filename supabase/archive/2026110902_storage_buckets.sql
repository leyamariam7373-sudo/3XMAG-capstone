-- ============================================================================
-- 3XMAG Technologies — Storage Buckets & Access Policies Migration
-- Run in: Supabase Dashboard → SQL Editor → New Query
-- Migration: 2026110902_storage_buckets.sql
-- ============================================================================

-- 1. Create the 3 required Storage Buckets
INSERT INTO storage.buckets (id, name, public) VALUES 
    ('inquiry-attachments', 'inquiry-attachments', true),
    ('project-files', 'project-files', true),
    ('site-images', 'site-images', true)
ON CONFLICT (id) DO UPDATE SET public = true;

-- 2. Allow file uploads into these buckets (Idempotent policy creation)
DROP POLICY IF EXISTS "Allow public uploads to inquiry attachments" ON storage.objects;
CREATE POLICY "Allow public uploads to inquiry attachments" 
ON storage.objects FOR INSERT 
WITH CHECK (bucket_id = 'inquiry-attachments');

DROP POLICY IF EXISTS "Allow public read for inquiry attachments" ON storage.objects;
CREATE POLICY "Allow public read for inquiry attachments" 
ON storage.objects FOR SELECT 
USING (bucket_id = 'inquiry-attachments');

DROP POLICY IF EXISTS "Allow file uploads for project files" ON storage.objects;
CREATE POLICY "Allow file uploads for project files" 
ON storage.objects FOR ALL 
USING (bucket_id = 'project-files')
WITH CHECK (bucket_id = 'project-files');

DROP POLICY IF EXISTS "Allow uploads and read for site images" ON storage.objects;
CREATE POLICY "Allow uploads and read for site images" 
ON storage.objects FOR ALL 
USING (bucket_id = 'site-images')
WITH CHECK (bucket_id = 'site-images');
