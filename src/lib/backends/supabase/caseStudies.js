/**
 * backends/supabase/caseStudies.js: the case studies visitors read. They come from the main project table,
 * so they are edited through projects.js. See backends/README.md for the contract.
 */

import { readPublic } from './publicRead.js';

export const getPublishedCaseStudies = async () => readPublic('public_case_studies');
