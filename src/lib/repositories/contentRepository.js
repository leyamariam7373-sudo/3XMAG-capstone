/** contentRepository.js: editable website text and images (CMS). */

import { backend } from '../backends/index.js';

export const getSiteContent = () => backend.content.getSiteContent();
export const publishSiteContent = (allContent, author) => backend.content.publishSiteContent(allContent, author);
