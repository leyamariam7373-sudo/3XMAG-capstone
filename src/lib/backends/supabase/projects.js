/**
 * backends/supabase/projects.js: map projects (table `projects`). See backends/README.md for the contract.
 * The app never imports this file directly; it goes through repositories/projectRepository.js.
 */

import { lifecycleTable } from './lifecycleTable.js';

const num = (v) => (v === null || v === undefined || v === '' ? null : Number(v));

const fromRow = (row) => ({
  ...row,
  category_id: row.category_id || '',
  categoryId: row.category_id || '',
  sector: row.category_id || '',
  method: row.method || '',
  location: row.location || '',
  public_summary: row.public_summary || '',
  lat: num(row.latitude ?? row.lat),
  lng: num(row.longitude ?? row.lng),
  show_on_map: Boolean(row.show_on_map),
});

const toRow = (p) => ({
  id: p.id,
  title: String(p.title || '').trim(),
  method: p.method || 'UAV Aeromagnetics',
  location: p.location || '',
  latitude: num(p.lat),
  longitude: num(p.lng),
  lat: num(p.lat),
  lng: num(p.lng),
  category_id: p.category_id || p.categoryId || null,
  public_summary: p.public_summary || '',
  show_on_map: Boolean(p.show_on_map),
});

const table = lifecycleTable({ table: 'projects', publishFunction: 'publish_project', publicFunction: 'public_projects', toRow, fromRow });

export const getProjects = table.getAll;
export const getPublishedProjects = table.getPublished;
export const saveProject = table.save;
export const publishProject = table.publish;
export const setProjectStatus = table.setStatus;
export const deleteProject = table.remove;
