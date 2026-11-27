/** categoryRepository.js: map categories and their pin colours. */

import { backend } from '../backends/index.js';

export const getCategories = () => backend.categories.getCategories();
export const saveCategory = (category) => backend.categories.saveCategory(category);
export const setCategoryColor = (id, color) => backend.categories.setCategoryColor(id, color);
