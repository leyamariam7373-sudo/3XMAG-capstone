/**
 * inquiryRepository.js — Facade / Repository
 *
 * Single entry point for inquiry persistence. The website only captures
 * inquiries (stored in Supabase before any CRM sync is attempted).
 * To swap backends, create src/lib/backends/yourBackend.js and change the import below.
 */

import * as supabaseBackend from './backends/supabaseBackend';

export const addInquiry = (entry) => supabaseBackend.add(entry);
