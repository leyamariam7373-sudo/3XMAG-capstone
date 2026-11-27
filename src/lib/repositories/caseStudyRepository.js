/** caseStudyRepository.js: case studies. Admin reads and writes need a signed-in admin. */

import { backend } from '../backends/index.js';

export const getCaseStudies = () => backend.caseStudies.getCaseStudies();
export const getPublishedCaseStudies = () => backend.caseStudies.getPublishedCaseStudies();
export const saveCaseStudy = (study) => backend.caseStudies.saveCaseStudy(study);
export const publishCaseStudy = (id) => backend.caseStudies.publishCaseStudy(id);
export const setCaseStudyStatus = (id, status) => backend.caseStudies.setCaseStudyStatus(id, status);
export const deleteCaseStudy = (id) => backend.caseStudies.deleteCaseStudy(id);
