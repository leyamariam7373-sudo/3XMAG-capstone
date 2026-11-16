/**
 * supabaseBackend.js
 *
 * Supabase-based backend for inquiry data.
 * Owns all field mapping between camelCase (React) and snake_case (Supabase),
 * as well as all Supabase SDK calls.
 *
 * Interface:
 *   getAll()                       → Promise<Inquiry[]>
 *   add(entry)                     → Promise<{ success: boolean, inquiry?, error? }>
 *   updateStatus(id, newStatus)    → Promise<void>
 */

import { supabase } from '../supabase';

const TABLE = 'inquiries';

const getInsertErrorMessage = (error) => {
  switch (error.code) {
    case '42501':
      return 'Supabase denied the insert. Check that the public.inquiries table grants INSERT to anon and has an INSERT row-level security policy for anon.';
    case '42P01':
    case 'PGRST205':
      return 'The public.inquiries table was not found. Run supabase-schema.sql in the Supabase project configured for this app.';
    case 'PGRST204':
      return 'The inquiries table does not match the app schema. Check the table columns against supabase-schema.sql.';
    case '23502':
    case '22P02':
    case '23514':
      return 'Supabase rejected an inquiry field value. Check the table column types and required fields against supabase-schema.sql.';
    case '401':
    case 'PGRST301':
      return 'Supabase rejected the API credentials. Verify the project URL and publishable key in .env, then restart the dev server.';
    default:
      return `Supabase could not save the inquiry${error.code ? ` (${error.code})` : ''}. Check the browser console for details.`;
  }
};

// ─── Field mappers ────────────────────────────────────────────────────────────

/**
 * Convert a camelCase entry (as built by AppContext) to a Supabase snake_case row.
 */
const toRow = (entry) => ({
  id:                       entry.id,
  full_name:                entry.name,
  name:                     entry.name,
  email:                    entry.email,
  phone:                    entry.phone ?? null,
  preferred_contact:        entry.preferredContactMethod ?? 'Email',
  preferred_contact_method: entry.preferredContactMethod ?? 'Email',
  organization:             entry.organization ?? null,
  sector:                   entry.industry ?? null,
  industry:                 entry.industry ?? null,
  method:                   entry.projectType ?? 'UAV Survey',
  project_type:             entry.projectType ?? 'UAV Survey',
  location:                 entry.projectLocation ?? 'Canada',
  project_location:         entry.projectLocation ?? 'Canada',
  scope_size:               entry.surveySize ?? (Array.isArray(entry.servicesOfInterest) ? entry.servicesOfInterest.join(', ') : null),
  timeline:                 entry.timeline,
  budget_range:             entry.budgetRange,
  services_of_interest:     entry.servicesOfInterest || [],
  existing_datasets:        entry.existingDatasetsAvailable ?? null,
  aoi_file_name:            entry.areaOfInterestFileName ?? null,
  comments:                 entry.comments ?? null,
  status:                   (entry.status || 'new').toLowerCase().replace(/\s+/g, '_'),
  submission_date:          entry.submissionDate || new Date().toISOString(),
  created_at:               entry.submissionDate || new Date().toISOString(),
});

/**
 * Add camelCase aliases to a snake_case Supabase row so both the admin table
 * and legacy UI properties work without changes.
 */
const normalize = (row) => ({
  ...row,
  name:                      row.full_name || row.name || 'Anonymous Client',
  submissionDate:            row.created_at || row.submission_date,
  projectLocation:           row.location || row.project_location,
  projectType:               row.method || row.project_type,
  industry:                  row.sector || row.industry || 'Mining & Minerals',
  budgetRange:               row.budget_range,
  servicesOfInterest:        row.services_of_interest || [],
  existingDatasetsAvailable: row.existing_datasets,
  areaOfInterestFileName:    row.aoi_file_name,
  preferredContactMethod:    row.preferred_contact || row.preferred_contact_method,
});

// ─── Backend implementation ───────────────────────────────────────────────────

/** Fetch all inquiries ordered newest-first. */
export const getAll = async () => {
  const { data, error } = await supabase
    .from(TABLE)
    .select('*')
    .order('submission_date', { ascending: false });

  if (error) {
    console.error('[supabaseBackend] getAll error:', error.message);
    throw error;
  }

  return (data ?? []).map(normalize);
};

/**
 * Insert a new inquiry.
 * `entry` is the fully-formed camelCase object assembled by AppContext.
 * Returns `{ success, inquiry }` on success or `{ success: false, error }` on failure.
 */
export const add = async (entry) => {
  if (!supabase) {
    return {
      success: false,
      error: 'Supabase is not configured. Add VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY to .env, then restart the dev server.',
    };
  }

  const { error } = await supabase
    .from(TABLE)
    .insert([toRow(entry)]);

  if (error) {
    console.error('[supabaseBackend] add error:', error);
    return { success: false, error: getInsertErrorMessage(error) };
  }

  return { success: true, inquiry: entry };
};

/** Update the status column of a single row. */
export const updateStatus = async (id, newStatus) => {
  const { error } = await supabase
    .from(TABLE)
    .update({ status: newStatus })
    .eq('id', id);

  if (error) {
    console.error('[supabaseBackend] updateStatus error:', error.message);
  }
};
