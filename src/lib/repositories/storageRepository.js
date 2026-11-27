/** storageRepository.js: uploaded files (inquiry boundary files, site images). */

import { backend } from '../backends/index.js';

export const STORAGE_BUCKETS = backend.storage.STORAGE_BUCKETS;
export const uploadFile = (bucket, path, file, options) => backend.storage.uploadFile(bucket, path, file, options);
export const getFileUrl = (bucket, path) => backend.storage.getFileUrl(bucket, path);
