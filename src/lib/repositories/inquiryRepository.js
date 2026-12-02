/**
 * inquiryRepository.js: website inquiry capture and its sync health.
 *
 * The website only CAPTURES inquiries (stored before any CRM sync is attempted); reading and following
 * them up happens in HubSpot. Provider code lives in ../backends (chosen in ../backends/index.js).
 */

import { backend } from '../backends/index.js';

export const addInquiry = (entry) => backend.inquiries.add(entry);

/** Admin: project details of recent inquiries (no personal data), to start a project from one. */
export const listInquiriesForProjects = () => backend.inquiries.listForProjects();

/** Counts per sync status (no personal data), or null when unavailable. */
export const getInquirySyncHealth = () => backend.health.getInquirySyncHealth();
