/**
 * backends/supabase/changeFeed.js: live updates so the admin console refreshes when data changes.
 * See backends/README.md for the contract.
 */

import { supabase, isSupabaseConfigured } from '../../supabase';

/**
 * Call a handler whenever rows in the given website tables change.
 * @param {{ projects?: () => void, site_content?: () => void, categories?: () => void }} handlers
 * @returns {() => void} unsubscribe (a no-op when live updates are unavailable)
 */
export const subscribeToWebsiteChanges = (handlers) => {
  if (!isSupabaseConfigured || !supabase) return () => {};
  let channel = supabase.channel('3xmag-website-changes');
  for (const [table, handler] of Object.entries(handlers)) {
    if (typeof handler !== 'function') continue;
    channel = channel.on('postgres_changes', { event: '*', schema: 'public', table }, () => handler());
  }
  channel.subscribe();
  return () => { supabase.removeChannel(channel); };
};
