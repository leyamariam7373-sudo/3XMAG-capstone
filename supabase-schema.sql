-- ============================================================
--  3XMAG Technologies — Supabase Schema
--  Run this in: Supabase Dashboard → SQL Editor → New Query
-- ============================================================

CREATE TABLE IF NOT EXISTS inquiries (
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

-- Index for fast status/date filtering in the admin view
CREATE INDEX IF NOT EXISTS idx_inquiries_status ON inquiries(status);
CREATE INDEX IF NOT EXISTS idx_inquiries_date   ON inquiries(submission_date DESC);

-- Row Level Security — allow public inserts (form submissions),
-- restrict reads/updates to authenticated users (your admin login)
ALTER TABLE inquiries ENABLE ROW LEVEL SECURITY;

-- Anyone can INSERT (submit the contact form)
CREATE POLICY "Allow public insert" ON inquiries
  FOR INSERT TO anon WITH CHECK (true);

-- Only authenticated users can SELECT / UPDATE (admin dashboard)
CREATE POLICY "Allow authenticated select" ON inquiries
  FOR SELECT TO authenticated USING (true);

CREATE POLICY "Allow authenticated update" ON inquiries
  FOR UPDATE TO authenticated USING (true);
