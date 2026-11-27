/** projectRepository.js: map projects. Admin reads and writes need a signed-in admin. */

import { backend } from '../backends/index.js';

export const getProjects = () => backend.projects.getProjects();
export const getPublishedProjects = () => backend.projects.getPublishedProjects();
export const saveProject = (project) => backend.projects.saveProject(project);
export const publishProject = (id) => backend.projects.publishProject(id);
export const setProjectStatus = (id, status) => backend.projects.setProjectStatus(id, status);
export const deleteProject = (id) => backend.projects.deleteProject(id);
