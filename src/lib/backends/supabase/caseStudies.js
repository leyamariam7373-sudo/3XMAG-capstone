/**
 * backends/supabase/caseStudies.js: case studies (table `case_studies`). See backends/README.md for the contract.
 */

import { lifecycleTable } from './lifecycleTable.js';
import { toSnapshot } from '../../../content/caseStudyModel.js';

const fromRow = (row) => ({ ...row, ...toSnapshot(row) });

const toRow = (c) => {
  const row = toSnapshot(c);
  // empty optional values are stored as NULL (a date or a foreign key cannot be '')
  for (const k of ['survey_date', 'sector', 'project_id', 'external_url']) if (!row[k]) row[k] = null;
  return row;
};

const table = lifecycleTable({
  table: 'case_studies', publishFunction: 'publish_case_study', publicFunction: 'public_case_studies', toRow, fromRow,
});

export const getCaseStudies = table.getAll;
export const getPublishedCaseStudies = table.getPublished;
export const saveCaseStudy = table.save;
export const publishCaseStudy = table.publish;
export const setCaseStudyStatus = table.setStatus;
export const deleteCaseStudy = table.remove;
