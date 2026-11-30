/** caseStudyRepository.js: the published case studies. They are edited as part of their project. */

import { backend } from '../backends/index.js';

export const getPublishedCaseStudies = () => backend.caseStudies.getPublishedCaseStudies();
