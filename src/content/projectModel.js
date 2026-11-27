/** Rules for map projects (pure, unit-tested). One record = one pin on the public map. */

export const METHOD_OPTIONS = [
  'UAV Aeromagnetics', 'UAV Magnetics', 'LiDAR Analytics', 'LiDAR + Multispectral', 'Radiometrics & Thermal',
  'UAV Radiometrics + Mag', 'Research & Calibration', 'Sensor R&D',
];

const num = (v) => (v === null || v === undefined || v === '' || !Number.isFinite(Number(v)) ? null : Number(v));
const TEXT = ['id', 'title', 'category_id', 'method', 'location', 'public_summary'];

export const newProjectId = (now = Date.now()) => `p_${now.toString(36)}${Math.random().toString(36).slice(2, 6)}`;

/** The public fields. Must match public.project_snapshot() in migration 002. */
export function toSnapshot(p) {
  const snapshot = {};
  for (const f of TEXT) snapshot[f] = p?.[f] ?? '';
  snapshot.lat = num(p?.lat);
  snapshot.lng = num(p?.lng);
  snapshot.show_on_map = Boolean(p?.show_on_map);
  return snapshot;
}

export function saveProblems(p) {
  const problems = {};
  if (!String(p.title || '').trim()) problems.title = 'A title is required.';
  const given = (v) => v !== null && v !== undefined && v !== '';
  if (given(p.lat) && (num(p.lat) === null || Math.abs(num(p.lat)) > 90)) problems.lat = 'Latitude must be between -90 and 90.';
  if (given(p.lng) && (num(p.lng) === null || Math.abs(num(p.lng)) > 180)) problems.lng = 'Longitude must be between -180 and 180.';
  return problems;
}

export function publishProblems(p) {
  const problems = saveProblems(p);
  if (p.show_on_map && (num(p.lat) === null || num(p.lng) === null)) {
    problems.lat = problems.lat || 'Set a location, or turn off "Show pin on the public map".';
  }
  return problems;
}

export const mapProjects = (list) => list.filter((p) => p.show_on_map && num(p.lat) !== null && num(p.lng) !== null);
