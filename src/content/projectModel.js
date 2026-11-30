/**
 * Rules for projects (pure, unit-tested). One project = one row in the main table: its map pin, its details and,
 * optionally, its case study. `state` is Draft, Active or Archived; only Active projects are on the website.
 */

import { slugify, safeUrl, linksOf, cleanLinks } from './caseStudyModel.js';

export const METHOD_OPTIONS = [
  'UAV magnetometry', 'Ground magnetometry', 'Gravity surveying', 'Audio-magnetotellurics (AMT)',
];

export const CASE_TYPES = [
  { id: 'none', label: 'No case study' },
  { id: 'article', label: 'Case study' },
];

export const STATES = [
  { id: 'draft', label: 'Draft', badge: 'p-badge-amber' },
  { id: 'active', label: 'Active', badge: 'p-badge-green' },
  { id: 'archived', label: 'Archived', badge: 'p-badge-gray' },
];

export const PRECISION_OPTIONS = [
  { id: 'regional', label: 'Regional (approximate)' },
  { id: 'local', label: 'Local area' },
  { id: 'exact', label: 'Exact site' },
];

const num = (v) => (v === null || v === undefined || v === '' || !Number.isFinite(Number(v)) ? null : Number(v));

const TEXT = [
  'id', 'title', 'category_id', 'method', 'location', 'public_summary',
  'slug', 'organization', 'survey_date', 'challenge', 'methodology', 'results', 'flight_altitude', 'sensor_array',
  'cover_image', 'cover_alt', 'heatmap_image', 'heatmap_alt',
  'method_tags', 'limits', 'image_credit', 'attribution',
  // never sent to visitors
  'source_reference', 'approved_by', 'approved_on', 'approved_at',
];

export const newProjectId = (now = Date.now()) => `p_${now.toString(36)}${Math.random().toString(36).slice(2, 6)}`;

/** Every editable column, tidied. Used to save and to detect unsaved changes. */
export function toRecord(p) {
  const record = {};
  for (const f of TEXT) record[f] = p?.[f] ?? '';
  record.lat = num(p?.lat);
  record.lng = num(p?.lng);
  record.location_precision = p?.location_precision || 'regional';
  // (before migration 006 there was only the on/off flag)
  record.state = p?.state || (p?.show_on_map ? 'active' : 'draft');
  record.show_on_map = record.state === 'active';
  // there is one kind of case study: a page, with optional links on it
  record.case_study_type = !p?.case_study_type || p.case_study_type === 'none' ? 'none' : 'article';
  record.links = linksOf(p).map((l) => ({ label: l?.label ?? '', url: l?.url ?? '' }));
  record.featured = Boolean(p?.featured);
  return record;
}

/** A new project starts as a draft, with no coordinates. */
export const emptyProject = () => ({
  ...toRecord({}), id: newProjectId(), category_id: 'cat_mining', method: METHOD_OPTIONS[0],
});

/** Ticking "Approved" records who and when; unticking removes both. */
export const setApproval = (p, approved, by = '', now = new Date()) => ({
  ...p,
  approved_on: approved ? p.approved_on || now.toLocaleDateString('en-CA') : '',
  approved_by: approved ? p.approved_by || by : '',
  approved_at: approved ? now.toISOString() : '',
});

export const isApproved = (p) => Boolean(p?.approved_on && String(p?.approved_by || '').trim());

/** Everything visitors see. Keep in step with project_public_content() in migration 007. */
export function publicContent(p) {
  const { id, slug, featured, show_on_map: shown, ...content } = { ...publicCaseStudy({ ...p, slug: 'x', case_study_type: 'article' }), ...publicProject(p) };
  return JSON.stringify({ ...content, case_study_type: toRecord(p).case_study_type });
}

/** An approval covers what was approved: changing anything visitors see removes it. */
export const keepApproval = (before, after) => (publicContent(before) === publicContent(after) ? after : setApproval(after, false));

/** A web address is made from the title the first time a project gets a case study, and never changes afterwards. */
export const withSlug = (p) => ((p.case_study_type || 'none') !== 'none' && !p.slug ? { ...p, slug: slugify(p.title, p.id) } : p);

export function saveProblems(p) {
  const problems = {};
  if (!String(p.title || '').trim()) problems.title = 'A title is required.';
  const given = (v) => v !== null && v !== undefined && v !== '';
  if (given(p.lat) && (num(p.lat) === null || Math.abs(num(p.lat)) > 90)) problems.lat = 'Latitude must be between -90 and 90.';
  if (given(p.lng) && (num(p.lng) === null || Math.abs(num(p.lng)) > 180)) problems.lng = 'Longitude must be between -180 and 180.';
  if (cleanLinks(linksOf(p)).some((l) => !safeUrl(l.url))) problems.links = 'Every link needs a full web address starting with https://';
  // an active project is on the website, so its case study must be usable
  if (toRecord(p).show_on_map && p.case_study_type === 'article' && !String(p.public_summary || '').trim()) problems.public_summary = 'An active case study needs a summary.';
  if (toRecord(p).show_on_map && !isApproved(p)) problems.approved_on = 'Tick Approved before making this project active.';
  return problems;
}

/** What visitors receive for the map. Must match public.public_projects() in migration 006. */
export function publicProject(p) {
  const r = toRecord(p);
  return {
    id: r.id, title: r.title, category_id: r.category_id, method: r.method, method_tags: r.method_tags,
    location: r.location, location_precision: r.location_precision, public_summary: r.public_summary, lat: r.lat, lng: r.lng, show_on_map: r.show_on_map,
  };
}

/** What visitors receive for the case study, or null. Must match public.public_case_studies() in migration 006. */
export function publicCaseStudy(p) {
  const r = toRecord(p);
  if (r.case_study_type === 'none' || !r.slug) return null;
  return {
    id: r.id, project_id: r.id, slug: r.slug, mode: r.case_study_type, title: r.title, tag: '', sector: r.category_id,
    organization: r.organization, method: r.method, method_tags: r.method_tags, location: r.location, survey_date: r.survey_date,
    summary: r.public_summary, challenge: r.challenge, methodology: r.methodology, results: r.results,
    flight_altitude: r.flight_altitude, sensor_array: r.sensor_array, links: cleanLinks(r.links),
    cover_image: r.cover_image, cover_alt: r.cover_alt, heatmap_image: r.heatmap_image, heatmap_alt: r.heatmap_alt,
    limits: r.limits, image_credit: r.image_credit, attribution: r.attribution, featured: r.featured,
  };
}

/** The website as it would look with `edited` saved and active: used by the admin preview. */
export function previewRecords(all, edited) {
  const shown = [{ ...edited, state: 'active' }, ...all.filter((p) => p.id !== edited.id && toRecord(p).show_on_map)];
  const byFeatured = (a, b) => Number(Boolean(b.featured)) - Number(Boolean(a.featured)) || String(a.title).localeCompare(String(b.title));
  return {
    projects: shown.map(publicProject),
    caseStudies: shown.map(publicCaseStudy).filter(Boolean).sort(byFeatured),
  };
}

export const mapProjects = (list) => list.filter((p) => p.show_on_map && num(p.lat) !== null && num(p.lng) !== null);
