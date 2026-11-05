// 3XMAG Admin Portal (demo — data lives in localStorage)

// Seed projects copied from P1's OLInteractiveMap.jsx so the demo matches the real site.
const SEED_PROJECTS = [
  { id: 'p1', title: 'Sudbury Nickel-Copper Sweep', category: 'mining', method: 'UAV Aeromagnetics', location: 'Sudbury, ON, Canada', lat: 46.49, lon: -80.99, desc: 'Mapped a 1.2km anomaly zone identifying two drill-ready nickel-copper targets under 40m of glacial till.', status: 'active' },
  { id: 'p2', title: 'Mer Bleue Ordnance Mapping', category: 'defense', method: 'UAV Magnetics', location: 'Ottawa, ON, Canada', lat: 45.39, lon: -75.49, desc: 'Scanned Ottawa wetlands using triaxial magnetometer array to map legacy ordnance anomalies with zero ground footprint.', status: 'active' },
  { id: 'p3', title: 'Ottawa Biomass & Volume Audit', category: 'env', method: 'LiDAR Analytics', location: 'Ottawa Region, ON, Canada', lat: 45.42, lon: -75.70, desc: 'Deployed multi-return LiDAR arrays over 450ha of commercial forestry grids mapping canopy metrics and biomass indices.', status: 'active' },
  { id: 'p4', title: 'Carleton Quantum Calibration', category: 'collab', method: 'Research & Calibration', location: 'Ottawa, ON, Canada', lat: 45.38, lon: -75.70, desc: 'Calibrated active compensation filters for atomic magnetometers, reducing noise floor below 0.3 nT under full motor load.', status: 'active' },
  { id: 'p5', title: 'Timmins Gold Target Survey', category: 'mining', method: 'UAV Aeromagnetics', location: 'Timmins, ON, Canada', lat: 48.47, lon: -81.33, desc: 'High-resolution aeromagnetic survey to delineate gold-bearing shear zones in the Abitibi Greenstone Belt.', status: 'active' },
  { id: 'p6', title: 'St. Lawrence Watershed Hydrology', category: 'env', method: 'LiDAR + Multispectral', location: 'St. Lawrence River Basin, NY', lat: 44.70, lon: -76.10, desc: 'Generated 10cm contour DTMs over densely forested runoff basins, pinpointing active erosion pathways.', status: 'active' },
  { id: 'p7', title: 'Petawawa Range Safety Grid', category: 'defense', method: 'UAV Magnetics', location: 'Petawawa, ON, Canada', lat: 45.90, lon: -77.30, desc: 'Systematic magnetic anomaly grid sweep to certify military training range safety boundaries.', status: 'active' }
];

// Fictional sample inquiries for the demo.
const SEED_INQUIRIES = [
  { id: 'i1', name: 'Sample Contact A', org: 'Example Mining Co.', email: 'contact-a@example.com', category: 'mining', projectType: 'Aeromagnetic survey', location: 'Val-d\'Or, QC', lat: 48.10, lon: -77.78, budget: '$30k–$100k', timeline: '1–3 months', file: 'boundary.kmz', status: 'New' },
  { id: 'i2', name: 'Sample Contact B', org: 'Example Forestry Group', email: 'contact-b@example.com', category: 'env', projectType: 'LiDAR canopy survey', location: 'Algonquin Park, ON', lat: 45.84, lon: -78.38, budget: '$10k–$30k', timeline: '3–6 months', file: 'stands.kml', status: 'In review' },
  { id: 'i3', name: 'Sample Contact C', org: 'Example Engineering Ltd.', email: 'contact-c@example.com', category: 'defense', projectType: 'UXO magnetic sweep', location: 'Kingston, ON', lat: 44.23, lon: -76.49, budget: '$100k+', timeline: 'Under 1 month', file: 'site_area.kmz', status: 'Quoted' }
];

const COLORS = { mining: '#eab308', defense: '#ef4444', env: '#22c55e', collab: '#0a84ff' };
const LABELS = { mining: 'Mining', defense: 'Defense', env: 'Environmental', collab: 'Collaboration' };

const clone = (x) => JSON.parse(JSON.stringify(x));
const load = (key, fallback) => {
  try { return JSON.parse(localStorage.getItem(key)) || clone(fallback); }
  catch { return clone(fallback); }
};

let projects = load('3xmag_admin_projects', SEED_PROJECTS);
let inquiries = load('3xmag_admin_inquiries', SEED_INQUIRIES);

function save() {
  localStorage.setItem('3xmag_admin_projects', JSON.stringify(projects));
  localStorage.setItem('3xmag_admin_inquiries', JSON.stringify(inquiries));
}

const $ = (id) => document.getElementById(id);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

function toast(msg) {
  const t = $('toast');
  t.textContent = msg;
  t.classList.add('show');
  clearTimeout(toast.timer);
  toast.timer = setTimeout(() => t.classList.remove('show'), 2600);
}

// ---------- Tabs ----------
document.querySelectorAll('.tab').forEach((tab) => {
  tab.addEventListener('click', () => {
    document.querySelectorAll('.tab').forEach((t) => t.classList.remove('active'));
    document.querySelectorAll('.tab-panel').forEach((p) => p.classList.remove('active'));
    tab.classList.add('active');
    $('panel-' + tab.dataset.tab).classList.add('active');
    if (tab.dataset.tab === 'map') initMap();
  });
});

// ---------- Projects ----------
function renderProjects() {
  const q = $('project-search').value.toLowerCase().trim();
  const cat = $('project-category').value;
  const st = $('project-status').value;

  const rows = projects.filter((p) =>
    (cat === 'all' || p.category === cat) &&
    (st === 'all' || p.status === st) &&
    (!q || [p.title, p.location, p.method].join(' ').toLowerCase().includes(q))
  );

  $('projects-body').innerHTML = rows.length ? rows.map((p) => `
    <tr>
      <td>
        <div class="cell-title">${esc(p.title)}</div>
        <div class="cell-sub">${esc(p.location)}</div>
      </td>
      <td><span class="dot" style="background:${COLORS[p.category]}"></span>${LABELS[p.category]}</td>
      <td>${esc(p.method)}</td>
      <td><span class="badge ${p.status === 'active' ? 'badge-active' : 'badge-archived'}">${p.status === 'active' ? 'Active' : 'Archived'}</span></td>
      <td>
        <div class="row-actions">
          <button class="btn btn-sm" data-action="edit" data-id="${p.id}">Edit</button>
          <button class="btn btn-sm" data-action="archive" data-id="${p.id}">${p.status === 'active' ? 'Archive' : 'Restore'}</button>
          <button class="btn btn-sm btn-danger" data-action="delete" data-id="${p.id}">Delete</button>
        </div>
      </td>
    </tr>`).join('') : `<tr><td colspan="5" class="empty">No projects match.</td></tr>`;
}

$('projects-body').addEventListener('click', (e) => {
  const btn = e.target.closest('button[data-action]');
  if (!btn) return;
  const p = projects.find((x) => x.id === btn.dataset.id);
  if (!p) return;

  if (btn.dataset.action === 'edit') openModal(p);
  if (btn.dataset.action === 'archive') {
    p.status = p.status === 'active' ? 'archived' : 'active';
    save(); refresh();
    toast(p.status === 'active' ? 'Project restored' : 'Project archived');
  }
  if (btn.dataset.action === 'delete' && confirm(`Delete "${p.title}"? This can't be undone.`)) {
    projects = projects.filter((x) => x.id !== p.id);
    save(); refresh();
    toast('Project deleted');
  }
});

['project-search', 'project-category', 'project-status'].forEach((id) =>
  $(id).addEventListener('input', renderProjects)
);

// ---------- Modal ----------
function openModal(p = null, prefill = null) {
  const data = p || prefill || {};
  $('modal-title').textContent = p ? 'Edit project' : 'Add project';
  $('f-id').value = p ? p.id : '';
  $('f-title').value = data.title || '';
  $('f-category').value = data.category || 'mining';
  $('f-method').value = data.method || '';
  $('f-location').value = data.location || '';
  $('f-lat').value = data.lat ?? '';
  $('f-lon').value = data.lon ?? '';
  $('f-status').value = data.status || 'active';
  $('f-desc').value = data.desc || '';
  $('project-modal').classList.add('open');
  $('f-title').focus();
}

function closeModal() { $('project-modal').classList.remove('open'); }

$('btn-add-project').addEventListener('click', () => openModal());
$('btn-modal-close').addEventListener('click', closeModal);
$('btn-modal-cancel').addEventListener('click', closeModal);
$('project-modal').addEventListener('click', (e) => { if (e.target.id === 'project-modal') closeModal(); });

$('project-form').addEventListener('submit', (e) => {
  e.preventDefault();
  const record = {
    title: $('f-title').value.trim(),
    category: $('f-category').value,
    method: $('f-method').value.trim(),
    location: $('f-location').value.trim(),
    lat: parseFloat($('f-lat').value),
    lon: parseFloat($('f-lon').value),
    status: $('f-status').value,
    desc: $('f-desc').value.trim()
  };
  const id = $('f-id').value;
  if (id) {
    Object.assign(projects.find((x) => x.id === id), record);
    toast('Project updated');
  } else {
    projects.unshift({ id: 'p' + Date.now(), ...record });
    toast('Project added');
  }
  save(); refresh(); closeModal();
});

// ---------- Inquiries ----------
const STATUS_BADGE = { 'New': 'badge-new', 'In review': 'badge-warn', 'Quoted': 'badge' };

function renderInquiries() {
  const q = $('inquiry-search').value.toLowerCase().trim();
  const rows = inquiries.filter((i) =>
    !q || [i.name, i.org, i.email, i.location, i.projectType].join(' ').toLowerCase().includes(q)
  );

  $('inquiries-body').innerHTML = rows.length ? rows.map((i) => `
    <tr>
      <td>
        <div class="cell-title">${esc(i.name)}</div>
        <div class="cell-sub">${esc(i.org)} · ${esc(i.email)}</div>
      </td>
      <td>
        <div>${esc(i.projectType)}</div>
        <div class="cell-sub">${esc(i.location)}</div>
      </td>
      <td>
        <div>${esc(i.budget)}</div>
        <div class="cell-sub">${esc(i.timeline)}</div>
      </td>
      <td class="small">${esc(i.file)}</td>
      <td><span class="badge ${STATUS_BADGE[i.status] || ''}">${esc(i.status)}</span></td>
      <td>
        <div class="row-actions">
          <button class="btn btn-sm" data-action="convert" data-id="${i.id}">Convert to project</button>
        </div>
      </td>
    </tr>`).join('') : `<tr><td colspan="6" class="empty">No inquiries match.</td></tr>`;
}

$('inquiries-body').addEventListener('click', (e) => {
  const btn = e.target.closest('button[data-action="convert"]');
  if (!btn) return;
  const i = inquiries.find((x) => x.id === btn.dataset.id);
  if (!i) return;
  // Pre-fill the project form; the admin reviews and removes anything confidential before saving.
  openModal(null, {
    title: i.projectType + ' — ' + i.location,
    category: i.category,
    method: '',
    location: i.location,
    lat: i.lat,
    lon: i.lon,
    status: 'archived',
    desc: ''
  });
  toast('Form pre-filled — review before publishing');
});

$('inquiry-search').addEventListener('input', renderInquiries);

// ---------- Map (OpenLayers + OpenStreetMap tiles) ----------
let map = null;
let vectorSource = null;

function pinStyle(category) {
  return new ol.style.Style({
    image: new ol.style.Circle({
      radius: 8,
      fill: new ol.style.Fill({ color: COLORS[category] }),
      stroke: new ol.style.Stroke({ color: '#ffffff', width: 2 })
    })
  });
}

function drawPins() {
  if (!vectorSource) return;
  vectorSource.clear();
  projects.filter((p) => p.status === 'active').forEach((p) => {
    const f = new ol.Feature({ geometry: new ol.geom.Point(ol.proj.fromLonLat([p.lon, p.lat])), project: p });
    f.setStyle(pinStyle(p.category));
    vectorSource.addFeature(f);
  });
}

function initMap() {
  if (typeof ol === 'undefined') {
    $('map').innerHTML = '<div class="empty">Map library failed to load (check internet connection).</div>';
    return;
  }
  if (map) { drawPins(); setTimeout(() => map.updateSize(), 50); return; }

  vectorSource = new ol.source.Vector();
  map = new ol.Map({
    target: 'map',
    layers: [
      new ol.layer.Tile({
        source: new ol.source.XYZ({
          url: 'https://services.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Dark_Gray_Base/MapServer/tile/{z}/{y}/{x}',
          attributions: 'Tiles © Esri — Esri, DeLorme, NAVTEQ',
          maxZoom: 16
        })
      }),
      new ol.layer.Tile({
        source: new ol.source.XYZ({
          url: 'https://services.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Dark_Gray_Reference/MapServer/tile/{z}/{y}/{x}',
          maxZoom: 16
        }),
        zIndex: 5
      }),
      new ol.layer.Vector({ source: vectorSource, zIndex: 10 })
    ],
    view: new ol.View({ center: ol.proj.fromLonLat([-77.5, 46.0]), zoom: 5.5 })
  });
  drawPins();

  map.on('click', (evt) => {
    const f = map.forEachFeatureAtPixel(evt.pixel, (x) => x, { hitTolerance: 6 });
    const box = $('map-selected');
    if (!f) { box.className = 'muted small'; box.textContent = 'Click a pin to see its details.'; return; }
    const p = f.get('project');
    box.className = 'small';
    box.innerHTML = `
      <div class="cell-title">${esc(p.title)}</div>
      <div class="cell-sub" style="margin-bottom:6px;">${esc(p.location)} · ${esc(p.method)}</div>
      <div>${esc(p.desc)}</div>`;
  });
}

// ---------- Init ----------
function refresh() {
  renderProjects();
  renderInquiries();
  drawPins();
}

refresh();
