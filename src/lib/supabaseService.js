/**
 * supabaseService.js
 *
 * Real-time Supabase Data Access Layer for 3XMAG.
 * Bridges Supabase database tables directly with the frontend React states.
 * Provides graceful fallbacks when offline or if tables are not yet initialized.
 */

import { supabase, isSupabaseConfigured } from './supabase';

// ============================================================================
// 1. INQUIRY INTEGRATION HEALTH (inquiries are captured by the website; CRM work is in HubSpot)
// ============================================================================

/**
 * Integration health for the admin dashboard: counts of inquiries per HubSpot sync status.
 * Reads only the status columns (no contact details). Returns null if unavailable.
 */
export const fetchInquirySyncHealth = async () => {
  if (!isSupabaseConfigured || !supabase) return null;
  try {
    // SECURITY DEFINER function returning counts only, so the public key never reads inquiry rows.
    const { data, error } = await supabase.rpc('inquiry_sync_health');
    if (error || !data) {
      console.warn('[supabaseService] fetchInquirySyncHealth notice:', error?.message);
      return null;
    }
    return data;
  } catch (err) {
    console.warn('[supabaseService] fetchInquirySyncHealth exception:', err);
    return null;
  }
};

// ============================================================================
// 2. PROJECTS
// ============================================================================

export const fetchProjectsFromSupabase = async () => {
  if (!isSupabaseConfigured || !supabase) return null;
  try {
    const { data, error } = await supabase
      .from('projects')
      .select('*, categories(*)')
      .order('expected_delivery', { ascending: true });

    if (error) {
      console.warn('[supabaseService] fetchProjects notice:', error.message);
      return null;
    }

    return (data || []).map(row => ({
      ...row,
      id: row.id,
      title: row.title,
      sector: row.category_id ? row.category_id.replace('cat_', '') : (row.sector || 'mining'),
      category_id: row.category_id || 'cat_mining',
      method: row.method || 'UAV Aeromagnetics',
      location: row.location || 'Ontario, Canada',
      lat: Number(row.latitude ?? row.lat ?? 45.42),
      lng: Number(row.longitude ?? row.lng ?? -75.70),
      show_on_map: Boolean(row.show_on_map),
      pin_color: row.categories?.color || row.pin_color || '#EAB308',
      status: row.status || 'active',
      stage: row.stage || 'planning',
      start_date: row.start_date || '2026-03-01',
      expected_delivery: row.expected_delivery || '2026-08-30',
      project_lead: row.lead_name || row.project_lead || 'Pablo Arzate',
      contact_email: row.lead_email || row.contact_email || 'pablo@3xmag.ca',
      timeline: row.timeline || '3-6 Months',
      budget: row.budget || '$50,000 – $100,000',
      public_summary: row.public_summary || '',
      private_details: row.private_notes || row.private_details || '',
    }));
  } catch (err) {
    console.warn('[supabaseService] fetchProjects exception:', err);
    return null;
  }
};

export const saveProjectInSupabase = async (projectData) => {
  if (!isSupabaseConfigured || !supabase) return false;
  try {
    const row = {
      id: projectData.id,
      title: projectData.title,
      method: projectData.method || 'UAV Aeromagnetics',
      status: projectData.status || 'active',
      stage: projectData.stage || 'planning',
      location: projectData.location || '',
      latitude: projectData.lat !== undefined ? projectData.lat : projectData.latitude,
      longitude: projectData.lng !== undefined ? projectData.lng : projectData.longitude,
      lat: projectData.lat !== undefined ? projectData.lat : projectData.latitude,
      lng: projectData.lng !== undefined ? projectData.lng : projectData.longitude,
      start_date: projectData.start_date || null,
      expected_delivery: projectData.expected_delivery || null,
      show_on_map: Boolean(projectData.show_on_map),
      // Admin forms hold a category id like 'cat_mining'; older data held a bare sector like 'mining'.
      category_id: projectData.categoryId || projectData.category_id ||
        (projectData.sector ? (String(projectData.sector).startsWith('cat_') ? projectData.sector : `cat_${projectData.sector}`) : null),
      public_summary: projectData.public_summary || '',
      private_notes: projectData.private_details || projectData.private_notes || '',
      private_details: projectData.private_details || projectData.private_notes || '',
      lead_name: projectData.project_lead || projectData.lead_name || 'Pablo Arzate',
      lead_email: projectData.contact_email || projectData.lead_email || 'pablo@3xmag.ca',
      updated_at: new Date().toISOString(),
    };

    const { error } = await supabase
      .from('projects')
      .upsert(row, { onConflict: 'id' });

    if (error) {
      console.warn('[supabaseService] saveProject error:', error.message);
      return false;
    }
    return true;
  } catch (err) {
    console.warn('[supabaseService] saveProject exception:', err);
    return false;
  }
};

export const toggleMapDisplayInSupabase = async (id, show_on_map) => {
  if (!isSupabaseConfigured || !supabase) return false;
  try {
    const { error } = await supabase
      .from('projects')
      .update({ show_on_map, updated_at: new Date().toISOString() })
      .eq('id', id);

    if (error) {
      console.warn('[supabaseService] toggleMapDisplay error:', error.message);
      return false;
    }
    return true;
  } catch (err) {
    console.warn('[supabaseService] toggleMapDisplay exception:', err);
    return false;
  }
};

export const deleteProjectFromSupabase = async (id) => {
  if (!isSupabaseConfigured || !supabase) return false;
  try {
    const { error } = await supabase.from('projects').delete().eq('id', id);
    if (error) {
      console.warn('[supabaseService] deleteProject error:', error.message);
      return false;
    }
    return true;
  } catch (err) {
    console.warn('[supabaseService] deleteProject exception:', err);
    return false;
  }
};

// ============================================================================
// 3. CATEGORIES & MAP
// ============================================================================

export const fetchCategoriesFromSupabase = async () => {
  if (!isSupabaseConfigured || !supabase) return null;
  try {
    const { data, error } = await supabase.from('categories').select('*').order('created_at', { ascending: true });
    if (error) {
      console.warn('[supabaseService] fetchCategories notice:', error.message);
      return null;
    }
    return (data && data.length > 0) ? data : null;
  } catch (err) {
    console.warn('[supabaseService] fetchCategories exception:', err);
    return null;
  }
};

export const updateCategoryColorInSupabase = async (id, color) => {
  if (!isSupabaseConfigured || !supabase) return false;
  try {
    const { error } = await supabase.from('categories').update({ color }).eq('id', id);
    if (error) {
      console.warn('[supabaseService] updateCategoryColor error:', error.message);
      return false;
    }
    return true;
  } catch (err) {
    console.warn('[supabaseService] updateCategoryColor exception:', err);
    return false;
  }
};

export const saveCategoryInSupabase = async (category) => {
  if (!isSupabaseConfigured || !supabase) return false;
  try {
    const { error } = await supabase.from('categories').upsert(category, { onConflict: 'id' });
    if (error) {
      console.warn('[supabaseService] saveCategory error:', error.message);
      return false;
    }
    return true;
  } catch (err) {
    console.warn('[supabaseService] saveCategory exception:', err);
    return false;
  }
};

// ============================================================================
// 5. WEBSITE CONTENT CMS & REVISIONS
// ============================================================================

export const fetchSiteContentFromSupabase = async () => {
  if (!isSupabaseConfigured || !supabase) return null;
  try {
    const { data, error } = await supabase.from('site_content').select('*');
    if (error) {
      console.warn('[supabaseService] fetchSiteContent notice:', error.message);
      return null;
    }
    if (!data || data.length === 0) return null;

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
    console.warn('[supabaseService] fetchSiteContent exception:', err);
    return null;
  }
};

export const publishContentToSupabase = async (allContent, author = 'Super Admin') => {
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
      const { error: upsertErr } = await supabase.from('site_content').upsert(rows, { onConflict: 'key' });
      if (upsertErr) console.warn('[supabaseService] publishContent upsert warning:', upsertErr.message);

      // Create snapshot record in content_revisions
      await supabase.from('content_revisions').insert([{
        author,
        revision_summary: `Published ${rows.length} website content keys`,
        snapshot: allContent,
      }]);
    }
    return true;
  } catch (err) {
    console.warn('[supabaseService] publishContent exception:', err);
    return false;
  }
};

// ============================================================================
// 6. STORAGE HELPERS (BUCKETS: inquiry-attachments, project-files, site-images)
// ============================================================================

export const STORAGE_BUCKETS = {
  INQUIRY_ATTACHMENTS: 'inquiry-attachments',
  PROJECT_FILES: 'project-files',
  SITE_IMAGES: 'site-images',
};

/**
 * Uploads a file/blob to a designated Supabase storage bucket
 * @param {'inquiry-attachments'|'project-files'|'site-images'} bucket 
 * @param {string} filePath - path inside the bucket (e.g. `hero/banner.png` or `proj-123/grid.kmz`)
 * @param {File|Blob|Uint8Array} file - file payload
 * @param {object} [options]
 * @returns {Promise<{ path: string, publicUrl: string } | null>}
 */
export const uploadStorageFile = async (bucket, filePath, file, options = {}) => {
  if (!isSupabaseConfigured || !supabase) return null;
  try {
    const cleanPath = filePath.replace(/^\/+/, '');
    const { data, error } = await supabase.storage.from(bucket).upload(cleanPath, file, {
      cacheControl: '3600',
      upsert: true,
      ...options,
    });

    if (error) {
      console.warn(`[supabaseService] uploadStorageFile (${bucket}) error:`, error.message);
      return null;
    }

    const { data: { publicUrl } } = supabase.storage.from(bucket).getPublicUrl(cleanPath);
    return { path: data.path, publicUrl };
  } catch (err) {
    console.warn(`[supabaseService] uploadStorageFile exception (${bucket}):`, err);
    return null;
  }
};

/**
 * Resolves the public URL for an asset in a Supabase storage bucket
 * @param {'inquiry-attachments'|'project-files'|'site-images'} bucket 
 * @param {string} filePath 
 * @returns {string}
 */
export const getStoragePublicUrl = (bucket, filePath) => {
  if (!supabase) return '';
  const cleanPath = (filePath || '').replace(/^\/+/, '');
  const { data } = supabase.storage.from(bucket).getPublicUrl(cleanPath);
  return data?.publicUrl || '';
};

