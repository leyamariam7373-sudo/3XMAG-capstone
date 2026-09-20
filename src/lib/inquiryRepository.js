/**
 * inquiryRepository.js — Facade / Repository
 *
 * Single entry point for all inquiry data access.
 * Currently delegates to the Supabase backend. To swap backends,
 * create a new src/lib/backends/yourBackend.js and update the import below.
 */

import * as supabaseBackend from './backends/supabaseBackend';

export const getInquiries        = ()              => supabaseBackend.getAll();
export const addInquiry          = (entry)         => supabaseBackend.add(entry);
export const updateInquiryStatus = (id, newStatus) => supabaseBackend.updateStatus(id, newStatus);
