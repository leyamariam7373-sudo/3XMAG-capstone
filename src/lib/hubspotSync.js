/**
 * hubspotSync.js — CRM sync facade (browser side)
 *
 * The browser never talks to HubSpot and never sees a HubSpot credential.
 * It only asks the server-side `hubspot-sync` Supabase Edge Function to process
 * an already-stored inquiry. That function is idempotent per inquiry, so calling
 * it twice (or racing with the scheduled retry) can never create duplicates.
 *
 * To replace HubSpot, swap this module's implementation; callers only use
 * requestInquirySync().
 */

import { supabase, isSupabaseConfigured } from './supabase';

/**
 * Fire-and-forget by design: the inquiry is already saved, and any failure here is
 * recorded server-side (sync_status) and retried by the scheduler.
 * @param {string} inquiryId
 * @returns {Promise<{ ok: boolean, status?: string }>}
 */
export const requestInquirySync = async (inquiryId) => {
  if (!isSupabaseConfigured || !supabase) return { ok: false, status: 'unconfigured' };
  try {
    const { data, error } = await supabase.functions.invoke('hubspot-sync', { body: { inquiryId } });
    if (error) return { ok: false, status: 'failed' };
    return { ok: Boolean(data?.ok), status: data?.status };
  } catch {
    return { ok: false, status: 'failed' };
  }
};
