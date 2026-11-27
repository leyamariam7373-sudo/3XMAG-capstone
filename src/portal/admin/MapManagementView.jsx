/**
 * Map Management: the pins on the public map. Each pin is a project with a lifecycle (draft, published, archived,
 * binned). Edits and dragged pins are saved to the database as drafts straight away; visitors see them after Publish.
 */
import React, { useEffect, useRef, useState } from 'react';
import { ArrowLeft, Plus, MapPin, Settings, Pencil } from 'lucide-react';
import Map from 'ol/Map';
import View from 'ol/View';
import VectorLayer from 'ol/layer/Vector';
import VectorSource from 'ol/source/Vector';
import Feature from 'ol/Feature';
import Point from 'ol/geom/Point';
import { fromLonLat, toLonLat } from 'ol/proj';
import { Style, Circle, Fill, Stroke } from 'ol/style';
import { Translate } from 'ol/interaction';
import 'ol/ol.css';
import { usePortalMockState } from '../../context/PortalMockStateContext';
import { useCategories } from '../../context/CategoryContext';
import { createTechnicalDarkTileLayer } from '../../utils/mapTileProvider';
import { toSnapshot, saveProblems, publishProblems } from '../../content/projectModel.js';
import { previewList } from '../../content/lifecycle.js';
import CategoryManagerModal from './CategoryManagerModal';
import MapEntryModal from './MapEntryModal';
import { useRecordEditor } from './records/useRecordEditor.js';
import { StatusTabs, StateBadge, LifecycleBar, ConfirmDialog, Notice, LoadProblem, RecordPreview, binnedOn } from './records/RecordControls';

const hasPosition = (p) => Number.isFinite(Number.parseFloat(p?.lat)) && Number.isFinite(Number.parseFloat(p?.lng));

// Published pins are solid; drafts are hollow with a dashed ring.
const pinStyle = (color, { selected, draft }) => (draft
  ? new Style({ image: new Circle({ radius: selected ? 11 : 9, fill: new Fill({ color: `${color}55` }), stroke: new Stroke({ color: selected ? '#ffffff' : color, width: 2, lineDash: [4, 3] }) }) })
  : new Style({ image: new Circle({ radius: selected ? 10 : 7, fill: new Fill({ color }), stroke: new Stroke({ color: selected ? '#ffffff' : '#0f172a', width: selected ? 2.5 : 1.5 }) }) }));

function LocationSearch({ value, disabled, onType, onPick }) {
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
      <input type="text" className="p-input" value={value} disabled={disabled} placeholder="Search city, region, or address…" onChange={(e) => search(e.target.value)} />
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

export default function MapManagementView({ startNewPin, onClearStartNewPin }) {
  const { projectsApi } = usePortalMockState();
  const { categories, getCategoryColor, getCategoryName } = useCategories();
  const editor = useRecordEditor(projectsApi, { toSnapshot, saveProblems, publishProblems });
  const { form, stored, tab } = editor;

  const [entryModal, setEntryModal] = useState(null); // null | { project }
  const [categoriesOpen, setCategoriesOpen] = useState(false);
  const [preview, setPreview] = useState(false);

  const mapRef = useRef(null);
  const mapInstanceRef = useRef(null);
  const sourceRef = useRef(null);
  const handlers = useRef({});

  const locked = form ? !['draft', 'published'].includes(stored?.status || 'draft') : false;

  // Latest versions for the map events, which are bound once.
  handlers.current = {
    select: (id) => {
      const record = projectsApi.items.find((p) => p.id === id);
      if (record) { editor.setTab(record.status); editor.open(record); }
    },
    drag: (id, lat, lng) => {
      const base = form?.id === id ? form : projectsApi.items.find((p) => p.id === id);
      if (!base || !['draft', 'published'].includes(base.status)) return;
      editor.save({ ...base, lat, lng }, `Pin position saved for "${base.title}".`);
    },
  };

  useEffect(() => {
    if (!mapRef.current || mapInstanceRef.current) return undefined;
    const source = new VectorSource();
    const layer = new VectorLayer({ source, zIndex: 10 });
    const map = new Map({
      target: mapRef.current,
      layers: [createTechnicalDarkTileLayer(), layer],
      view: new View({ center: fromLonLat([-77.5, 45.8]), zoom: 6.5, minZoom: 4, maxZoom: 14 }),
    });
    const translate = new Translate({ layers: [layer] });
    translate.on('translateend', (evt) => {
      const feature = evt.features.getArray()[0];
      if (!feature) return;
      const [lng, lat] = toLonLat(feature.getGeometry().getCoordinates());
      handlers.current.drag(feature.get('projectId'), Number(lat.toFixed(4)), Number(lng.toFixed(4)));
    });
    map.addInteraction(translate);
    map.on('click', (evt) => {
      const feature = map.forEachFeatureAtPixel(evt.pixel, (f) => f);
      if (feature) handlers.current.select(feature.get('projectId'));
    });
    map.on('pointermove', (e) => { map.getTargetElement().style.cursor = map.hasFeatureAtPixel(e.pixel) ? 'move' : ''; });
    mapInstanceRef.current = map;
    sourceRef.current = source;
    return () => { map.setTarget(null); mapInstanceRef.current = null; };
  }, []);

  // Pins: everything live or in draft, plus whatever is selected.
  useEffect(() => {
    const source = sourceRef.current;
    if (!source) return;
    source.clear();
    const shown = projectsApi.items.filter((p) => p.status === 'published' || p.status === 'draft' || p.id === form?.id);
    if (form && !shown.some((p) => p.id === form.id)) shown.push(form);
    shown.forEach((p) => {
      const record = form?.id === p.id ? form : p;
      if (!hasPosition(record)) return;
      const feature = new Feature({ geometry: new Point(fromLonLat([Number(record.lng), Number(record.lat)])), projectId: record.id });
      feature.setStyle(pinStyle(getCategoryColor(record.category_id), {
        selected: form?.id === record.id,
        draft: record.status !== 'published' || !record.show_on_map,
      }));
      source.addFeature(feature);
    });
  }, [projectsApi.items, form, categories]); // eslint-disable-line react-hooks/exhaustive-deps

  // Centre on the selected pin.
  useEffect(() => {
    if (form && hasPosition(form)) mapInstanceRef.current?.getView().animate({ center: fromLonLat([Number(form.lng), Number(form.lat)]), duration: 400 });
  }, [form?.id, form?.lat, form?.lng]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!startNewPin) return;
    setEntryModal({ project: null });
    onClearStartNewPin?.();
  }, [startNewPin]); // eslint-disable-line react-hooks/exhaustive-deps

  const saveEntry = async (entry) => {
    setEntryModal(null);
    const saved = await editor.save(entry, `"${entry.title}" saved as a draft. Publish it to put it on the map.`);
    if (saved) editor.setTab(saved.status);
  };

  const livePins = projectsApi.items.filter((p) => p.status === 'published' && p.published_data?.show_on_map).length;

  return (
    <div className="rec-page">
      <div className="portal-page-header" style={{ marginBottom: 0 }}>
        <div>
          <h1>Map Management</h1>
          <p className="portal-page-subtitle">Add and edit the project pins on the public map. Drafts stay private until you publish them.</p>
        </div>
        <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 8 }}>
          <span className="p-badge p-badge-green"><span className="p-badge-dot" /> {livePins} live pins</span>
          <button type="button" className="p-btn p-btn-secondary p-btn-sm" onClick={() => setCategoriesOpen(true)}><Settings size={13} /> Manage Categories</button>
          <button type="button" className="p-btn p-btn-primary p-btn-sm" onClick={() => setEntryModal({ project: null })}><Plus size={13} /> New Map Entry</button>
        </div>
      </div>

      <LoadProblem api={projectsApi} />
      <Notice notice={editor.notice} />

      <div className="rec-layout">
        <div className="p-card rec-side">
          {form ? (
            <>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                <button type="button" className="p-btn p-btn-secondary p-btn-sm" onClick={() => editor.open(null)}><ArrowLeft size={12} /> Back to projects</button>
                <StateBadge record={{ ...(stored || form) }} toSnapshot={toSnapshot} />
              </div>
              <h3 style={{ margin: 0, fontSize: '0.96rem' }}>{form.title}</h3>

              <div className="rec-scroll rec-form">
                <div>
                  <label className="p-label" htmlFor="pin-category">Category / Sector</label>
                  <select id="pin-category" className="p-select" value={form.category_id || ''} disabled={locked} onChange={(e) => editor.setForm((f) => ({ ...f, category_id: e.target.value, categoryId: e.target.value }))}>
                    {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                  </select>
                </div>
                <div>
                  <span className="p-label">Location &amp; placement</span>
                  <LocationSearch value={form.location || ''} disabled={locked} onType={(location) => editor.set('location', location)} onPick={(place) => editor.save({ ...form, ...place }, `Location set: ${place.location}`)} />
                </div>
                <div className="rec-row" style={{ gridTemplateColumns: '1fr 1fr' }}>
                  <div>
                    <label className="p-label" htmlFor="pin-lat">Latitude</label>
                    <input id="pin-lat" type="number" step="0.0001" className="p-input" disabled={locked} value={form.lat ?? ''} onChange={(e) => editor.set('lat', e.target.value)} />
                  </div>
                  <div>
                    <label className="p-label" htmlFor="pin-lng">Longitude</label>
                    <input id="pin-lng" type="number" step="0.0001" className="p-input" disabled={locked} value={form.lng ?? ''} onChange={(e) => editor.set('lng', e.target.value)} />
                  </div>
                </div>
                <div>
                  <label className="p-label" htmlFor="pin-summary">Public summary</label>
                  <textarea id="pin-summary" className="p-textarea" rows={4} disabled={locked} value={form.public_summary || ''} placeholder="Brief description visible on the public map popup…" onChange={(e) => editor.set('public_summary', e.target.value)} />
                </div>
                <label className="rec-check">
                  <input type="checkbox" checked={Boolean(form.show_on_map)} disabled={locked} onChange={(e) => editor.set('show_on_map', e.target.checked)} /> Show pin on the public map
                </label>
                {!locked && (
                  <button type="button" className="p-btn p-btn-secondary p-btn-sm" onClick={() => setEntryModal({ project: form })}><Pencil size={11} /> Edit title and method</button>
                )}
              </div>

              <LifecycleBar editor={editor} toSnapshot={toSnapshot} onPreview={() => setPreview(true)} />
            </>
          ) : (
            <>
              <StatusTabs tab={tab} counts={editor.counts} onChange={editor.setTab} />
              <div className="rec-scroll">
                {editor.visible.length === 0 && <div className="rec-empty">{projectsApi.loaded ? 'Nothing here.' : 'Loading…'}</div>}
                {editor.visible.map((p) => (
                  <button key={p.id} type="button" className="rec-item" onClick={() => editor.open(p)}>
                    <strong><span className="rec-dot" style={{ background: getCategoryColor(p.category_id) }} /> {p.title}</strong>
                    <span><MapPin size={11} /> {p.location || 'No location'} · {getCategoryName(p.category_id)}</span>
                    {p.status === 'binned' ? <span>{binnedOn(p)}</span> : <StateBadge record={p} toSnapshot={toSnapshot} />}
                  </button>
                ))}
              </div>
            </>
          )}
        </div>

        <div className="rec-map">
          <div className="rec-map-note">Solid pins are live · dashed pins are drafts or hidden · drag to move</div>
          <div ref={mapRef} style={{ width: '100%', height: '100%' }} />
        </div>
      </div>

      {categoriesOpen && <CategoryManagerModal isOpen={categoriesOpen} onClose={() => setCategoriesOpen(false)} projects={projectsApi.items} />}
      {entryModal && <MapEntryModal project={entryModal.project} onSave={saveEntry} onClose={() => setEntryModal(null)} />}
      <ConfirmDialog confirm={editor.confirm} onClose={() => editor.setConfirm(null)} />
      {preview && form && (
        <RecordPreview
          title={form.title}
          views={[{ id: 'map', label: 'Public map', target: { route: 'home', anchor: 'map' } }]}
          records={{ projects: previewList(projectsApi.items, form, toSnapshot), focusProjectId: form.show_on_map ? form.id : null }}
          onClose={() => setPreview(false)}
        />
      )}
    </div>
  );
}
