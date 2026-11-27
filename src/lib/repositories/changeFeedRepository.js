/** changeFeedRepository.js: live updates for the admin console. Returns an unsubscribe function. */

import { backend } from '../backends/index.js';

export const subscribeToWebsiteChanges = (handlers) => backend.changeFeed.subscribeToWebsiteChanges(handlers);
