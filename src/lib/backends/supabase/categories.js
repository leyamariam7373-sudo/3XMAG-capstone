/**
 * backends/supabase/categories.js: map categories / pin colours (table `project_categories`).
 * See backends/README.md for the contract.
 */

import { supabase, isSupabaseConfigured } from '../../supabase';

const TAG = '[backend:categories]';

/** @returns {Promise<Array<{id:string,name:string,color:string}>|null>} null when unavailable or empty */
export const getCategories = async () => {
  if (!isSupabaseConfigured || !supabase) return null;
  try {
    const { data, error } = await supabase.from('project_categories').select('*').order('created_at', { ascending: true });
    if (error) {
      console.warn(TAG, 'getCategories notice:', error.message);
      return null;
    }
    return (data && data.length > 0) ? data : null;
  } catch (err) {
    console.warn(TAG, 'getCategories exception:', err);
    return null;
  }
};

/** @returns {Promise<boolean>} */
export const setCategoryColor = async (id, color) => {
  if (!isSupabaseConfigured || !supabase) return false;
  try {
    const { error } = await supabase.from('project_categories').update({ color }).eq('id', id);
    if (error) {
      console.warn(TAG, 'setCategoryColor error:', error.message);
      return false;
    }
    return true;
  } catch (err) {
    console.warn(TAG, 'setCategoryColor exception:', err);
    return false;
  }
};

/** Insert or update one category. @returns {Promise<boolean>} */
export const saveCategory = async (category) => {
  if (!isSupabaseConfigured || !supabase) return false;
  try {
    const { error } = await supabase.from('project_categories').upsert(category, { onConflict: 'id' });
    if (error) {
      console.warn(TAG, 'saveCategory error:', error.message);
      return false;
    }
    return true;
  } catch (err) {
    console.warn(TAG, 'saveCategory exception:', err);
    return false;
  }
};
