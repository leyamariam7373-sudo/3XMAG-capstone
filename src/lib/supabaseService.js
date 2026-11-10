/**
 * supabaseService.js
 *
 * Real-time Supabase Data Access Layer for 3XMAG.
 * Bridges Supabase database tables directly with the frontend React states.
 * Provides graceful fallbacks when offline or if tables are not yet initialized.
 */

import { supabase, isSupabaseConfigured } from './supabase';

// ============================================================================
// 1. INQUIRIES & INTERNAL NOTES
// ============================================================================

export const fetchInquiriesFromSupabase = async () => {
  if (!isSupabaseConfigured || !supabase) return null;
  try {
    const { data, error } = await supabase
      .from('inquiries')
      .select('*, inquiry_notes(*)')
      .order('created_at', { ascending: false });

    if (error) {
      console.warn('[supabaseService] fetchInquiries notice:', error.message);
      return null;
    }

    // Normalize rows to standard app format
    return (data || []).map(row => ({
      ...row,
      id: row.id,
      name: row.full_name || row.name || 'Unnamed Client',
      email: row.email,
      phone: row.phone || '',
      preferredContact: row.preferred_contact || row.preferred_contact_method || 'Email',
      organization: row.organization || 'Independent Operator',
      industry: row.sector || row.industry || 'Mining & Minerals',
      sector: row.sector || row.industry || 'Mining & Minerals',
      website: row.website || '',
      projectType: row.method || row.project_type || 'Geophysical UAV Survey',
      location: row.location || row.project_location || 'Canada',
      surveySize: row.scope_size || 'Standard grid',
      budget: row.budget_range || '$50,000 – $100,000',
      timeline: row.timeline || '1-3 Months',
      comments: row.comments || '',
      status: row.status ? (row.status.charAt(0).toUpperCase() + row.status.slice(1).replace('_', ' ')) : 'New',
      submissionDate: row.created_at || row.submission_date || new Date().toISOString(),
      assignee: row.assignee || 'Pablo Arzate',
      notes: (row.inquiry_notes || []).map(n => ({
        id: n.id,
        author: n.author_name || 'Staff',
        role: 'Team Lead',
        date: n.created_at ? n.created_at.substring(0, 16).replace('T', ' ') : '',
        text: n.note,
      })),
    }));
  } catch (err) {
    console.warn('[supabaseService] fetchInquiries exception:', err);
    return null;
  }
};

export const updateInquiryStatusInSupabase = async (id, status) => {
  if (!isSupabaseConfigured || !supabase) return false;
  try {
    const canonicalStatus = status.toLowerCase().replace(/\s+/g, '_');
    const { error } = await supabase
      .from('inquiries')
      .update({ 
        status: canonicalStatus,
        updated_at: new Date().toISOString()
      })
      .eq('id', id);

    if (error) {
      console.warn('[supabaseService] updateInquiryStatus error:', error.message);
      return false;
    }
    return true;
  } catch (err) {
    console.warn('[supabaseService] updateInquiryStatus exception:', err);
    return false;
  }
};

export const addInquiryNoteInSupabase = async (inquiryId, authorName, authorEmail, noteText) => {
  if (!isSupabaseConfigured || !supabase) return null;
  try {
    const { data, error } = await supabase
      .from('inquiry_notes')
      .insert([{
        inquiry_id: inquiryId,
        author_name: authorName || 'Staff Member',
        author_email: authorEmail || 'contact@3xmag.ca',
        note: noteText,
      }])
      .select('*')
      .single();

    if (error) {
      console.warn('[supabaseService] addInquiryNote error:', error.message);
      return null;
    }
    return data;
  } catch (err) {
    console.warn('[supabaseService] addInquiryNote exception:', err);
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
      client_ids: [],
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
      category_id: projectData.category_id || (projectData.sector ? `cat_${projectData.sector}` : null),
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
// 4. CLIENTS & ASSIGNMENTS
// ============================================================================

export const fetchClientsFromSupabase = async () => {
  if (!isSupabaseConfigured || !supabase) return null;
  try {
    const { data, error } = await supabase
      .from('clients')
      .select('*, client_projects(project_id, projects(title))')
      .order('created_at', { ascending: false });

    if (error) {
      console.warn('[supabaseService] fetchClients notice:', error.message);
      return null;
    }

    return (data || []).map(row => ({
      id: row.id,
      name: row.name,
      email: row.email,
      phone: row.phone || '+1 (613) 555-0100',
      jobTitle: row.job_title || 'Client Lead',
      organization: row.organization || 'Client Organization',
      sector: row.sector || 'Commercial Exploration',
      address: row.address || 'Canada',
      status: row.status || 'active',
      lastLogin: row.last_active ? row.last_active.substring(0, 16).replace('T', ' ') : 'Never (Invited)',
      assignedProjectIds: (row.client_projects || []).map(cp => cp.project_id),
    }));
  } catch (err) {
    console.warn('[supabaseService] fetchClients exception:', err);
    return null;
  }
};

export const toggleClientStatusInSupabase = async (id, status) => {
  if (!isSupabaseConfigured || !supabase) return false;
  try {
    const { error } = await supabase.from('clients').update({ status }).eq('id', id);
    if (error) {
      console.warn('[supabaseService] toggleClientStatus error:', error.message);
      return false;
    }
    return true;
  } catch (err) {
    console.warn('[supabaseService] toggleClientStatus exception:', err);
    return false;
  }
};

export const saveClientInSupabase = async (clientData) => {
  if (!isSupabaseConfigured || !supabase) return false;
  try {
    const clientRow = {
      name: clientData.name,
      email: clientData.email,
      phone: clientData.phone,
      job_title: clientData.jobTitle,
      organization: clientData.organization,
      sector: clientData.sector,
      address: clientData.address,
      status: clientData.status || 'active',
    };

    // If existing UUID, include it
    if (clientData.id && clientData.id.includes('-')) {
      clientRow.id = clientData.id;
    }

    const { data: savedClient, error } = await supabase
      .from('clients')
      .upsert(clientRow, { onConflict: 'email' })
      .select('*')
      .single();

    if (error) {
      console.warn('[supabaseService] saveClient error:', error.message);
      return false;
    }

    // Update client_projects mappings
    if (savedClient?.id && Array.isArray(clientData.assignedProjectIds)) {
      await supabase.from('client_projects').delete().eq('client_id', savedClient.id);
      if (clientData.assignedProjectIds.length > 0) {
        const mappings = clientData.assignedProjectIds.map(pId => ({
          client_id: savedClient.id,
          project_id: pId,
        }));
        await supabase.from('client_projects').insert(mappings);
      }
    }

    return true;
  } catch (err) {
    console.warn('[supabaseService] saveClient exception:', err);
    return false;
  }
};

export const deleteClientFromSupabase = async (id) => {
  if (!isSupabaseConfigured || !supabase) return false;
  try {
    // Delete client: client_projects cascades, but projects remain safe!
    const { error } = await supabase.from('clients').delete().eq('id', id);
    if (error) {
      console.warn('[supabaseService] deleteClient error:', error.message);
      return false;
    }
    return true;
  } catch (err) {
    console.warn('[supabaseService] deleteClient exception:', err);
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

