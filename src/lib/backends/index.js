/**
 * backends/index.js: THE ONE FILE that chooses which database / platform the app runs on.
 *
 * Every repository (src/lib/repositories/*, plus auth.js) reads from the `backend`
 * object below and nothing else imports provider code. To move to a different platform:
 *   1. create a folder (for example ./postgres/) with the same files and exports as ./supabase/
 *      (the contract is written down in ./README.md and enforced by backends/contract.test.js), then
 *   2. change the nine import lines below to point at it.
 * No component, context or page needs to change.
 */

import * as projects from './supabase/projects.js';
import * as caseStudies from './supabase/caseStudies.js';
import * as categories from './supabase/categories.js';
import * as content from './supabase/content.js';
import * as storage from './supabase/storage.js';
import * as inquiries from './supabase/inquiries.js';
import * as health from './supabase/health.js';
import * as changeFeed from './supabase/changeFeed.js';
import * as auth from './supabase/auth.js';

export const backend = { projects, caseStudies, categories, content, storage, inquiries, health, changeFeed, auth };
