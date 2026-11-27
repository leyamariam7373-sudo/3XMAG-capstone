/**
 * auth.js: admin authentication facade.
 *
 * Components import only from here. The provider (today Supabase Auth, email + password) is chosen in
 * backends/index.js, so the sign-in system can change without touching any screen.
 *
 * The signed-in session is attached automatically to later data and storage requests, which is what lets the
 * database's access rules allow admin writes (supabase/migrations/20261201000000_baseline.sql).
 */

import { backend } from './backends/index.js';

export const authAvailable = backend.auth.authAvailable;

/** @returns {Promise<{ user: object|null, error?: string }>} */
export const signInWithPassword = (email, password) => backend.auth.signInWithPassword(email, password);
export const signOut = () => backend.auth.signOut();
/** @returns {Promise<object|null>} the current user, or null when signed out */
export const getCurrentUser = () => backend.auth.getCurrentUser();
/** Subscribe to sign-in / sign-out. Returns an unsubscribe function. */
export const onAuthChange = (callback) => backend.auth.onAuthChange(callback);
