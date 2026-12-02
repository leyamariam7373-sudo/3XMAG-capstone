/**
 * Map & Case Studies: the one list of projects. Each project holds its map pin, its details and, optionally, its
 * case study. Only Active projects are on the website (Draft and Archived are not). Saving an active one updates it.
 */
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Plus, MapPin, Settings, Save, Eye, Send, Pencil, Archive, Trash2, X, Undo2, ArrowRight } from 'lucide-react';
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
import { FIELDS } from '../../content/siteContentSchema.js';
import { readValue } from '../../content/contentModel.js';
import { ImageField } from './content/fields';
import PreviewPane, { DEVICES } from './content/PreviewPane';
import { prepareImage } from './content/imageFile.js';
import CategoryManagerModal from './CategoryManagerModal';
import { ConfirmDialog, Notice, LoadProblem, RecordPreview, NewProjectPicker } from './records/RecordControls';
import { listInquiriesForProjects } from '../../lib/repositories/inquiryRepository.js';
import { projectFromInquiry } from '../../content/projectFromInquiry.js';

// Where the map starts, and where "Recenter" returns to.
const START_VIEW = { center: [-88, 33], zoom: 4 };

const hasPosition = (p) => Number.isFinite(Number.parseFloat(p?.lat)) && Number.isFinite(Number.parseFloat(p?.lng));

// Active pins are solid; drafts are hollow with a dashed ring. Archived pins only show while selected.
const pinStyle = (color, { selected, hidden }) => (hidden
  ? new Style({ image: new Circle({ radius: selected ? 11 : 9, fill: new Fill({ color: `${color}55` }), stroke: new Stroke({ color: selected ? '#ffffff' : color, width: 2, lineDash: [4, 3] }) }) })
  : new Style({ image: new Circle({ radius: selected ? 10 : 7, fill: new Fill({ color }), stroke: new Stroke({ color: selected ? '#ffffff' : '#0f172a', width: selected ? 2.5 : 1.5 }) }) }));

// The button that moves a project into each state, and what it then says.
const STATE_ACTIONS = {
  active: { label: 'Publish', Icon: Send, message: 'Published. It is now on the website.' },
  draft: { label: 'Move to draft', Icon: Pencil, message: 'Saved as a draft. It is not on the website.' },
  archived: { label: 'Archive', Icon: Archive, message: 'Archived. It is no longer on the website.' },
};

const IMAGES = {
  cover_image: { label: 'Cover photo', alt: 'cover_alt' },
  heatmap_image: { label: 'Survey heatmap', alt: 'heatmap_alt' },
};

/** The first match of a place search, shaped like a picked Location suggestion; null when nothing is found. */
async function lookupPlace(query) {
  try {
    const res = await fetch(`https://nominatim.openstreetmap.org/search?format=json&q=${encodeURIComponent(query)}&limit=1`);
    const [hit] = await res.json();
    if (!hit) return null;
    return {
      location: hit.display_name.split(',').slice(0, 3).map((part) => part.trim()).join(', '),
      lat: Number(Number(hit.lat).toFixed(4)),
      lng: Number(Number(hit.lon).toFixed(4)),
    };
  } catch { return null; }
}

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

/** A text box that is one line tall until its words need more room, then grows. (It can still be dragged taller.) */
function AutoArea({ value, className = 'p-textarea', ...rest }) {
  const ref = useRef(null);
  const fit = () => { const el = ref.current; if (el) { el.style.height = 'auto'; el.style.height = `${el.scrollHeight + 2}px`; } };
  useEffect(fit, [value]);
  useEffect(() => { window.addEventListener('resize', fit); return () => window.removeEventListener('resize', fit); }, []);
  return <textarea ref={ref} className={`${className} is-compact`} rows={1} value={value} {...rest} />;
}

export default function MapManagementView({ startNewPin, onClearStartNewPin, userEmail, openProject = null, onOpenedProject = () => {} }) {
  const { projectsApi, siteContent, updateContentDraft } = usePortalMockState();
  const { categories, getCategoryColor, getCategoryName } = useCategories();

  const [tab, setTab] = useState('active'); // a state id
  const [form, setForm] = useState(null);
  const [notice, setNotice] = useState(null); // { text, error }
  const [busy, setBusy] = useState(false);
  const [confirm, setConfirm] = useState(null);
  const [categoriesOpen, setCategoriesOpen] = useState(false);
  const [preview, setPreview] = useState(false);
  const [device, setDevice] = useState('desktop'); // screen size of the case study preview
  const [pinCard, setPinCard] = useState(false); // the pin's card, as the website shows it
  const [picker, setPicker] = useState(false); // the New project window
  const [attempted, setAttempted] = useState(false); // a save was refused because details are missing: show what is required
  const [part, setPart] = useState('project'); // 'project' (map pin and record) or 'case' (the case study)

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
    setAttempted(false);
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
    // an Active project is on the website, so its record must be complete: mark what is missing and go to the first of it
    const gaps = toRecord(next).show_on_map ? publishChecklist(next) : [];
    if (gaps.length) {
      setAttempted(true);
      setNotice({ text: 'Some required details are missing. They are marked Required.', error: true });
      goTo(gaps[0].field);
      return;
    }
    const problem = Object.values(saveProblems(next))[0];
    if (problem) { setNotice({ text: problem, error: true }); return; }
    setBusy(true);
    try {
      const result = await projectsApi.save(next);
      if (!result.ok) { setNotice({ text: result.error, error: true }); return; }
      setForm(result.record);
      setAttempted(false);
      setTab(stateOf(result.record));
      setNotice({ text: message });
    } finally { setBusy(false); }
  };

  const save = () => persist(form, stateOf(form) === 'active' ? 'Saved. The website is updated.' : 'Saved. This project is not on the website.');
  const moveTo = (state) => persist({ ...form, state }, STATE_ACTIONS[state].message);

  // A project that was never saved can simply be dropped; one that was saved can be put back as it was.
  const discardNew = () => setConfirm({
    title: 'Discard this new project?',
    body: 'It has not been saved, so nothing is deleted. Everything typed into it is lost.',
    label: 'Discard',
    run: () => { setForm(null); setAttempted(false); setNotice({ text: 'Discarded. Nothing was saved.' }); },
  });
  const discardChanges = () => setConfirm({
    title: 'Discard your changes?',
    body: `"${form.title || 'Untitled'}" goes back to how it was when last saved.`,
    label: 'Discard changes',
    run: () => { setForm({ ...stored }); setAttempted(false); },
  });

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
      if (record) { setTab(stateOf(record)); open(record); setPinCard(true); }
    },
    recenter: () => recenter(),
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
    const zoomBox = mapRef.current.querySelector('.ol-zoom');
    if (zoomBox) {
      const home = document.createElement('button');
      home.type = 'button';
      home.className = 'rec-recenter';
      home.title = 'Recenter the map';
      home.setAttribute('aria-label', 'Recenter the map');
      home.innerHTML = '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="3"/><circle cx="12" cy="12" r="7"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3"/></svg>';
      home.addEventListener('click', () => handlers.current.recenter());
      zoomBox.appendChild(home);
    }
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

  // The dashboard's "Open" on a draft: select that project once it is loaded.
  useEffect(() => {
    if (!openProject) return;
    const record = projectsApi.items.find((p) => p.id === openProject);
    if (!record) return;
    setTab(stateOf(record));
    open(record);
    onOpenedProject();
  }, [openProject, projectsApi.items]); // eslint-disable-line react-hooks/exhaustive-deps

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
  const missing = attempted && form ? Object.fromEntries(publishChecklist(form).map((item) => [item.field, item.label])) : {};
  const reqNote = (field) => (missing[field] ? <span className="rec-required">{/must be|after the last/i.test(missing[field]) ? missing[field] : 'Required'}</span> : null);
  const input = (field, label, props = {}) => (
    <div className={missing[field] ? 'is-required' : undefined}>
      <label className="p-label" htmlFor={`pr-${field}`}>{label}{reqNote(field)}</label>
      <input id={`pr-${field}`} className="p-input" type="text" value={form[field] ?? ''} onChange={(e) => set(field, e.target.value)} {...props} />
    </div>
  );
  const area = (field, label, rows = 4) => (
    <div className={missing[field] ? 'is-required' : undefined}>
      <label className="p-label" htmlFor={`pr-${field}`}>{label}{reqNote(field)}</label>
      <AutoArea id={`pr-${field}`} value={form[field] || ''} onChange={(e) => set(field, e.target.value)} />
    </div>
  );
  // A section title of the case study page. It is the same on every case study, so it is saved with the website content.
  const titleInput = (key) => (
    <input
      type="text"
      className="rec-section-title"
      aria-label="Section title (shown on every case study)"
      title="Section title: shown on every case study"
      value={readValue(siteContent, key, 'draft')}
      onChange={(e) => updateContentDraft(FIELDS[key].section, key, e.target.value)}
    />
  );
  const titledArea = (field, key, rows = 4) => (
    <div>
      {titleInput(key)}
      <AutoArea id={`pr-${field}`} value={form[field] || ''} onChange={(e) => set(field, e.target.value)} />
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
  const CASE_FIELDS = ['case_study_type', 'slug', 'challenge', 'methodology', 'results', 'limits', 'cover_image', 'cover_alt', 'heatmap_image', 'heatmap_alt', 'image_credit', 'links', 'featured', 'organization', 'survey_date', 'flight_altitude', 'sensor_array', 'attribution'];
  const goTo = (field) => {
    const wanted = CASE_FIELDS.includes(field) ? 'case' : 'project';
    const reveal = () => {
      const el = document.getElementById(`pr-${field === 'category_id' ? 'category' : field}`);
      el?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      el?.focus({ preventScroll: true });
    };
    if (wanted !== part) { setPart(wanted); setTimeout(reveal, 60); } else reveal();
  };
  // the other projects already on the home page: it only has room for two
  const onHome = form ? inState('active').filter((p) => p.id !== form.id && p.featured && p.case_study_type !== 'none') : [];
  const homeFull = onHome.length >= HOME_LIMIT;
  const caseType = !form?.case_study_type || form.case_study_type === 'none' ? 'none' : 'article';
  const siteText = (key) => readValue(siteContent, key, 'draft');
  const PIN_NAMES = { cat_mining: 'map.label_mining', cat_defense: 'map.label_defense', cat_environmental: 'map.label_env' };
  const pinCategory = (id) => (PIN_NAMES[id] ? siteText(PIN_NAMES[id]) : getCategoryName(id));

  return (
    <div className="rec-page">
      <div className="portal-page-header" style={{ marginBottom: 0 }}>
        <div>
          <h1>Map &amp; Case Studies</h1>
        </div>
        <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 8 }}>
          <span className="p-badge p-badge-green"><span className="p-badge-dot" /> {inState('active').length} active</span>
          <button type="button" className="p-btn p-btn-secondary p-btn-sm" onClick={() => setCategoriesOpen(true)}><Settings size={13} /> Manage Categories</button>
          <button type="button" className="p-btn p-btn-primary p-btn-sm" onClick={() => setPicker(true)}><Plus size={13} /> New Project</button>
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
              <button key={p.id} type="button" className={`rec-item ${form?.id === p.id ? 'is-active' : ''}`} onClick={() => { open(p); setPinCard(true); }}>
                <strong><span className="rec-dot" style={{ background: getCategoryColor(p.category_id) }} /> {p.title}</strong>
                <span><MapPin size={11} /> {p.location || 'No location'} · {getCategoryName(p.category_id)}</span>
                <span>{CASE_TYPES.find((t) => t.id === (p.case_study_type === 'none' || !p.case_study_type ? 'none' : 'article')).label}{hasPosition(p) ? '' : ' · no pin'}{isApproved(p) ? '' : ' · not approved'}{stateOf(p) === 'active' && governanceGaps(p) ? ' · record incomplete' : ''}{reviewDue(p) ? ' · review due' : ''}</span>
              </button>
            ))}
          </div>
        </div>

        <div className="rec-map">
          <div ref={mapRef} style={{ width: '100%', height: '100%' }} />
          {/* the card the website shows when this pin is clicked, with what is typed in the form (nothing needs saving) */}
          {pinCard && form && (
            <div className="map-panel-overlay rec-pin-card" aria-label="Preview of the pin card on the website">
              <button type="button" className="map-panel-close" onClick={() => setPinCard(false)} aria-label="Close the preview"><X size={16} /></button>
              <div className="rec-pin-tag">Preview: as shown on the website</div>
              <div className="map-panel-badge">{pinCategory(form.category_id)}</div>
              <div className="map-panel-title">{form.title || 'Untitled project'}</div>
              <div className="rec-pin-place"><MapPin size={12} style={{ flexShrink: 0 }} /> {form.location || 'No location'}</div>
              <div className="rec-pin-method">{form.method}</div>
              {form.method_tags && <div className="map-panel-note">{form.method_tags}</div>}
              <div className="map-panel-note">{siteText('map.position_label')}: {siteText(`map.precision_${form.location_precision || 'regional'}`)}</div>
              <div className="map-panel-desc">{form.public_summary || 'No summary yet.'}</div>
              {caseType !== 'none' && <span className="map-panel-link">{siteText('map.read_study')} <ArrowRight size={13} /></span>}
              {!hasPosition(form) && <div className="map-panel-note">This project has no map position yet, so no pin is shown.</div>}
              {stateOf(form) !== 'active' && <div className="map-panel-note">Not published: visitors will not see this pin yet.</div>}
            </div>
          )}
        </div>

        <div className="p-card rec-editor" ref={editorRef} style={{ minHeight: heldHeight || undefined }}>
          {!form && <div className="rec-empty">No project selected</div>}
          {form && (
            <div className="rec-form">
              <div className="rec-editor-head">
                <h2>{form.title || 'New project'}</h2>
                <span className={`p-badge ${STATES.find((s) => s.id === state).badge} rec-badge`}><span className="p-badge-dot" /> {STATES.find((s) => s.id === state).label}</span>
              </div>

              <div className="cms-segment rec-parts" role="tablist" aria-label="Part of this record">
                <button type="button" role="tab" aria-selected={part === 'project'} className={part === 'project' ? 'is-active' : ''} onClick={() => setPart('project')}>Project &amp; map pin</button>
                <button type="button" role="tab" aria-selected={part === 'case'} className={part === 'case' ? 'is-active' : ''} onClick={() => setPart('case')}>Case study</button>
              </div>

              {part === 'project' && (
              <fieldset className="rec-record">
                <legend className="p-label">Project and map pin</legend>
                <div className="rec-row">
                  {input('title', 'Title')}
                  <div className={missing.category_id ? 'is-required' : undefined}>
                    <label className="p-label" htmlFor="pr-category">Category / Sector{reqNote('category_id')}</label>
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
              )}

              {part === 'case' && (<div className="rec-case-split"><div className="rec-case-form">
              {caseType === 'none' && (
                <div className="rec-empty" style={{ textAlign: 'left' }}>
                  <p style={{ margin: '0 0 10px' }}>This project has no case study. It only appears as a pin on the map.</p>
                  <button type="button" className="p-btn p-btn-primary p-btn-sm" onClick={() => chooseCaseType('article')}><Plus size={13} /> Add a case study</button>
                </div>
              )}

              {caseType !== 'none' && (
                <>
                  <fieldset className="rec-record">
                    <legend className="p-label">Story</legend>
                    {titledArea('challenge', 'industries.common.challenge_heading', 2)}
                    {titledArea('methodology', 'industries.common.solution_heading', 4)}
                    <div>
                      {titleInput('industries.common.results_heading')}
                      <AutoArea id="pr-results" value={findings} onChange={(e) => set('results', joinValue(e.target.value, value))} />
                    </div>
                    <div>
                      {titleInput('industries.common.value_heading')}
                      <AutoArea id="pr-value" value={value} onChange={(e) => set('results', joinValue(findings, e.target.value))} />
                    </div>
                    {titledArea('limits', 'cases.article.limits', 2)}
                    <p className="cms-help"><strong>Bold boxes</strong> are section titles: the same on every case study, published with Publish Live in Website Content. Regular boxes are this case study's own text.</p>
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
                  <button type="button" className="rec-shortcut" style={{ alignSelf: 'flex-start' }} onClick={() => chooseCaseType('none')}>Remove the case study (keep the map pin)</button>
                </>
              )}
              </div>
              {/* the case study page, as it will look: it follows every keystroke and shows what is not saved yet */}
              {caseType !== 'none' && (
                <aside className="rec-case-preview" aria-label="Case study preview">
                  <div className="cms-preview-bar">
                    <span>Preview</span>
                    <div className="cms-segment" aria-label="Preview width">
                      {Object.entries(DEVICES).map(([id, d]) => (
                        <button key={id} type="button" className={device === id ? 'is-active' : ''} onClick={() => setDevice(id)} title={`${d.label}: ${d.width} × ${d.height} screen`}>{d.label}</button>
                      ))}
                    </div>
                  </div>
                  <PreviewPane
                    content={siteContent}
                    records={{ ...previewRecords(projectsApi.items, withSlug(form)), focusProjectId: form.id }}
                    target={{ route: 'case-studies', anchor: 'top', slug: withSlug(form).slug }}
                    device={device}
                  />
                </aside>
              )}
              </div>)}

              {part === 'project' && (
              <fieldset className="rec-record rec-details">
                <legend className="p-label">Record details</legend>

                <div className="rec-group">
                  <h3 className="rec-group-title">Source and ownership</h3>
                  <div className="rec-grid">
                    <div className="rec-span-6">{input('source_reference', 'Source reference', { placeholder: 'e.g. case study document, pages 1–3' })}</div>
                    <div className="rec-span-3">
                      {input('claim_owner', 'Claim owner')}
                      {!form.claim_owner && userEmail && <button type="button" className="rec-shortcut" onClick={() => set('claim_owner', userEmail)}>Use my email</button>}
                    </div>
                    <div className={`rec-span-3${missing.clearance ? ' is-required' : ''}`}>
                      <label className="p-label" htmlFor="pr-clearance">Clearance{reqNote('clearance')}</label>
                      <select id="pr-clearance" className="p-select" value={form.clearance || ''} onChange={(e) => set('clearance', e.target.value)}>
                        <option value="">Choose…</option>
                        {CLEARANCE_OPTIONS.map((o) => <option key={o.id} value={o.id}>{o.label}</option>)}
                      </select>
                    </div>
                  </div>
                </div>

                <div className="rec-group">
                  <h3 className="rec-group-title">Review</h3>
                  <div className="rec-grid">
                    <div className="rec-span-3">{input('reviewed_on', 'Last technical review', { type: 'date' })}</div>
                    <div className="rec-span-3">{input('next_review_on', 'Next review date', { type: 'date' })}</div>
                    <div className="rec-span-3">
                      <label className="p-label" htmlFor="pr-content_language">Language</label>
                      <select id="pr-content_language" className="p-select" value={form.content_language || LANGUAGES[0]} onChange={(e) => set('content_language', e.target.value)}>
                        {LANGUAGES.map((l) => <option key={l} value={l}>{l}</option>)}
                      </select>
                    </div>
                  </div>
                  {reviewDue(form) && <p className="cms-help">This project is due for review.</p>}
                </div>

                <div className="rec-group">
                  <h3 className="rec-group-title">Approvals</h3>
                  <div className="rec-approvals">
                    {APPROVALS.map(({ prefix, label, needed }) => (
                      <div
                        className={`rec-approval-card${form[`${prefix}_on`] ? ' is-done' : ''}${missing[prefix] ? ' is-required' : ''}${needed(form) || form[`${prefix}_on`] ? ' is-clickable' : ''}`}
                        key={prefix}
                        // the whole card ticks and unticks it; the label, the box and the fields inside keep their own behaviour
                        onClick={(e) => {
                          if (e.target.closest('input, select, textarea, button, label, .rec-grid')) return;
                          if (!needed(form) && !form[`${prefix}_on`]) return;
                          setForm((fm) => setApproval(fm, !fm[`${prefix}_on`], userEmail || '', undefined, prefix));
                        }}
                      >
                        <label className="rec-check">
                          <input type="checkbox" id={`pr-${prefix}`} checked={Boolean(form[`${prefix}_on`])} disabled={!needed(form) && !form[`${prefix}_on`]} onChange={(e) => setForm((f) => setApproval(f, e.target.checked, userEmail || '', undefined, prefix))} /> {label}{reqNote(prefix)}
                        </label>
                        {!needed(form) && !form[`${prefix}_on`] && <span className="cms-help">Nothing to approve yet</span>}
                        {form[`${prefix}_on`] && (
                          <div className="rec-grid rec-grid--tight">
                            <div className="rec-span-6">{input(`${prefix}_by`, 'Approved by')}</div>
                            <div className="rec-span-6">{input(`${prefix}_on`, 'Approval date', { type: 'date' })}</div>
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                </div>

                <p className="cms-help rec-id">Project ID: <code onClick={(e) => { const r = document.createRange(); r.selectNodeContents(e.currentTarget); const sel = window.getSelection(); sel.removeAllRanges(); sel.addRange(r); }}>{form.id}</code></p>
              </fieldset>
              )}

              <div className="rec-foot">
              {todo.length === 0 && state !== 'active' && <div className="rec-todo is-ready">Ready to publish</div>}
              <div className="rec-actions">
                <button type="button" className="p-btn p-btn-primary p-btn-sm" disabled={busy || !dirty} onClick={save}><Save size={13} /> Save</button>
                <button type="button" className="p-btn p-btn-secondary p-btn-sm" disabled={busy} onClick={() => setPreview(true)}><Eye size={13} /> Preview</button>
                {STATES.filter((s) => s.id !== state).map((s) => {
                  const { label, Icon } = STATE_ACTIONS[s.id];
                  return <button key={s.id} type="button" className="p-btn p-btn-secondary p-btn-sm" disabled={busy} onClick={() => moveTo(s.id)}><Icon size={13} /> {label}</button>;
                })}
                {!stored && <button type="button" className="p-btn p-btn-danger p-btn-sm" disabled={busy} onClick={discardNew}><X size={13} /> Discard new project</button>}
                {stored && dirty && <button type="button" className="p-btn p-btn-secondary p-btn-sm" disabled={busy} onClick={discardChanges}><Undo2 size={13} /> Discard changes</button>}
                {stored && <button type="button" className="p-btn p-btn-danger p-btn-sm" disabled={busy} onClick={remove}><Trash2 size={13} /> Delete</button>}
              </div>
              </div>
            </div>
          )}
        </div>
      </div>

      {picker && (
        <NewProjectPicker
          load={listInquiriesForProjects}
          used={projectsApi.items.map((p) => p.source_reference)}
          onBlank={() => { setPicker(false); open(emptyProject()); }}
          onPick={async (inquiry) => {
            const started = projectFromInquiry(inquiry, categories, userEmail || '');
            setPicker(false); setPart('project'); open(started);
            setNotice({ text: 'Started from an inquiry. Looking for the map position…' });
            // place the pin from the place name, if it can be found (the same search the Location box uses)
            const place = started.location ? await lookupPlace(started.location) : null;
            if (place) {
              setForm((f) => (f && f.id === started.id ? keepApproval(f, { ...f, ...place, location_precision: 'regional' }) : f));
              setNotice({ text: `Started from an inquiry. The pin is placed at ${place.location}. Check every detail, then save it as a draft.` });
            } else {
              setNotice({ text: 'Started from an inquiry. The place was not found on the map: search for it in the Location box.' });
            }
          }}
          onClose={() => setPicker(false)}
        />
      )}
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
