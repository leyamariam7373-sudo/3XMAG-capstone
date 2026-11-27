/**
 * Shared Supabase access for records with a draft / publish / archive / bin lifecycle (migration 002).
 * Used by projects.js and caseStudies.js.
 *
 * Reads return null / a status instead of throwing; writes return { ok, record?, error? } with a message for the admin.
 */

import { supabase, isSupabaseConfigured } from '../../supabase';

const NOT_SET_UP = new Set(['PGRST202', 'PGRST204', 'PGRST205', '42P01', '42703', '42883']);
const SETUP_MESSAGE = 'The database is not set up for this yet. Run supabase/migrations/002_project_workflow.sql in the Supabase SQL Editor.';

function explain(error) {
  if (!error) return 'Something went wrong.';
  if (NOT_SET_UP.has(error.code)) return SETUP_MESSAGE;
  if (error.code === 'P0001') return error.message;
  if (error.code === '23505') return 'Another item already uses this web address. Change the title slightly and save again.';
  if (error.code === 'PGRST116' || error.code === '42501') return 'Not saved: you may have been signed out. Sign in again and retry.';
  return `The database refused the change: ${error.message}`;
}

export function lifecycleTable({ table, publishFunction, publicFunction, toRow, fromRow }) {
  const tag = `[backend:${table}]`;
  const offline = { ok: false, error: 'The database is not connected.' };

  const write = async (run) => {
    if (!isSupabaseConfigured || !supabase) return offline;
    try {
      const { data, error } = await run();
      if (error) {
        console.warn(tag, error.code || '', error.message);
        return { ok: false, error: explain(error) };
      }
      return { ok: true, record: data ? fromRow(data) : undefined };
    } catch (err) {
      console.warn(tag, 'exception:', err);
      return { ok: false, error: 'Could not reach the database. Check your connection and try again.' };
    }
  };

  return {
    /** Admin: every record, drafts and bin included. null when unavailable. */
    getAll: async () => {
      if (!isSupabaseConfigured || !supabase) return null;
      try {
        const { data, error } = await supabase.from(table).select('*').order('updated_at', { ascending: false });
        if (error) { console.warn(tag, 'read notice:', error.message); return null; }
        return (data || []).map(fromRow);
      } catch (err) { console.warn(tag, 'read exception:', err); return null; }
    },

    /** Public: published snapshots. 'unavailable' = no database or migration not run; 'error' = could not load. */
    getPublished: async () => {
      if (!isSupabaseConfigured || !supabase) return { status: 'unavailable' };
      try {
        const { data, error } = await supabase.rpc(publicFunction);
        if (error) {
          console.warn(tag, 'public read notice:', error.message);
          return { status: NOT_SET_UP.has(error.code) ? 'unavailable' : 'error' };
        }
        return { status: 'ok', items: data || [] };
      } catch (err) { console.warn(tag, 'public read exception:', err); return { status: 'error' }; }
    },

    /** Insert or update the DRAFT. Status and the published snapshot are never written here. */
    save: (record) => write(() => supabase.from(table).upsert(toRow(record), { onConflict: 'id' }).select().single()),
    publish: (id) => write(() => supabase.rpc(publishFunction, { p_id: id })),
    setStatus: (id, status) => write(() => supabase.from(table).update({ status }).eq('id', id).select().single()),
    remove: async (id) => {
      const result = await write(async () => {
        const { data, error } = await supabase.from(table).delete().eq('id', id).select('id');
        if (error) return { error };
        if (!data?.length) return { error: { code: 'PGRST116', message: 'nothing deleted' } };
        return { data: null };
      });
      return result;
    },
  };
}
