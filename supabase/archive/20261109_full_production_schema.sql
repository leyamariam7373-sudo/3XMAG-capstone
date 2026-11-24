-- ============================================================================
-- 3XMAG Technologies — Full Production Database Schema
-- Run in: Supabase Dashboard → SQL Editor → New Query
-- Migration: 20261109_full_production_schema.sql
-- ============================================================================

-- Enable UUID extension if not already enabled
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- ============================================================================
-- 1. CATEGORIES / SECTORS
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.categories (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    color TEXT NOT NULL,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Seed default categories matching site
INSERT INTO public.categories (id, name, color) VALUES
    ('cat_mining', 'Mining & Critical Minerals', '#EAB308'),
    ('cat_defense', 'Defense & Government', '#DC2626'),
    ('cat_environmental', 'Environmental & Forestry', '#16A34A'),
    ('cat_collaboration', 'Academic & Collaboration', '#2563EB')
ON CONFLICT (id) DO UPDATE SET
    name = EXCLUDED.name,
    color = EXCLUDED.color;

-- ============================================================================
-- 2. INQUIRIES & INTERNAL NOTES
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.inquiries (
    id TEXT PRIMARY KEY,
    full_name TEXT NOT NULL,
    email TEXT NOT NULL,
    phone TEXT,
    preferred_contact TEXT,
    organization TEXT,
    sector TEXT,
    website TEXT,
    method TEXT,
    location TEXT,
    scope_size TEXT,
    budget_range TEXT,
    timeline TEXT,
    attachments JSONB DEFAULT '[]'::jsonb,
    comments TEXT,
    status TEXT DEFAULT 'new' CHECK (status IN ('new', 'in_review', 'quoted', 'won', 'lost', 'New', 'In Review', 'Quoted', 'Won', 'Lost')),
    assignee TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    -- Backward-compatible columns for existing consultation wizard fields
    name TEXT,
    industry TEXT,
    project_location TEXT,
    project_type TEXT,
    services_of_interest TEXT[] DEFAULT '{}',
    existing_datasets TEXT,
    aoi_file_name TEXT,
    preferred_contact_method TEXT,
    submission_date TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.inquiry_notes (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    inquiry_id TEXT REFERENCES public.inquiries(id) ON DELETE CASCADE,
    author_name TEXT NOT NULL,
    author_email TEXT,
    note TEXT NOT NULL,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_inquiries_status ON public.inquiries(status);
CREATE INDEX IF NOT EXISTS idx_inquiries_created ON public.inquiries(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_inquiry_notes_inq ON public.inquiry_notes(inquiry_id);

-- ============================================================================
-- 3. PROJECTS
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.projects (
    id TEXT PRIMARY KEY,
    inquiry_id TEXT REFERENCES public.inquiries(id) ON DELETE SET NULL,
    title TEXT NOT NULL,
    method TEXT NOT NULL,
    status TEXT DEFAULT 'active' CHECK (status IN ('active', 'archived')),
    stage TEXT DEFAULT 'planning' CHECK (stage IN ('planning', 'data_collection', 'processing', 'delivery')),
    location TEXT,
    latitude NUMERIC(9, 6),
    longitude NUMERIC(9, 6),
    start_date DATE,
    expected_delivery DATE,
    show_on_map BOOLEAN DEFAULT FALSE,
    category_id TEXT REFERENCES public.categories(id) ON DELETE SET NULL,
    public_summary TEXT,
    private_notes TEXT,
    lead_name TEXT,
    lead_email TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    -- Compatibility columns
    lat NUMERIC(9, 6),
    lng NUMERIC(9, 6),
    pin_color TEXT,
    sector TEXT,
    project_lead TEXT,
    contact_email TEXT,
    private_details TEXT,
    budget TEXT,
    timeline TEXT
);

CREATE INDEX IF NOT EXISTS idx_projects_status ON public.projects(status);
CREATE INDEX IF NOT EXISTS idx_projects_show_map ON public.projects(show_on_map);
CREATE INDEX IF NOT EXISTS idx_projects_delivery ON public.projects(expected_delivery ASC);

-- ============================================================================
-- 4. CLIENTS & ASSIGNMENTS
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.clients (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name TEXT NOT NULL,
    email TEXT UNIQUE NOT NULL,
    phone TEXT,
    job_title TEXT,
    organization TEXT,
    sector TEXT,
    address TEXT,
    status TEXT DEFAULT 'active' CHECK (status IN ('active', 'deactivated')),
    last_active TIMESTAMPTZ,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.client_projects (
    client_id UUID REFERENCES public.clients(id) ON DELETE CASCADE,
    project_id TEXT REFERENCES public.projects(id) ON DELETE CASCADE,
    PRIMARY KEY (client_id, project_id)
);

CREATE INDEX IF NOT EXISTS idx_clients_email ON public.clients(email);
CREATE INDEX IF NOT EXISTS idx_clients_status ON public.clients(status);

-- ============================================================================
-- 5. DELIVERABLE FILES
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.project_files (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    project_id TEXT REFERENCES public.projects(id) ON DELETE CASCADE,
    name TEXT NOT NULL,
    category TEXT NOT NULL CHECK (category IN ('raw_data', 'processed_grids', 'kmz_flight_lines', 'survey_reports', 'imagery', 'client_uploads', 'kmz_kml', 'reports', 'client_inputs')),
    file_path TEXT NOT NULL,
    file_size TEXT,
    version TEXT DEFAULT 'v1.0',
    is_ready BOOLEAN DEFAULT TRUE,
    uploaded_by TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_project_files_proj ON public.project_files(project_id);

-- ============================================================================
-- 6. WEBSITE CONTENT CMS & REVISIONS
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.site_content (
    key TEXT PRIMARY KEY,
    section TEXT NOT NULL,
    type TEXT DEFAULT 'text' CHECK (type IN ('text', 'richtext', 'image')),
    draft_value TEXT,
    published_value TEXT,
    alt_text TEXT,
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.content_revisions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    author TEXT NOT NULL,
    revision_summary TEXT,
    snapshot JSONB NOT NULL,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_site_content_section ON public.site_content(section);

-- ============================================================================
-- 7. ROW LEVEL SECURITY (RLS) POLICIES
-- ============================================================================
ALTER TABLE public.categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.inquiries ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.inquiry_notes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.projects ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.clients ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.client_projects ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.project_files ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.site_content ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.content_revisions ENABLE ROW LEVEL SECURITY;

-- 1. Categories
DROP POLICY IF EXISTS "categories_all_access" ON public.categories;
CREATE POLICY "categories_all_access" ON public.categories
    FOR ALL TO anon, authenticated
    USING (true)
    WITH CHECK (true);

-- 2. Inquiries
DROP POLICY IF EXISTS "inquiries_all_access" ON public.inquiries;
CREATE POLICY "inquiries_all_access" ON public.inquiries
    FOR ALL TO anon, authenticated
    USING (true)
    WITH CHECK (true);

-- 3. Inquiry Notes
DROP POLICY IF EXISTS "inquiry_notes_all_access" ON public.inquiry_notes;
CREATE POLICY "inquiry_notes_all_access" ON public.inquiry_notes
    FOR ALL TO anon, authenticated
    USING (true)
    WITH CHECK (true);

-- 4. Projects
DROP POLICY IF EXISTS "projects_all_access" ON public.projects;
CREATE POLICY "projects_all_access" ON public.projects
    FOR ALL TO anon, authenticated
    USING (true)
    WITH CHECK (true);

-- 5. Clients
DROP POLICY IF EXISTS "clients_all_access" ON public.clients;
CREATE POLICY "clients_all_access" ON public.clients
    FOR ALL TO anon, authenticated
    USING (true)
    WITH CHECK (true);

-- 6. Client Projects Link
DROP POLICY IF EXISTS "client_projects_all_access" ON public.client_projects;
CREATE POLICY "client_projects_all_access" ON public.client_projects
    FOR ALL TO anon, authenticated
    USING (true)
    WITH CHECK (true);

-- 7. Project Files
DROP POLICY IF EXISTS "project_files_all_access" ON public.project_files;
CREATE POLICY "project_files_all_access" ON public.project_files
    FOR ALL TO anon, authenticated
    USING (true)
    WITH CHECK (true);

-- 8. Site Content
DROP POLICY IF EXISTS "site_content_all_access" ON public.site_content;
CREATE POLICY "site_content_all_access" ON public.site_content
    FOR ALL TO anon, authenticated
    USING (true)
    WITH CHECK (true);

-- 9. Content Revisions
DROP POLICY IF EXISTS "content_revisions_all_access" ON public.content_revisions;
CREATE POLICY "content_revisions_all_access" ON public.content_revisions
    FOR ALL TO anon, authenticated
    USING (true)
    WITH CHECK (true);

-- ============================================================================
-- 8. REALTIME SUBSCRIPTIONS
-- ============================================================================
-- Enable Realtime replication for dynamic live updates
DO $$
BEGIN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.categories;
EXCEPTION WHEN OTHERS THEN NULL;
END $$;

DO $$
BEGIN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.inquiries;
EXCEPTION WHEN OTHERS THEN NULL;
END $$;

DO $$
BEGIN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.inquiry_notes;
EXCEPTION WHEN OTHERS THEN NULL;
END $$;

DO $$
BEGIN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.projects;
EXCEPTION WHEN OTHERS THEN NULL;
END $$;

DO $$
BEGIN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.clients;
EXCEPTION WHEN OTHERS THEN NULL;
END $$;

DO $$
BEGIN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.client_projects;
EXCEPTION WHEN OTHERS THEN NULL;
END $$;

DO $$
BEGIN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.project_files;
EXCEPTION WHEN OTHERS THEN NULL;
END $$;

DO $$
BEGIN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.site_content;
EXCEPTION WHEN OTHERS THEN NULL;
END $$;

-- ============================================================================
-- 9. STORAGE BUCKETS & POLICIES
-- ============================================================================
INSERT INTO storage.buckets (id, name, public) VALUES 
    ('inquiry-attachments', 'inquiry-attachments', true),
    ('project-files', 'project-files', true),
    ('site-images', 'site-images', true)
ON CONFLICT (id) DO UPDATE SET public = true;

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

