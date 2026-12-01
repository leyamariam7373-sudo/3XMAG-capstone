/**
 * Map & Case Studies: the one list of projects. Each project holds its map pin, its details and, optionally, its
 * case study. Only Active projects are on the website (Draft and Archived are not). Saving an active one updates it.
 */
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Plus, MapPin, Settings, Save, Eye, Send, Pencil, Archive, Trash2, LocateFixed } from 'lucide-react';
import Map from 'ol/Map';
import View from 'ol/View';
import { defaults as defaultControls } from 'ol/control/defaults';
import VectorLayer from 'ol/layer/Vector';
import VectorSource from 'ol/source/Vector';
import Feature from 'ol/Feature';
import Point from 'ol/geom/Point';
import { fromLonLat } from 'ol/proj';
import { Style, Circle, Fill, Stroke } from 'ol/style';
import 'ol/ol.css';
import { usePortalMockState } from '../../context/PortalMockStateContext';
import { useCategories } from '../../context/CategoryContext';
import { createTechnicalDarkTileLayers } from '../../utils/mapTileProvider';
import {
  METHOD_OPTIONS, CASE_TYPES, STATES, PRECISION_OPTIONS, CLEARANCE_OPTIONS, LANGUAGES, governanceGaps, publishChecklist, reviewDue, setApproval, APPROVALS, isApproved, keepApproval, toRecord, emptyProject, withSlug, saveProblems, previewRecords,
} from '../../content/projectModel.js';
import { SECTOR_BY_ROUTE, HOME_LIMIT, splitValue, joinValue } from '../../content/caseStudyModel.js';
import { ImageField } from './content/fields';
import { prepareImage } from './content/imageFile.js';
import CategoryManagerModal from './CategoryManagerModal';
import { ConfirmDialog, Notice, LoadProblem, RecordPreview } from './records/RecordControls';

// Where the map starts, and where "Recenter" returns to.
const START_VIEW = { center: [-88, 33], zoom: 4 };

const hasPosition = (p) => Number.isFinite(Number.parseFloat(p?.lat)) && Number.isFinite(Number.parseFloat(p?.lng));

// Active pins are solid; drafts are hollow with a dashed ring. Archived pins only show while selected.
const pinStyle = (color, { selected, hidden }) => (hidden
  ? new Style({ image: new Circle({ radius: selected ? 11 : 9, fill: new Fill({ color: `${color}55` }), stroke: new Stroke({ color: selected ? '#ffffff' : color, width: 2, lineDash: [4, 3] }) }) })
  : new Style({ image: new Circle({ radius: selected ? 10 : 7, fill: new Fill({ color }), stroke: new Stroke({ color: selected ? '#ffffff' : '#0f172a', width: selected ? 2.5 : 1.5 }) }) }));

// The button that moves a project into each state, and what it then says.
const STATE_ACTIONS = {
  active: { label: 'Make active', Icon: Send, message: 'Active. It is now on the website.' },
  draft: { label: 'Move to draft', Icon: Pencil, message: 'Saved as a draft. It is not on the website.' },
  archived: { label: 'Archive', Icon: Archive, message: 'Archived. It is no longer on the website.' },
};

const IMAGES = {
  cover_image: { label: 'Cover photo', alt: 'cover_alt' },
  heatmap_image: { label: 'Survey heatmap', alt: 'heatmap_alt' },
};

function LocationSearch({ value, onType, onPick }) {
  const [results, setResults] = useState([]);
  const timer = useRef(null);
  useEffect(() => () => clearTimeout(timer.current), []);

  const search = (query) => {
    onType(query);
    clearTimeout(timer.current);
    if (query.trim().length < 3) { setResults([]); return; }
    timer.current = setTimeout(async () => {
      try {
        const res = await fetch(`https://nominatim.openstreetmap.org/search?format=json&q=${encodeURIComponent(query)}&limit=4`);
        const data = await res.json();
        setResults(Array.isArray(data) ? data : []);
      } catch { setResults([]); }
    }, 350);
  };

  return (
    <div style={{ position: 'relative' }}>
      <input id="pr-location" type="text" className="p-input" value={value} placeholder="Search city, region, or address…" onChange={(e) => search(e.target.value)} />
      {results.length > 0 && (
        <div className="rec-suggest">
          {results.map((item) => (
            <button
              key={item.place_id}
              type="button"
              onClick={() => {
                setResults([]);
                onPick({
                  location: item.display_name.split(',').slice(0, 3).map((s) => s.trim()).join(', '),
                  lat: Number(Number(item.lat).toFixed(4)),
                  lng: Number(Number(item.lon).toFixed(4)),
                });
              }}
            >
              {item.display_name}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

/** Any number of links for the case study page, each with the text visitors see. */
function LinksEditor({ links, onChange }) {
  const change = (index, field, value) => onChange(links.map((l, i) => (i === index ? { ...l, [field]: value } : l)));
  return (
    <fieldset className="rec-links">
      <legend className="p-label">Links to published studies or reports (optional)</legend>
      {links.map((link, i) => (
        // rows have no id of their own; they are only added at the end or removed
        // eslint-disable-next-line react/no-array-index-key
        <div className="rec-link" key={i}>
          <input className="p-input" type="text" aria-label={`Link ${i + 1} label`} placeholder="Label visitors see, e.g. Read the Carleton News feature" value={link.label} onChange={(e) => change(i, 'label', e.target.value)} />
          <input className="p-input" type="url" aria-label={`Link ${i + 1} web address`} placeholder="https://…" value={link.url} onChange={(e) => change(i, 'url', e.target.value)} />
          <button type="button" className="p-btn p-btn-secondary p-btn-sm" aria-label={`Remove link ${i + 1}`} onClick={() => onChange(links.filter((_, j) => j !== i))}><Trash2 size={13} /> Remove</button>
        </div>
      ))}
      <button type="button" className="p-btn p-btn-secondary p-btn-sm" onClick={() => onChange([...links, { label: '', url: '' }])}><Plus size={13} /> Add link</button>
    </fieldset>
  );
}

export default function MapManagementView({ startNewPin, onClearStartNewPin, userEmail }) {
  const { projectsApi } = usePortalMockState();
  const { categories, getCategoryColor, getCategoryName } = useCategories();

  const [tab, setTab] = useState('active'); // a state id
  const [form, setForm] = useState(null);
  const [notice, setNotice] = useState(null); // { text, error }
  const [busy, setBusy] = useState(false);
  const [confirm, setConfirm] = useState(null);
  const [categoriesOpen, setCategoriesOpen] = useState(false);
  const [preview, setPreview] = useState(false);

  const stored = form ? projectsApi.items.find((p) => p.id === form.id) || null : null;
  const dirty = Boolean(form) && (!stored || JSON.stringify(toRecord(form)) !== JSON.stringify(toRecord(stored)));
  const stateOf = (p) => toRecord(p).state;
  const inState = (id) => projectsApi.items.filter((p) => stateOf(p) === id);
  const listed = inState(tab);

  useEffect(() => {
    if (!notice) return undefined;
    const timer = setTimeout(() => setNotice(null), notice.error ? 9000 : 4000);
    return () => clearTimeout(timer);
  }, [notice]);

  // every edit goes through here: changing something visitors see unticks Approved
  const change = (updates) => setForm((f) => keepApproval(f, { ...f, ...updates }));
  const set = (field, value) => change({ [field]: value });

  const open = (record) => {
    if (record && form?.id === record.id) return;
    if (!dirty) { setForm(record ? { ...record } : null); return; }
    setConfirm({
      title: 'Discard unsaved changes?',
      body: `"${form.title || 'Untitled'}" has changes that have not been saved.`,
      label: 'Discard changes',
      run: () => setForm(record ? { ...record } : null),
    });
  };

  // Saves a project; nothing is shown as changed until the database has accepted it.
  const persist = async (record, message) => {
    const next = withSlug(record);
    const problem = Object.values(saveProblems(next))[0];
    if (problem) { setNotice({ text: problem, error: true }); return; }
    setBusy(true);
    try {
      const result = await projectsApi.save(next);
      if (!result.ok) { setNotice({ text: result.error, error: true }); return; }
      setForm(result.record);
      setTab(stateOf(result.record));
      setNotice({ text: message });
    } finally { setBusy(false); }
  };

  const save = () => persist(form, stateOf(form) === 'active' ? 'Saved. The website is updated.' : 'Saved. This project is not on the website.');
  const moveTo = (state) => persist({ ...form, state }, STATE_ACTIONS[state].message);

  const remove = () => setConfirm({
    title: 'Delete this project?',
    body: `"${form.title}", its map pin and its case study will be deleted from the database. This cannot be undone. To take it off the website but keep it, choose Archive instead.`,
    label: 'Delete',
    run: async () => {
      const result = await projectsApi.remove(form.id);
      if (!result.ok) { setNotice({ text: result.error, error: true }); return; }
      setForm(null);
      setNotice({ text: 'Deleted.' });
    },
  });

  // ── map ────────────────────────────────────────────────────────────────────
  const mapRef = useRef(null);
  const mapInstanceRef = useRef(null);
  const sourceRef = useRef(null);
  const handlers = useRef({});

  // Latest versions for the map events, which are bound once.
  handlers.current = {
    select: (id) => {
      const record = projectsApi.items.find((p) => p.id === id);
      if (record) { setTab(stateOf(record)); open(record); }
    },
  };

  useEffect(() => {
    if (!mapRef.current || mapInstanceRef.current) return undefined;
    const source = new VectorSource();
    const layer = new VectorLayer({ source, zIndex: 10 });
    const map = new Map({
      target: mapRef.current,
      layers: [...createTechnicalDarkTileLayers(), layer],
      controls: defaultControls({ attributionOptions: { collapsible: false } }),
      view: new View({ center: fromLonLat(START_VIEW.center), zoom: START_VIEW.zoom, minZoom: 3, maxZoom: 14 }),
    });
    map.on('click', (evt) => {
      const feature = map.forEachFeatureAtPixel(evt.pixel, (f) => f);
      if (feature) handlers.current.select(feature.get('projectId'));
    });
    map.on('pointermove', (e) => { map.getTargetElement().style.cursor = map.hasFeatureAtPixel(e.pixel) ? 'pointer' : ''; });
    mapInstanceRef.current = map;
    sourceRef.current = source;
    return () => { map.setTarget(null); mapInstanceRef.current = null; };
  }, []);

  const recenter = () => {
    const view = mapInstanceRef.current?.getView();
    view?.cancelAnimations();
    view?.animate({ center: fromLonLat(START_VIEW.center), zoom: START_VIEW.zoom, duration: 600 });
  };

  // Every project with a position has a pin; the selected one shows its unsaved position.
  useEffect(() => {
    const source = sourceRef.current;
    if (!source) return;
    source.clear();
    const shown = [...projectsApi.items];
    if (form && !shown.some((p) => p.id === form.id)) shown.push(form);
    shown.forEach((p) => {
      const record = form?.id === p.id ? form : p;
      if (!hasPosition(record)) return;
      if (stateOf(record) === 'archived' && form?.id !== record.id) return;
      const feature = new Feature({ geometry: new Point(fromLonLat([Number(record.lng), Number(record.lat)])), projectId: record.id });
      feature.setStyle(pinStyle(getCategoryColor(record.category_id), { selected: form?.id === record.id, hidden: stateOf(record) !== 'active' }));
      source.addFeature(feature);
    });
  }, [projectsApi.items, form, categories]); // eslint-disable-line react-hooks/exhaustive-deps

  // Centre on the selected pin.
  useEffect(() => {
    if (form && hasPosition(form)) mapInstanceRef.current?.getView().animate({ center: fromLonLat([Number(form.lng), Number(form.lat)]), duration: 400 });
  }, [form?.id, form?.lat, form?.lng]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!startNewPin) return;
    open(emptyProject());
    onClearStartNewPin?.();
  }, [startNewPin]); // eslint-disable-line react-hooks/exhaustive-deps

  // Switching the case study on or off must not move the page. Fields appear below the buttons; when they are
  // removed, the card keeps its height so the browser has no reason to scroll.
  const editorRef = useRef(null);
  const [heldHeight, setHeldHeight] = useState(0);
  useEffect(() => { setHeldHeight(0); }, [form?.id]);
  const chooseCaseType = (type) => {
    setHeldHeight(type === 'none' ? editorRef.current?.offsetHeight || 0 : 0);
    set('case_study_type', type);
  };

  // ── form pieces ────────────────────────────────────────────────────────────
  const input = (field, label, props = {}) => (
    <div>
      <label className="p-label" htmlFor={`pr-${field}`}>{label}</label>
      <input id={`pr-${field}`} className="p-input" type="text" value={form[field] ?? ''} onChange={(e) => set(field, e.target.value)} {...props} />
    </div>
  );
  const area = (field, label, rows = 4) => (
    <div>
      <label className="p-label" htmlFor={`pr-${field}`}>{label}</label>
      <textarea id={`pr-${field}`} className="p-textarea" rows={rows} value={form[field] || ''} onChange={(e) => set(field, e.target.value)} />
    </div>
  );
  const image = (field) => {
    const { label, alt } = IMAGES[field];
    const control = { key: field, section: 'case', label, def: '', alt: '', hint: 'Recommended 1600 × 900', gallery: 'cases' };
    const item = { draft: form[field] || '', published: form[field] || '', alt: form[alt] || '', publishedAlt: form[alt] || '' };
    return (
      <ImageField
        field={control}
        item={item}
        onImageUpload={async (file) => {
          try { set(field, await prepareImage(file, 'cases')); } catch (err) { setNotice({ text: err.message, error: true }); }
        }}
        onAltChange={(_s, _k, value) => set(alt, value)}
        onReset={() => set(field, '')}
      />
    );
  };

  const views = () => {
    const next = withSlug(form);
    const sectorRoute = Object.entries(SECTOR_BY_ROUTE).find(([, c]) => c === form.category_id)?.[0];
    return [
      { id: 'map', label: 'Public map', target: { route: 'home', anchor: 'project-map' } },
      ...((next.case_study_type || 'none') !== 'none' ? [
        { id: 'article', label: 'Case study', target: { route: 'case-studies', anchor: 'top', slug: next.slug } },
        { id: 'home', label: 'Home page', target: { route: 'home', anchor: 'cases' } },
        ...(sectorRoute ? [{ id: 'sector', label: 'Industry page', target: { route: sectorRoute, anchor: 'related-cases' } }] : []),
      ] : []),
    ];
  };

  const state = form ? stateOf(form) : 'draft';
  const [findings, value] = splitValue(form?.results);
  const todo = form ? publishChecklist(form) : [];
  // the optional details start open only for a project that already has some
  const extrasOpen = useMemo(() => ['organization', 'survey_date', 'flight_altitude', 'sensor_array', 'attribution'].some((f) => form?.[f]), [form?.id]); // eslint-disable-line react-hooks/exhaustive-deps
  const goTo = (field) => {
    const el = document.getElementById(`pr-${field === 'category_id' ? 'category' : field}`);
    el?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    el?.focus({ preventScroll: true });
  };
  const reviewToday = () => {
    const today = new Date();
    const nextYear = new Date(today.getFullYear() + 1, today.getMonth(), today.getDate());
    change({ reviewed_on: today.toLocaleDateString('en-CA'), next_review_on: nextYear.toLocaleDateString('en-CA') });
  };
  // the other projects already on the home page: it only has room for two
  const onHome = form ? inState('active').filter((p) => p.id !== form.id && p.featured && p.case_study_type !== 'none') : [];
  const homeFull = onHome.length >= HOME_LIMIT;
  const caseType = !form?.case_study_type || form.case_study_type === 'none' ? 'none' : 'article';

  return (
    <div className="rec-page">
      <div className="portal-page-header" style={{ marginBottom: 0 }}>
        <div>
          <h1>Map &amp; Case Studies</h1>
        </div>
        <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 8 }}>
          <span className="p-badge p-badge-green"><span className="p-badge-dot" /> {inState('active').length} active</span>
          <button type="button" className="p-btn p-btn-secondary p-btn-sm" onClick={() => setCategoriesOpen(true)}><Settings size={13} /> Manage Categories</button>
          <button type="button" className="p-btn p-btn-primary p-btn-sm" onClick={() => open(emptyProject())}><Plus size={13} /> New Project</button>
        </div>
      </div>

      <LoadProblem api={projectsApi} />
      {/* floats in the corner, so it is seen even when the form is scrolled far down */}
      <div className="rec-toast"><Notice notice={notice} /></div>

      {/* top row: the project list (scrolls) beside the map; the form below spans the full width */}
      <div className="rec-layout rec-layout--projects">
        <div className="p-card rec-side">
          <div className="rec-tabs" role="tablist" aria-label="State">
            {STATES.map((s) => (
              <button key={s.id} type="button" role="tab" aria-selected={tab === s.id} className={tab === s.id ? 'is-active' : ''} onClick={() => setTab(s.id)}>{s.label} <small>{inState(s.id).length}</small></button>
            ))}
          </div>
          <div className="rec-scroll">
            {listed.length === 0 && <div className="rec-empty">{projectsApi.loaded ? 'Nothing here.' : 'Loading…'}</div>}
            {listed.map((p) => (
              <button key={p.id} type="button" className={`rec-item ${form?.id === p.id ? 'is-active' : ''}`} onClick={() => open(p)}>
                <strong><span className="rec-dot" style={{ background: getCategoryColor(p.category_id) }} /> {p.title}</strong>
                <span><MapPin size={11} /> {p.location || 'No location'} · {getCategoryName(p.category_id)}</span>
                <span>{CASE_TYPES.find((t) => t.id === (p.case_study_type === 'none' || !p.case_study_type ? 'none' : 'article')).label}{hasPosition(p) ? '' : ' · no pin'}{isApproved(p) ? '' : ' · not approved'}{stateOf(p) === 'active' && governanceGaps(p) ? ' · record incomplete' : ''}{reviewDue(p) ? ' · review due' : ''}</span>
              </button>
            ))}
          </div>
        </div>

        <div className="rec-map">
          <div ref={mapRef} style={{ width: '100%', height: '100%' }} />
          <button type="button" className="map-recenter" onClick={recenter}>
            <LocateFixed size={14} aria-hidden="true" /> Recenter
          </button>
        </div>

        <div className="p-card rec-editor" ref={editorRef} style={{ minHeight: heldHeight || undefined }}>
          {!form && <div className="rec-empty">No project selected</div>}
          {form && (
            <div className="rec-form">
              <div className="rec-editor-head">
                <h2>{form.title || 'New project'}</h2>
                <span className={`p-badge ${STATES.find((s) => s.id === state).badge} rec-badge`}><span className="p-badge-dot" /> {STATES.find((s) => s.id === state).label}</span>
              </div>

              <fieldset className="rec-record">
                <legend className="p-label">Project and map pin</legend>
                <div className="rec-row">
                  {input('title', 'Title')}
                  <div>
                    <label className="p-label" htmlFor="pr-category">Category / Sector</label>
                    <select id="pr-category" className="p-select" value={form.category_id || ''} onChange={(e) => set('category_id', e.target.value)}>
                      <option value="">No category</option>
                      {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                    </select>
                  </div>
                  <div>
                    <label className="p-label" htmlFor="pr-method">Method</label>
                    <select id="pr-method" className="p-select" value={form.method || ''} onChange={(e) => set('method', e.target.value)}>
                      {[...new Set([form.method || METHOD_OPTIONS[0], ...METHOD_OPTIONS])].map((m) => <option key={m} value={m}>{m}</option>)}
                    </select>
                  </div>
                </div>
                <div className="rec-row">
                  <div>
                    <label className="p-label" htmlFor="pr-location">Location</label>
                    <LocationSearch value={form.location || ''} onType={(location) => set('location', location)} onPick={change} />
                  </div>
                  {input('lat', 'Latitude', { type: 'number', step: '0.0001' })}
                  {input('lng', 'Longitude', { type: 'number', step: '0.0001' })}
                </div>
                <div className="rec-row">
                  <div>
                    <label className="p-label" htmlFor="pr-location_precision">Location precision</label>
                    <select id="pr-location_precision" className="p-select" value={form.location_precision || 'regional'} onChange={(e) => set('location_precision', e.target.value)}>
                      {PRECISION_OPTIONS.map((p) => <option key={p.id} value={p.id}>{p.label}</option>)}
                    </select>
                  </div>
                  {input('method_tags', 'Method tags (separate with commas)')}
                </div>
                {area('public_summary', 'Summary: one or two sentences for the map and the case study', 2)}
              </fieldset>

              <div>
                <span className="p-label">Case study</span>
                <div className="cms-segment">
                  {CASE_TYPES.map((t) => (
                    <button key={t.id} type="button" className={caseType === t.id ? 'is-active' : ''} onClick={() => chooseCaseType(t.id)}>{t.label}</button>
                  ))}
                </div>
              </div>

              {caseType !== 'none' && (
                <>
                  <fieldset className="rec-record">
                    <legend className="p-label">The story, in the order visitors read it</legend>
                    {area('challenge', 'Question: what needed to be found out?', 2)}
                    {area('methodology', 'Approach: what was done?', 4)}
                    <div>
                      <label className="p-label" htmlFor="pr-results">Findings: what did the data show?</label>
                      <textarea id="pr-results" className="p-textarea" rows={4} value={findings} onChange={(e) => set('results', joinValue(e.target.value, value))} />
                    </div>
                    <div>
                      <label className="p-label" htmlFor="pr-value">Value: how did it help? (optional)</label>
                      <textarea id="pr-value" className="p-textarea" rows={2} value={value} onChange={(e) => set('results', joinValue(findings, e.target.value))} />
                    </div>
                    {area('limits', 'Limits: what do the results not show?', 2)}
                  </fieldset>

                  <fieldset className="rec-record">
                    <legend className="p-label">Photos and links</legend>
                    <div className="cms-media">{image('cover_image')}{image('heatmap_image')}</div>
                    {(form.cover_image || form.heatmap_image) && input('image_credit', 'Image credit')}
                    <LinksEditor links={form.links || []} onChange={(links) => set('links', links)} />
                  </fieldset>

                  <details className="rec-more" key={form.id} open={extrasOpen || undefined}>
                    <summary>More details (optional)</summary>
                    <div className="rec-row">
                      {input('organization', 'Organization named on the page (only with permission)')}
                      {input('survey_date', 'Survey date', { type: 'date' })}
                    </div>
                    <div className="rec-row">
                      {input('flight_altitude', 'Flight altitude')}
                      {input('sensor_array', 'Sensor array')}
                      {input('attribution', 'Attribution (shown on the page)')}
                    </div>
                  </details>

                  <label className="rec-check">
                    <input type="checkbox" id="pr-featured" checked={Boolean(form.featured)} disabled={!form.featured && homeFull} onChange={(e) => set('featured', e.target.checked)} /> Show on the home page
                  </label>
                  {homeFull && <p className="cms-help">Home page is full ({HOME_LIMIT}): {onHome.map((p) => p.title).join('; ')}</p>}
                  {form.slug && <p className="cms-help">Web address: /case-studies/{form.slug}</p>}
                </>
              )}

              <fieldset className="rec-record">
                <legend className="p-label">Record details</legend>
                <div className="rec-row">
                  <div>
                    <label className="p-label" htmlFor="pr-id">Project ID</label>
                    <input id="pr-id" className="p-input" type="text" readOnly value={form.id} onFocus={(e) => e.target.select()} />
                  </div>
                  {input('source_reference', 'Source reference', { placeholder: 'e.g. case study document, pages 1–3' })}
                </div>
                <div className="rec-row">
                  <div>
                    {input('claim_owner', 'Claim owner')}
                    {!form.claim_owner && userEmail && <button type="button" className="rec-shortcut" onClick={() => set('claim_owner', userEmail)}>Use my email</button>}
                  </div>
                  <div>
                    <label className="p-label" htmlFor="pr-clearance">Clearance</label>
                    <select id="pr-clearance" className="p-select" value={form.clearance || ''} onChange={(e) => set('clearance', e.target.value)}>
                      <option value="">Choose…</option>
                      {CLEARANCE_OPTIONS.map((o) => <option key={o.id} value={o.id}>{o.label}</option>)}
                    </select>
                  </div>
                  <div>
                    <label className="p-label" htmlFor="pr-content_language">Language</label>
                    <select id="pr-content_language" className="p-select" value={form.content_language || LANGUAGES[0]} onChange={(e) => set('content_language', e.target.value)}>
                      {LANGUAGES.map((l) => <option key={l} value={l}>{l}</option>)}
                    </select>
                  </div>
                </div>
                <div className="rec-row">
                  {input('reviewed_on', 'Last technical review', { type: 'date' })}
                  {input('next_review_on', 'Next review date', { type: 'date' })}
                </div>
                <button type="button" className="rec-shortcut" onClick={reviewToday}>Reviewed today, next review in a year</button>
                {reviewDue(form) && <p className="cms-help">This project is due for review.</p>}
                {APPROVALS.map(({ prefix, label, needed }) => (
                  <div className="rec-approval" key={prefix}>
                    <label className="rec-check">
                      <input type="checkbox" id={`pr-${prefix}`} checked={Boolean(form[`${prefix}_on`])} disabled={!needed(form) && !form[`${prefix}_on`]} onChange={(e) => setForm((f) => setApproval(f, e.target.checked, userEmail || '', undefined, prefix))} /> {label}
                      {!needed(form) && <span className="cms-help">nothing to approve yet</span>}
                    </label>
                    {form[`${prefix}_on`] && (
                      <div className="rec-row">
                        {input(`${prefix}_by`, 'Approved by')}
                        {input(`${prefix}_on`, 'Approval date', { type: 'date' })}
                      </div>
                    )}
                  </div>
                ))}
              </fieldset>

              <div className="rec-foot">
              {todo.length > 0 ? (
                <div className="rec-todo">
                  <span>Still needed to {state === 'active' ? 'save as' : 'make'} Active:</span>
                  {todo.map((item) => <button key={item.field} type="button" onClick={() => goTo(item.field)}>{item.label}</button>)}
                </div>
              ) : state !== 'active' && <div className="rec-todo is-ready">Ready to make Active</div>}
              <div className="rec-actions">
                <button type="button" className="p-btn p-btn-primary p-btn-sm" disabled={busy || !dirty} onClick={save}><Save size={13} /> Save</button>
                <button type="button" className="p-btn p-btn-secondary p-btn-sm" disabled={busy} onClick={() => setPreview(true)}><Eye size={13} /> Preview</button>
                {STATES.filter((s) => s.id !== state).map((s) => {
                  const { label, Icon } = STATE_ACTIONS[s.id];
                  return <button key={s.id} type="button" className="p-btn p-btn-secondary p-btn-sm" disabled={busy} onClick={() => moveTo(s.id)}><Icon size={13} /> {label}</button>;
                })}
                {stored && <button type="button" className="p-btn p-btn-danger p-btn-sm" disabled={busy} onClick={remove}><Trash2 size={13} /> Delete</button>}
              </div>
              </div>
            </div>
          )}
        </div>
      </div>

      {categoriesOpen && <CategoryManagerModal isOpen={categoriesOpen} onClose={() => setCategoriesOpen(false)} projects={projectsApi.items} />}
      <ConfirmDialog confirm={confirm} onClose={() => setConfirm(null)} />
      {preview && form && (
        <RecordPreview
          title={form.title}
          views={views()}
          records={{ ...previewRecords(projectsApi.items, withSlug(form)), focusProjectId: form.id }}
          onClose={() => setPreview(false)}
        />
      )}
    </div>
  );
}
