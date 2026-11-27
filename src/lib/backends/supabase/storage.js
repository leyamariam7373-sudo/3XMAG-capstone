/**
 * backends/supabase/storage.js: file storage (buckets inquiry-files, site-images).
 * See backends/README.md for the contract.
 */

import { supabase, isSupabaseConfigured } from '../../supabase';

const TAG = '[backend:storage]';

export const STORAGE_BUCKETS = {
  INQUIRY_FILES: 'inquiry-files',
  SITE_IMAGES: 'site-images',
};

/**
 * Upload a file/blob to a bucket.
 * @param {string} bucket
 * @param {string} filePath path inside the bucket, e.g. `0442faad-b932-4b8d-a6e7-d2d102e494de-boundary.kmz`
 * @param {File|Blob|Uint8Array} file
 * @param {object} [options]
 * @returns {Promise<{ path: string, publicUrl: string } | null>} null when unavailable or failed
 */
export const uploadFile = async (bucket, filePath, file, options = {}) => {
  if (!isSupabaseConfigured || !supabase) return null;
  try {
    const cleanPath = filePath.replace(/^\/+/, '');
    const { data, error } = await supabase.storage.from(bucket).upload(cleanPath, file, {
      cacheControl: '3600',
      upsert: true,
      ...options,
    });

    if (error) {
      console.warn(TAG, `uploadFile (${bucket}) error:`, error.message);
      return null;
    }

    const { data: { publicUrl } } = supabase.storage.from(bucket).getPublicUrl(cleanPath);
    return { path: data.path, publicUrl };
  } catch (err) {
    console.warn(TAG, `uploadFile exception (${bucket}):`, err);
    return null;
  }
};

/** Public URL for a stored file ('' when unavailable). */
export const getFileUrl = (bucket, filePath) => {
  if (!supabase) return '';
  const cleanPath = (filePath || '').replace(/^\/+/, '');
  const { data } = supabase.storage.from(bucket).getPublicUrl(cleanPath);
  return data?.publicUrl || '';
};
