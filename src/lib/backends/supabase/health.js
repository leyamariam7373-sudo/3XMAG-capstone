/**
 * backends/supabase/health.js: HubSpot link health for the admin dashboard.
 * See backends/README.md for the contract.
 */

import { supabase, isSupabaseConfigured } from '../../supabase';

/**
 * Counts of inquiries per sync status. Returns NO personal data: it calls a database function that
 * returns counts only, so the public key never needs to read inquiry rows.
 * @returns {Promise<{total,pending,processing,synced,failed,requiresAttention,followupsQueued,stalled,linked,unlinked}|null>} null when unavailable
 *   stalled = not synced 15+ minutes after submission; followupsQueued = synced inquiries whose follow-up task could not be created
 */
export const getInquirySyncHealth = async () => {
  if (!isSupabaseConfigured || !supabase) return null;
  try {
    const { data, error } = await supabase.rpc('inquiry_sync_health');
    if (error || !data) {
      console.warn('[backend:health] notice:', error?.message);
      return null;
    }
    return data;
  } catch (err) {
    console.warn('[backend:health] exception:', err);
    return null;
  }
};
