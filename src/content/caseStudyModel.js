/** Helpers for the published case studies (pure, unit-tested). A case study is part of its project. */

/** The public industry filter. Ids are category ids. */
export const SECTOR_FILTERS = [
  { id: 'all', label: 'All' },
  { id: 'cat_mining', label: 'Mining & Energy' },
  { id: 'cat_defense', label: 'Defence' },
  { id: 'cat_environmental', label: 'Environmental Monitoring' },
];

/** Industry page route -> sector. */
export const SECTOR_BY_ROUTE = {
  'client-mining': 'cat_mining', 'client-defense': 'cat_defense', 'client-env': 'cat_environmental',
};

export function slugify(title, id = '') {
  const base = String(title || '').normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
    .replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 70).replace(/-+$/, '') || 'case-study';
  const tail = String(id).replace(/[^a-z0-9]/gi, '').slice(-4).toLowerCase();
  return tail ? `${base}-${tail}` : base;
}

/** Only ordinary web links are ever opened. */
export const safeUrl = (url) => (/^https?:\/\/[^\s]+$/i.test(String(url || '').trim()) ? String(url).trim() : '');

/** The links listed on a case study page. (Before migration 005 there was a single `external_url`.) */
export function linksOf(study) {
  if (Array.isArray(study?.links)) return study.links;
  return study?.external_url ? [{ label: '', url: study.external_url }] : [];
}

/** Rows ready to save: trimmed, without the completely empty ones. */
export const cleanLinks = (links) => links
  .map((l) => ({ label: String(l?.label || '').trim(), url: String(l?.url || '').trim() }))
  .filter((l) => l.label || l.url);

export const inSector = (list, sector) => list.filter((c) => sector === 'all' || c.sector === sector);
export const findBySlug = (list, slug) => list.find((c) => c.slug === slug) || null;
/** How many case studies the home page has room for, beside the "view all" tile. */
export const HOME_LIMIT = 2;
/** The home page shows exactly the case studies ticked "Show on the home page". */
export const homeCases = (list) => list.filter((c) => c.featured).slice(0, HOME_LIMIT);
/** Industry pages: ticked ones first, then the rest. */
export const homeTiles = (list, max = 3) => [...list.filter((c) => c.featured), ...list.filter((c) => !c.featured)].slice(0, max);
// The findings may end with a "Value:" paragraph, which the case study page shows under its own heading.
const VALUE_MARK = '\n\nValue: ';

/** [findings, value] from the saved text. Spaces and new lines being typed are kept. */
export function splitValue(results) {
  const text = String(results || '');
  const at = text.lastIndexOf(VALUE_MARK);
  if (at >= 0) return [text.slice(0, at), text.slice(at + VALUE_MARK.length)];
  const typed = text.match(/(^|\n)\s*Value:[ \t]*/); // written by hand in an older record
  return typed ? [text.slice(0, typed.index), text.slice(typed.index + typed[0].length)] : [text, ''];
}

export const joinValue = (findings, value) => (value ? `${findings}${VALUE_MARK}${value}` : findings);

export const forProject = (list, projectId) => list.find((c) => c.project_id && c.project_id === projectId) || null;

export function formatDate(value) {
  if (!value) return '';
  const [y, m, d] = String(value).split('-').map(Number);
  if (!y || !m) return String(value);
  return new Date(Date.UTC(y, m - 1, d || 1)).toLocaleDateString('en-CA', { year: 'numeric', month: 'long', timeZone: 'UTC' });
}
