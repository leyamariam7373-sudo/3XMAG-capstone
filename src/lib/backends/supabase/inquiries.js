/**
 * supabaseBackend.js
 *
 * Supabase-based backend for website inquiry capture.
 * Owns all field mapping between camelCase (React) and snake_case (Supabase),
 * as well as the Supabase SDK calls.
 *
 * The website only CAPTURES inquiries. Reading, triaging and following up on
 * them happens in HubSpot; this module deliberately has no list/update API.
 *
 * Interface:
 *   add(entry) → Promise<{ success: boolean, inquiry?, error? }>
 */

import { supabase } from '../supabase';

const TABLE = 'inquiries';

// Columns introduced by 20261123_hubspot_sync.sql. If that migration has not been
// applied yet we retry without them so a lead is never lost.
const INTEGRATION_COLUMNS = [
  'submission_id', 'job_title', 'company_domain', 'page_path', 'referrer',
  'utm_source', 'utm_medium', 'utm_campaign', 'utm_term', 'utm_content',
  'marketing_consent', 'consent_text', 'consent_timestamp', 'attachments',
];

/**
 * Convert a camelCase entry (as built by AppContext) to a Supabase snake_case row.
 * Timestamps and status are left to database defaults (created_at / submission_date, sync_status).
 */
const toRow = (entry) => ({
  id:                       entry.id,
  submission_id:            entry.submissionId,
  full_name:                entry.name,
  email:                    entry.email,
  phone:                    entry.phone || null,
  job_title:                entry.jobTitle || null,
  organization:             entry.organization || null,
  company_domain:           entry.companyDomain || null,
  industry:                 entry.industry ?? null,
  project_type:             entry.projectType ?? 'UAV Survey',
  project_location:         entry.projectLocation ?? 'Canada',
  scope_size:               entry.surveySize ?? (Array.isArray(entry.servicesOfInterest) ? entry.servicesOfInterest.join(', ') : null),
  timeline:                 entry.timeline,
  budget_range:             entry.budgetRange,
  services_of_interest:     entry.servicesOfInterest || [],
  existing_datasets:        entry.existingDatasetsAvailable || null,
  comments:                 entry.comments || null,
  aoi_file_name:            entry.areaOfInterestFileName ?? null,
  attachments:              entry.attachments ?? [],
  preferred_contact_method: entry.preferredContactMethod ?? 'Email',
  page_path:                entry.pagePath || null,
  referrer:                 entry.referrer || null,
  utm_source:               entry.utm?.source ?? null,
  utm_medium:               entry.utm?.medium ?? null,
  utm_campaign:             entry.utm?.campaign ?? null,
  utm_term:                 entry.utm?.term ?? null,
  utm_content:              entry.utm?.content ?? null,
  marketing_consent:        Boolean(entry.marketingConsent),
  consent_text:             entry.consentText ?? null,
  consent_timestamp:        entry.consentTimestamp ?? null,
});

/**
 * Insert a new inquiry. Idempotent on `submission_id`: re-sending the same
 * submission (double click, network retry) is reported as success, never as a second row.
 */
export const add = async (entry) => {
  if (!supabase) {
    return { success: false, error: 'The inquiry service is not configured. Please email us directly.' };
  }

  const row = toRow(entry);
  let { error } = await supabase.from(TABLE).insert([row]);

  // PGRST204 = a column in the payload is missing from the table (migration not applied yet).
  if (error && (error.code === 'PGRST204' || /column .* does not exist|schema cache/i.test(error.message))) {
    console.warn('[supabaseBackend] add: integration columns missing; apply 20261123_hubspot_sync.sql. Retrying without them.');
    const legacyRow = Object.fromEntries(Object.entries(row).filter(([k]) => !INTEGRATION_COLUMNS.includes(k)));
    ({ error } = await supabase.from(TABLE).insert([legacyRow]));
  }

  // 23505 = unique violation on submission_id (or id): this exact submission is already stored.
  if (error && error.code === '23505') return { success: true, inquiry: entry, duplicate: true };

  if (error) {
    console.error('[supabaseBackend] add error:', error.code || '', error.message);
    return { success: false, error: 'Failed to save your inquiry. Please try again.' };
  }

  return { success: true, inquiry: entry };
};
