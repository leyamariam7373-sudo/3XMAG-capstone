/**
 * backends/supabase/content.js: website text and images (tables `website_content`, `website_content_history`).
 * See backends/README.md for the contract.
 *
 * Note: CMS photos are currently stored INSIDE `website_content` rows as inline (base64) data URLs, not as
 * files in storage, so exporting these tables carries every image with it.
 */

import { supabase, isSupabaseConfigured } from '../../supabase';

const TAG = '[backend:content]';

/**
 * @returns {Promise<{[section:string]: {[key:string]: {label:string,type:string,draft:string,published:string,alt:string}}}|null>}
 *          null when unavailable; {} when nothing has been saved
 */
export const getSiteContent = async () => {
  if (!isSupabaseConfigured || !supabase) return null;
  try {
    const { data, error } = await supabase.from('website_content').select('*');
    if (error) {
      console.warn(TAG, 'getSiteContent notice:', error.message);
      return null;
    }
    if (!data) return null;

    // Structure into { [section]: { [key]: { draft, published, alt, label, type } } }
    const structured = {};
    data.forEach(item => {
      if (!structured[item.section]) structured[item.section] = {};
      structured[item.section][item.key] = {
        label: item.key,
        type: item.type || 'text',
        draft: item.draft_value ?? item.published_value ?? '',
        published: item.published_value ?? '',
        alt: item.alt_text || '',
      };
    });
    return structured;
  } catch (err) {
    console.warn(TAG, 'getSiteContent exception:', err);
    return null;
  }
};

/** Publish the given content items and record a revision snapshot. @returns {Promise<boolean>} false if not saved */
export const publishSiteContent = async (allContent, author = 'Super Admin') => {
  if (!isSupabaseConfigured || !supabase) return false;
  try {
    const rows = [];
    Object.keys(allContent || {}).forEach(sec => {
      const sectionObj = allContent[sec] || {};
      Object.keys(sectionObj).forEach(key => {
        const item = sectionObj[key];
        rows.push({
          key,
          section: sec,
          type: item.type || 'text',
          draft_value: item.draft ?? item.published ?? '',
          published_value: item.draft ?? item.published ?? '',
          alt_text: item.alt || null,
          updated_at: new Date().toISOString(),
        });
      });
    });

    if (rows.length > 0) {
      const { error: upsertErr } = await supabase.from('website_content').upsert(rows, { onConflict: 'key' });
      if (upsertErr) {
        console.warn(TAG, 'publishSiteContent upsert failed:', upsertErr.message);
        return false;
      }

      // Snapshot for the revision history
      await supabase.from('website_content_history').insert([{
        author,
        revision_summary: `Published ${rows.length} website content keys`,
        snapshot: allContent,
      }]);
    }
    return true;
  } catch (err) {
    console.warn(TAG, 'publishSiteContent exception:', err);
    return false;
  }
};
