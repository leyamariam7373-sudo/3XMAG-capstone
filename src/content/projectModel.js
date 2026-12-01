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

export const CLEARANCE_OPTIONS = [
  { id: 'public', label: 'Public' },
  { id: 'nda', label: 'NDA (not for publication)' },
  { id: 'partner_review', label: 'Waiting for partner review' },
];

export const LANGUAGES = ['English', 'French', 'Spanish'];

const num = (v) => (v === null || v === undefined || v === '' || !Number.isFinite(Number(v)) ? null : Number(v));

const TEXT = [
  'id', 'title', 'category_id', 'method', 'location', 'public_summary',
  'slug', 'organization', 'survey_date', 'challenge', 'methodology', 'results', 'flight_altitude', 'sensor_array',
  'cover_image', 'cover_alt', 'heatmap_image', 'heatmap_alt',
  'method_tags', 'limits', 'image_credit', 'attribution',
  // never sent to visitors
  'source_reference', 'approved_by', 'approved_on', 'approved_at',
  'claim_owner', 'clearance', 'content_language', 'reviewed_on', 'next_review_on',
  'location_approved_by', 'location_approved_on', 'location_approved_at',
  'media_approved_by', 'media_approved_on', 'media_approved_at',
];

export const newProjectId = (now = Date.now()) => `p_${now.toString(36)}${Math.random().toString(36).slice(2, 6)}`;

/** Every editable column, tidied. Used to save and to detect unsaved changes. */
export function toRecord(p) {
  const record = {};
  for (const f of TEXT) record[f] = p?.[f] ?? '';
  record.lat = num(p?.lat);
  record.lng = num(p?.lng);
  record.location_precision = p?.location_precision || 'regional';
  record.content_language = p?.content_language || 'English';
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
  ...toRecord({}), id: newProjectId(), category_id: 'cat_mining', method: METHOD_OPTIONS[0], content_language: LANGUAGES[0],
});

const MEDIA_FIELDS = ['cover_image', 'cover_alt', 'heatmap_image', 'heatmap_alt', 'image_credit'];
const PLACE_FIELDS = ['lat', 'lng', 'location_precision'];

/** Everything visitors see, apart from the admin's own switches. */
function visible(p) {
  const { id, slug, featured, show_on_map: shown, ...content } = { ...publicCaseStudy({ ...p, slug: 'x', case_study_type: 'article' }), ...publicProject(p) };
  return { ...content, case_study_type: toRecord(p).case_study_type };
}

/**
 * Pin position and photos are approved separately from the text. Each has its own tick (`prefix`_by, _on, _at), covers
 * its own part of what visitors see, and is only needed when there is something to approve.
 * Keep in step with migration 009.
 */
export const APPROVALS = [
  {
    prefix: 'approved', label: 'Text approved', needed: () => true,
    covers: (p) => Object.entries(visible(p)).filter(([k]) => !MEDIA_FIELDS.includes(k) && !PLACE_FIELDS.includes(k)),
  },
  {
    prefix: 'location_approved', label: 'Pin position approved', needed: (p) => num(p.lat) !== null || num(p.lng) !== null,
    covers: (p) => PLACE_FIELDS.map((k) => visible(p)[k]),
  },
  {
    prefix: 'media_approved', label: 'Photos approved', needed: (p) => Boolean(p.cover_image || p.heatmap_image),
    covers: (p) => MEDIA_FIELDS.map((k) => visible(p)[k]),
  },
];

/** Ticking an approval records who and when; unticking removes both. */
export const setApproval = (p, approved, by = '', now = new Date(), prefix = 'approved') => ({
  ...p,
  [`${prefix}_on`]: approved ? p[`${prefix}_on`] || now.toLocaleDateString('en-CA') : '',
  [`${prefix}_by`]: approved ? p[`${prefix}_by`] || by : '',
  [`${prefix}_at`]: approved ? now.toISOString() : '',
});

const ticked = (p, prefix) => Boolean(p?.[`${prefix}_on`] && String(p?.[`${prefix}_by`] || '').trim());

/** The approvals this project still needs. */
export const missingApprovals = (p) => APPROVALS.filter((a) => a.needed(p) && !ticked(p, a.prefix));

export const isApproved = (p) => missingApprovals(p || {}).length === 0;

/** An approval covers what was approved: changing that part of what visitors see removes it. */
export const keepApproval = (before, after) => APPROVALS.reduce(
  (next, a) => (JSON.stringify(a.covers(before)) === JSON.stringify(a.covers(after)) ? next : setApproval(next, false, '', undefined, a.prefix)),
  after,
);

/** A web address is made from the title the first time a project gets a case study, and never changes afterwards. */
export const withSlug = (p) => ((p.case_study_type || 'none') !== 'none' && !p.slug ? { ...p, slug: slugify(p.title, p.id) } : p);

// What technical content needs before it can be public. Keep in step with project_governance() in migration 008.
const REQUIRED_TO_PUBLISH = [
  ['public_summary', 'a summary'], ['category_id', 'a category'], ['location', 'a location'], ['content_language', 'the language'],
  ['source_reference', 'a source reference'], ['claim_owner', 'a claim owner'], ['clearance', 'a clearance of Public'],
  ['reviewed_on', 'the last technical review date'], ['next_review_on', 'the next review date'],
];

/** The reason a project's ownership record does not allow it to be public, or ''. */
export function governanceGaps(p) {
  if (p.clearance === 'nda' || p.clearance === 'partner_review') return 'Only projects cleared as Public can be active. Keep NDA and partner-review projects in Draft or Archived.';
  const missing = REQUIRED_TO_PUBLISH.filter(([field]) => !String(p[field] || '').trim()).map(([, name]) => name);
  if (missing.length) return `Before making this project active, add: ${missing.join(', ')}.`;
  if (p.next_review_on <= p.reviewed_on) return 'The next review date must be after the last technical review date.';
  return '';
}

/** What is still needed before this project can be Active: [{ field, label }], in the order of the form. */
export function publishChecklist(p) {
  const empty = (field) => !String(p[field] || '').trim();
  const name = (text) => text.replace(/^(a|the) /, '').replace(/^./, (ch) => ch.toUpperCase());
  const needed = [['title', 'a title'], ...REQUIRED_TO_PUBLISH].filter(([field]) => empty(field)).map(([field, text]) => ({ field, label: field === 'clearance' ? 'Clearance: Public' : name(text) }));
  if (!empty('clearance') && p.clearance !== 'public') needed.push({ field: 'clearance', label: 'Clearance must be Public' });
  if (!empty('reviewed_on') && !empty('next_review_on') && p.next_review_on <= p.reviewed_on) needed.push({ field: 'next_review_on', label: 'Next review after the last one' });
  return [...needed, ...missingApprovals(p).map((a) => ({ field: a.prefix, label: a.label }))];
}

/** True once the next review date has arrived (dates are 'YYYY-MM-DD'). */
export const reviewDue = (p, today = new Date().toLocaleDateString('en-CA')) => Boolean(p?.next_review_on) && p.next_review_on <= today;

export function saveProblems(p) {
  const problems = {};
  if (!String(p.title || '').trim()) problems.title = 'A title is required.';
  const given = (v) => v !== null && v !== undefined && v !== '';
  if (given(p.lat) && (num(p.lat) === null || Math.abs(num(p.lat)) > 90)) problems.lat = 'Latitude must be between -90 and 90.';
  if (given(p.lng) && (num(p.lng) === null || Math.abs(num(p.lng)) > 180)) problems.lng = 'Longitude must be between -180 and 180.';
  if (cleanLinks(linksOf(p)).some((l) => !safeUrl(l.url))) problems.links = 'Every link needs a full web address starting with https://';
  // an active project is on the website, so its record must be complete and cleared
  const gap = toRecord(p).show_on_map ? governanceGaps(p) : '';
  if (gap) problems.governance = gap;
  const unticked = toRecord(p).show_on_map ? missingApprovals(p) : [];
  if (unticked.length) problems.approved_on = `Tick ${unticked.map((a) => a.label).join(', ')} before making this project active.`;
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
