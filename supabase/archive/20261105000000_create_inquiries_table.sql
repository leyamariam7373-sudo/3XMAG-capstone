-- ============================================================
-- 3XMAG Technologies — Minimal Inquiries Schema
-- Clean setup for the website consultation wizard & intake
-- ============================================================

CREATE TABLE IF NOT EXISTS public.inquiries (
  id                       TEXT        PRIMARY KEY,
  name                     TEXT        NOT NULL,
  email                    TEXT        NOT NULL,
  phone                    TEXT,
  organization             TEXT,
  industry                 TEXT        NOT NULL,
  project_location         TEXT        NOT NULL,
  project_type             TEXT        NOT NULL,
  timeline                 TEXT        NOT NULL,
  budget_range             TEXT        NOT NULL,
  services_of_interest     TEXT[]      NOT NULL DEFAULT '{}',
  existing_datasets        TEXT,
  aoi_file_name            TEXT,
  preferred_contact_method TEXT        NOT NULL,
  status                   TEXT        NOT NULL DEFAULT 'New',
  submission_date          TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Fast lookup indexes for status filtering and reverse-chronological ordering
CREATE INDEX IF NOT EXISTS idx_inquiries_status ON public.inquiries(status);
CREATE INDEX IF NOT EXISTS idx_inquiries_date   ON public.inquiries(submission_date DESC);

-- Enable Row Level Security (RLS)
ALTER TABLE public.inquiries ENABLE ROW LEVEL SECURITY;

-- Allow anonymous visitors and authenticated users to submit inquiries
DROP POLICY IF EXISTS "Allow public insert" ON public.inquiries;
DROP POLICY IF EXISTS "inquiries_public_insert" ON public.inquiries;
CREATE POLICY "Allow public insert" ON public.inquiries
  FOR INSERT TO anon, authenticated
  WITH CHECK (true);

-- Allow authenticated users to view, update, and manage inquiries
DROP POLICY IF EXISTS "Allow authenticated select" ON public.inquiries;
CREATE POLICY "Allow authenticated select" ON public.inquiries
  FOR SELECT TO authenticated
  USING (true);

DROP POLICY IF EXISTS "Allow authenticated update" ON public.inquiries;
CREATE POLICY "Allow authenticated update" ON public.inquiries
  FOR UPDATE TO authenticated
  USING (true);

DROP POLICY IF EXISTS "Allow authenticated delete" ON public.inquiries;
CREATE POLICY "Allow authenticated delete" ON public.inquiries
  FOR DELETE TO authenticated
  USING (true);

