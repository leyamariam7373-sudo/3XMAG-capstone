/** Shared by projects.js and caseStudies.js: the public reads and the admin's error messages. */

import { supabase, isSupabaseConfigured } from '../../supabase';

const NOT_SET_UP = new Set(['PGRST202', 'PGRST204', 'PGRST205', '42P01', '42703', '42883']);
const SETUP_MESSAGE = 'The database is not set up for this yet. Run the scripts 004 to 007 in supabase/migrations in the Supabase SQL Editor.';

export function explain(error) {
  if (!error) return 'Something went wrong.';
  if (NOT_SET_UP.has(error.code)) return SETUP_MESSAGE;
  if (error.code === 'P0001') return error.message; // a database rule, already worded for the admin
  if (error.code === '23505') return 'Another project already uses this web address. Change the title slightly and save again.';
  if (error.code === 'PGRST116' || error.code === '42501') return 'Not saved: you may have been signed out. Sign in again and retry.';
  return `The database refused the change: ${error.message}`;
}

/** 'unavailable' = no database or not set up; 'error' = could not load. */
export async function readPublic(publicFunction) {
  if (!isSupabaseConfigured || !supabase) return { status: 'unavailable' };
  try {
    const { data, error } = await supabase.rpc(publicFunction);
    if (error) {
      console.warn(`[backend:${publicFunction}]`, 'public read notice:', error.message);
      return { status: NOT_SET_UP.has(error.code) ? 'unavailable' : 'error' };
    }
    return { status: 'ok', items: data || [] };
  } catch (err) {
    console.warn(`[backend:${publicFunction}]`, 'public read exception:', err);
    return { status: 'error' };
  }
}
