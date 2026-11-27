/** Rules for case studies (pure, unit-tested). */

export const MODES = [
  { id: 'article', label: 'Written case study' },
  { id: 'external', label: 'External report link' },
];

/** The public industry filter. Ids are category ids. */
export const SECTOR_FILTERS = [
  { id: 'all', label: 'All' },
  { id: 'cat_mining', label: 'Mining & Energy' },
  { id: 'cat_defense', label: 'Defence' },
  { id: 'cat_environmental', label: 'Environmental Monitoring' },
];

/** Industry page route -> sector. */
export const SECTOR_BY_ROUTE = {
  'client-mining': 'cat_mining', 'client-defense': 'cat_defense', 'client-env': 'cat_environmental', 'client-collab': 'cat_collaboration',
};

const TEXT = [
  'id', 'slug', 'mode', 'title', 'tag', 'sector', 'organization', 'method', 'location', 'survey_date', 'summary', 'challenge',
  'methodology', 'results', 'flight_altitude', 'sensor_array', 'external_url', 'cover_image', 'cover_alt', 'heatmap_image',
  'heatmap_alt', 'project_id',
];

/** The public fields. Must match public.case_study_snapshot() in migration 002. */
export function toSnapshot(c) {
  const snapshot = {};
  for (const f of TEXT) snapshot[f] = c?.[f] ?? '';
  snapshot.featured = Boolean(c?.featured);
  return snapshot;
}

export function slugify(title, id = '') {
  const base = String(title || '').normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
    .replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 70).replace(/-+$/, '') || 'case-study';
  const tail = String(id).replace(/[^a-z0-9]/gi, '').slice(-4).toLowerCase();
  return tail ? `${base}-${tail}` : base;
}

export const emptyCaseStudy = (now = Date.now()) => ({
  ...toSnapshot({}), id: `cs_${now.toString(36)}${Math.random().toString(36).slice(2, 6)}`, mode: 'article',
  sector: 'cat_mining', status: 'draft', published_data: null,
});

/** Fill the form from a map project, so nothing has to be typed twice. Empty project values do not erase anything. */
export function prefillFromProject(study, project) {
  const filled = {
    title: project.title, sector: project.category_id, location: project.location, method: project.method,
    summary: project.public_summary,
  };
  const next = { ...study, project_id: project.id };
  for (const [k, v] of Object.entries(filled)) if (v) next[k] = v;
  return next;
}

/** Only ordinary web links are ever opened. */
export const safeUrl = (url) => (/^https?:\/\/[^\s]+$/i.test(String(url || '').trim()) ? String(url).trim() : '');

export function saveProblems(c) {
  const problems = {};
  if (!String(c.title || '').trim()) problems.title = 'A title is required.';
  if (c.external_url && !safeUrl(c.external_url)) problems.external_url = 'Enter a full web address starting with https://';
  return problems;
}

export function publishProblems(c) {
  const problems = saveProblems(c);
  if (c.mode === 'external' && !safeUrl(c.external_url)) problems.external_url = 'Enter the report link, starting with https://';
  if (c.mode !== 'external' && !String(c.summary || '').trim()) problems.summary = 'A summary is required before publishing.';
  return problems;
}

export const inSector = (list, sector) => list.filter((c) => sector === 'all' || c.sector === sector);
export const findBySlug = (list, slug) => list.find((c) => c.slug === slug) || null;
export const homeTiles = (list, max = 3) => [...list.filter((c) => c.featured), ...list.filter((c) => !c.featured)].slice(0, max);
export const forProject = (list, projectId) => list.find((c) => c.project_id && c.project_id === projectId) || null;

export function formatDate(value) {
  if (!value) return '';
  const [y, m, d] = String(value).split('-').map(Number);
  if (!y || !m) return String(value);
  return new Date(Date.UTC(y, m - 1, d || 1)).toLocaleDateString('en-CA', { year: 'numeric', month: 'long', timeZone: 'UTC' });
}
