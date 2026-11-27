/**
 * backends/supabase/auth.js: admin authentication (Supabase Auth, email + password)
 *
 * Only this module talks to supabase.auth. Components use these functions, so the
 * auth provider can change without touching the UI.
 *
 * The signed-in session is stored by supabase-js and automatically attached to every
 * later database / storage request, which is what lets the database's row-level
 * security allow admin writes (see supabase/migrations/20261124_admin_auth_rls.sql).
 */

import { supabase, isSupabaseConfigured } from '../../supabase';

export const authAvailable = isSupabaseConfigured && Boolean(supabase);

/** @returns {Promise<{ user: object|null, error?: string }>} */
export const signInWithPassword = async (email, password) => {
  if (!authAvailable) return { user: null, error: 'Sign-in is unavailable: Supabase is not configured.' };
  const { data, error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
  // One generic message: never reveal whether the email exists.
  if (error) return { user: null, error: 'Invalid email or password.' };
  return { user: data.user };
};

export const signOut = async () => {
  if (authAvailable) await supabase.auth.signOut();
};

/** @returns {Promise<object|null>} the current user, or null when signed out */
export const getCurrentUser = async () => {
  if (!authAvailable) return null;
  const { data } = await supabase.auth.getSession();
  return data.session?.user ?? null;
};

/** Subscribe to sign-in / sign-out. Returns an unsubscribe function. */
export const onAuthChange = (callback) => {
  if (!authAvailable) return () => {};
  const { data } = supabase.auth.onAuthStateChange((_event, session) => callback(session?.user ?? null));
  return () => data.subscription.unsubscribe();
};
