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

// ─── Field mappers ────────────────────────────────────────────────────────────

/**
 * Convert a camelCase entry (as built by AppContext) to a Supabase snake_case row.
 */
const toRow = (entry) => ({
  id:                       entry.id,
  name:                     entry.name,
  email:                    entry.email,
  phone:                    entry.phone ?? null,
  organization:             entry.organization ?? null,
  industry:                 entry.industry,
  project_location:         entry.projectLocation,
  project_type:             entry.projectType,
  timeline:                 entry.timeline,
  budget_range:             entry.budgetRange,
  services_of_interest:     entry.servicesOfInterest,
  existing_datasets:        entry.existingDatasetsAvailable ?? null,
  aoi_file_name:            entry.areaOfInterestFileName ?? null,
  preferred_contact_method: entry.preferredContactMethod,
  status:                   entry.status,
  submission_date:          entry.submissionDate,
});

/**
 * Add camelCase aliases to a snake_case Supabase row so both the admin table
 * and legacy UI properties work without changes.
 */
const normalize = (row) => ({
  ...row,
  submissionDate:            row.submission_date,
  projectLocation:           row.project_location,
  projectType:               row.project_type,
  budgetRange:               row.budget_range,
  servicesOfInterest:        row.services_of_interest,
  existingDatasetsAvailable: row.existing_datasets,
  areaOfInterestFileName:    row.aoi_file_name,
  preferredContactMethod:    row.preferred_contact_method,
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
  const { error } = await supabase
    .from(TABLE)
    .insert([toRow(entry)]);

  if (error) {
    console.error('[supabaseBackend] add error:', error.message);
    return { success: false, error: 'Failed to save your inquiry. Please try again.' };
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
