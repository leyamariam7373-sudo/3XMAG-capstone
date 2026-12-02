/**
 * backends/supabase/projects.js: the main project table (map pins and case studies). See backends/README.md.
 * The app never imports this file directly; it goes through repositories/projectRepository.js.
 *
 * Reads return null / a status instead of throwing; writes return { ok, record?, error? } with a message for the admin.
 */

import { supabase, isSupabaseConfigured } from '../../supabase';
import { toRecord } from '../../../content/projectModel.js';
import { cleanLinks } from '../../../content/caseStudyModel.js';
import { readPublic, explain } from './publicRead.js';

const TAG = '[backend:projects]';
const OFFLINE = { ok: false, error: 'The database is not connected.' };

const fromRow = (row) => ({
  ...row,
  ...toRecord({ ...row, lat: row.latitude ?? row.lat, lng: row.longitude ?? row.lng }),
  // the newest columns arrive with migration 009
  needsSetup: !('media_approved_at' in row),
});

const toRow = (p) => {
  const row = toRecord(p);
  // empty optional values are stored as NULL (a date, a link or a foreign key cannot be '')
  for (const k of ['category_id', 'slug', 'survey_date', 'approved_on', 'approved_at', 'clearance', 'reviewed_on', 'next_review_on', 'location_approved_on', 'location_approved_at', 'media_approved_on', 'media_approved_at']) if (!row[k]) row[k] = null;
  row.content_language = row.content_language || 'English';
  row.title = row.title.trim();
  row.method = row.method || 'UAV magnetometry';
  row.links = cleanLinks(row.links);
  const { lat, lng, ...columns } = row;
  return { ...columns, latitude: lat, longitude: lng };
};

const write = async (run) => {
  if (!isSupabaseConfigured || !supabase) return OFFLINE;
  try {
    const { data, error } = await run();
    if (error) {
      console.warn(TAG, error.code || '', error.message);
      return { ok: false, error: explain(error) };
    }
    return { ok: true, record: data ? fromRow(data) : undefined };
  } catch (err) {
    console.warn(TAG, 'exception:', err);
    return { ok: false, error: 'Could not reach the database. Check your connection and try again.' };
  }
};

/** Admin: every project, hidden ones included. null when unavailable. */
export const getProjects = async () => {
  if (!isSupabaseConfigured || !supabase) return null;
  try {
    const { data, error } = await supabase.from('map_projects').select('*').order('updated_at', { ascending: false });
    if (error) { console.warn(TAG, 'read notice:', error.message); return null; }
    return (data || []).map(fromRow);
  } catch (err) { console.warn(TAG, 'read exception:', err); return null; }
};

/** Public: active projects only. */
export const getPublishedProjects = async () => readPublic('public_projects');

export const saveProject = async (project) => write(() => supabase.from('map_projects').upsert(toRow(project), { onConflict: 'id' }).select().single());

export const deleteProject = async (id) => write(async () => {
  const { data, error } = await supabase.from('map_projects').delete().eq('id', id).select('id');
  if (error) return { error };
  if (!data?.length) return { error: { code: 'PGRST116', message: 'nothing deleted' } };
  return { data: null };
});
