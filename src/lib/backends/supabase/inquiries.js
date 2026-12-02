/**
 * backends/supabase/inquiries.js: saves a website inquiry (table `contact_inquiries`).
 *
 * The website only CAPTURES inquiries. Copying them to HubSpot is done server-side by a Database Webhook that calls the
 * `sync-hubspot` Edge Function, so there is nothing to trigger from the browser. Following up on inquiries happens in
 * HubSpot; this module has no update API, and its only read gives the admin the PROJECT details (where, what kind of work,
 * which industry) so a new project can be started from an inquiry. It never returns names, emails, phones or messages.
 *
 * Interface:
 *   add(entry) -> Promise<{ success: boolean, inquiry?, duplicate?, error? }>
 *   listForProjects() -> Promise<{ ok: boolean, items?, error? }>   (admin only: the database allows signed-in staff to read)
 */

import { supabase } from '../../supabase';

const TABLE = 'contact_inquiries';

/**
 * Convert a camelCase entry (as built by AppContext) to the table's snake_case row.
 * Not sent on purpose: created_at and consent_timestamp (database clock), hubspot_contact_id and
 * hubspot_created_by_sync (set only by the server; the database refuses rows that pre-fill them).
 */
const toRow = (e) => ({
  id:                       e.id,
  name:                     e.name,
  email:                    e.email,
  phone:                    e.phone || null,
  notes:                    e.comments || null,
  kmz_file_path:            e.kmzFilePath || null,
  kmz_public_url:           e.kmzPublicUrl || null,
  kmz_file_name:            e.kmzFileName || null,
  organization:             e.organization || null,
  job_title:                e.jobTitle || null,
  company_domain:           e.companyDomain || null,
  industry:                 e.industry || null,
  project_type:             e.projectType || null,
  project_location:         e.projectLocation || null,
  timeline:                 e.timeline || null,
  budget_range:             e.budgetRange || null,
  services_of_interest:     e.servicesOfInterest || [],
  preferred_contact_method: e.preferredContactMethod || null,
  page_path:                e.pagePath || null,
  referrer:                 e.referrer || null,
  utm_source:               e.utm?.source ?? null,
  utm_medium:               e.utm?.medium ?? null,
  utm_campaign:             e.utm?.campaign ?? null,
  utm_term:                 e.utm?.term ?? null,
  utm_content:              e.utm?.content ?? null,
  marketing_consent:        Boolean(e.marketingConsent),
  consent_text:             e.consentText ?? null,
});

/**
 * Insert a new inquiry. Idempotent on `id` (a UUID made in the browser): re-sending the same submission
 * (double click, network retry) is reported as success, never stored twice.
 */
export const add = async (entry) => {
  if (!supabase) {
    return { success: false, error: 'We could not confirm receipt of your enquiry. Please try again or email pablo@3xmag.ca.' };
  }

  const { error } = await supabase.from(TABLE).insert([toRow(entry)]);

  // 23505 = unique violation on id: this exact submission is already stored.
  if (error && error.code === '23505') return { success: true, inquiry: entry, duplicate: true };

  if (error) {
    console.error('[backend:inquiries] add error:', error.code || '', error.message);
    return { success: false, error: 'We could not confirm receipt of your enquiry. Please try again or email pablo@3xmag.ca.' };
  }
  return { success: true, inquiry: entry };
};

/** Admin: the newest website inquiries, project details only. */
export const listForProjects = async () => {
  if (!supabase) return { ok: false, error: 'The database is not connected.' };
  const { data, error } = await supabase.from(TABLE)
    .select('id, created_at, industry, project_type, project_location, timeline')
    .eq('source', 'website')
    .order('created_at', { ascending: false })
    .limit(100);
  if (error) {
    console.warn('[backend:inquiries] list notice:', error.code || '', error.message);
    return { ok: false, error: 'Could not load the inquiries. Check that you are signed in.' };
  }
  // an inquiry with no project details has nothing to start a project from
  return { ok: true, items: (data || []).filter((r) => r.project_location || r.project_type || r.industry) };
};
