/**
 * The lifecycle shared by map projects and case studies (database rules: migration 002).
 *
 *   draft      admins only
 *   published  visitors see the published snapshot; later edits stay private until published again
 *   archived   hidden from the website, kept in the admin
 *   binned     removed; restore (back to draft) or delete permanently
 */

export const TABS = [
  { id: 'published', label: 'Live' },
  { id: 'draft', label: 'Drafts' },
  { id: 'archived', label: 'Archived' },
  { id: 'binned', label: 'Bin' },
];

/** True when a published record has edits that visitors cannot see yet. */
export function hasUnpublishedChanges(record, toSnapshot) {
  if (record?.status !== 'published' || !record.published_data) return false;
  const draft = toSnapshot(record);
  const live = toSnapshot(record.published_data);
  return Object.keys(draft).some((k) => draft[k] !== live[k]);
}

export function stateOf(record, toSnapshot) {
  if (record.status === 'binned') return { id: 'binned', label: 'In the bin', badge: 'p-badge-gray' };
  if (record.status === 'archived') return { id: 'archived', label: 'Archived', badge: 'p-badge-gray' };
  if (record.status !== 'published') return { id: 'draft', label: 'Draft', badge: 'p-badge-amber' };
  return hasUnpublishedChanges(record, toSnapshot)
    ? { id: 'changed', label: 'Live · unpublished changes', badge: 'p-badge-amber' }
    : { id: 'published', label: 'Published', badge: 'p-badge-green' };
}

/** What the website would show if `record` were published now: used by the admin preview. */
export function previewList(allRecords, record, toSnapshot) {
  const others = allRecords
    .filter((r) => r.id !== record.id && r.status === 'published' && r.published_data)
    .map((r) => r.published_data);
  return [toSnapshot(record), ...others].sort(
    (a, b) => Number(Boolean(b.featured)) - Number(Boolean(a.featured)) || String(a.title).localeCompare(String(b.title)),
  );
}
