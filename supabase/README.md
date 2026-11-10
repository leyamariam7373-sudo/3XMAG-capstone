# 3XMAG Technologies — Supabase Setup

This directory contains the database migration for 3XMAG's inquiry intake system.

## Setup Instructions

### 1. Apply Schema via Supabase Dashboard
1. Go to your **Supabase Dashboard** -> **SQL Editor** -> **New Query**.
2. Run the SQL script from `supabase/migrations/20261105000000_create_inquiries_table.sql`.
3. The `inquiries` table is created with Row Level Security (RLS) configured:
   - **Public Insert**: Anonymous website visitors can submit the consultation wizard (`anon` and `authenticated` role).
   - **Authenticated Access**: Authenticated administrators can read, update, and manage inquiry records.

### 2. Environment Variables
Add your Supabase project credentials in `.env`:
```env
VITE_SUPABASE_URL=https://your-project.supabase.co
VITE_SUPABASE_ANON_KEY=your-anon-key
```

If Supabase credentials are not provided or connection fails, the application automatically falls back to local storage and mock state, ensuring zero disruption.
