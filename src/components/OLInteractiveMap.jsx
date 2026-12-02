import React, { useContext, useEffect, useRef, useState } from 'react';
import { X, MapPin, ArrowRight, LocateFixed } from 'lucide-react';
import { AppContext } from '../context/AppContext';
import { useCategories } from '../context/CategoryContext';
import { mapProjects } from '../content/projectModel.js';
import { useContent } from '../content/useContent';
import { forProject } from '../content/caseStudyModel.js';

// OpenLayers imports
import Map from 'ol/Map';
import View from 'ol/View';
import { defaults as defaultControls } from 'ol/control/defaults';
import VectorLayer from 'ol/layer/Vector';
import VectorSource from 'ol/source/Vector';
import Feature from 'ol/Feature';
import Point from 'ol/geom/Point';
import { fromLonLat } from 'ol/proj';
import { boundingExtent } from 'ol/extent';
import { Style, Circle, Fill, Stroke } from 'ol/style';
import { defaults as defaultInteractions } from 'ol/interaction/defaults';
import DragPan from 'ol/interaction/DragPan';
import { primaryAction, noModifierKeys } from 'ol/events/condition';
import 'ol/ol.css';

import { createTechnicalDarkTileLayers } from '../utils/mapTileProvider';

// Where the map starts when there are no pins to frame.
const START_VIEW = { center: [-88, 33], zoom: 4 };

// The standard categories have editable names; other categories use their own name.
const NAME_KEYS = { cat_mining: 'map.label_mining', cat_defense: 'map.label_defense', cat_environmental: 'map.label_env' };

/** A pin: a flat dot of the category colour with a white rim; the chosen one is larger. */
function makeStyle(color, selected = false) {
  return new Style({
    image: new Circle({
      radius: selected ? 9 : 6,
      fill: new Fill({ color }),
      stroke: new Stroke({ color: '#ffffff', width: selected ? 2.5 : 1.5 }),
    }),
  });
}

export default function OLInteractiveMap() {
  const { publicProjects = [], publicCaseStudies = [], focusProjectId, openCaseStudy } = useContext(AppContext);
  const { categories, getCategoryColor, getCategoryName } = useCategories();
  const c = useContent();
  const mapRef = useRef(null);
  const mapInstanceRef = useRef(null);
  const vectorSourceRef = useRef(null);
  const framedRef = useRef(false);
  const [filter, setFilter] = useState('all');
  const [selectedId, setSelectedId] = useState(null);

  // Pins come from the published projects in the database.
  const pins = mapProjects(publicProjects);
  const selectedProject = pins.find((p) => p.id === selectedId) || null;
  const study = selectedProject ? forProject(publicCaseStudies, selectedProject.id) : null;

  const standard = Object.keys(NAME_KEYS);
  const extra = categories.map((category) => category.id).filter((id) => !standard.includes(id) && pins.some((p) => p.category_id === id));
  const label = (id) => (NAME_KEYS[id] ? c.text(NAME_KEYS[id]) : getCategoryName(id));
  const filters = [{ key: 'all', label: c.text('map.filter_all') }, ...[...standard, ...extra].map((id) => ({ key: id, label: label(id) }))];

  useEffect(() => {
    if (!mapRef.current || mapInstanceRef.current) return;

    const vectorSource = new VectorSource();
    vectorSourceRef.current = vectorSource;

    const vectorLayer = new VectorLayer({ source: vectorSource, zIndex: 10 });

    // The dark map: ground and names
    const tileLayers = createTechnicalDarkTileLayers();

    const map = new Map({
      target: mapRef.current,
      layers: [...tileLayers, vectorLayer],
      // the map providers require their credit to be visible
      controls: defaultControls({ attributionOptions: { collapsible: false } }),
      interactions: defaultInteractions({ dragPan: false, altShiftDragRotate: false, pinchRotate: false}).extend([
        new DragPan({
          condition: (mapBrowserEvent) => {
            const originalEvent = mapBrowserEvent.originalEvent;
            if (!originalEvent) return false;

            // Detect touch pointer or touch events
            const isTouch =
              originalEvent.pointerType === 'touch' ||
              (originalEvent.type && originalEvent.type.startsWith('touch')) ||
              (originalEvent.touches && originalEvent.touches.length > 0);

            if (isTouch) {
              // Inspect native touch arrays as well as OpenLayers active pointers
              const touchCount = originalEvent.touches ? originalEvent.touches.length : 0;
              const targetTouchCount = originalEvent.targetTouches ? originalEvent.targetTouches.length : 0;
              const activePointersCount = mapBrowserEvent.activePointers ? mapBrowserEvent.activePointers.length : 0;

              const pointerCount = Math.max(touchCount, targetTouchCount, activePointersCount);

              // Require 2 or more fingers to pan the map on mobile touch devices
              return pointerCount >= 2;
            }

            // Desktop / Mouse behavior: single-pointer drag with primary button & no modifier keys
            return noModifierKeys(mapBrowserEvent) && primaryAction(mapBrowserEvent);
          },
        }),
      ]),
      view: new View({
        center: fromLonLat(START_VIEW.center),
        zoom: START_VIEW.zoom,
        minZoom: 3,
        maxZoom: 14,
      }),
    });

    // Click handler
    map.on('click', (evt) => {
      const feature = map.forEachFeatureAtPixel(evt.pixel, (f) => f, { hitTolerance: 10 });
      setSelectedId(feature ? feature.get('project').id : null);
    });

    // Pointer cursor on hover
    map.on('pointermove', (evt) => {
      const hit = map.hasFeatureAtPixel(evt.pixel, { hitTolerance: 10 });
      map.getViewport().style.cursor = hit ? 'pointer' : '';
    });

    mapInstanceRef.current = map;

    return () => {
      map.setTarget(null);
      mapInstanceRef.current = null;
    };
  }, []);

  // Frame every pin in the map, whatever its size: on a wide screen a fixed view would cut the southern pins off.
  const frameAllPins = (animate) => {
    const map = mapInstanceRef.current;
    const view = map?.getView();
    if (!view) return false;
    const size = map.getSize() || [mapRef.current?.clientWidth || 0, mapRef.current?.clientHeight || 0];
    if (!size[0] || !size[1]) return false;
    if (!pins.length) { view.animate({ center: fromLonLat(START_VIEW.center), zoom: START_VIEW.zoom, duration: animate ? 600 : 0 }); return true; }
    view.cancelAnimations();
    view.fit(boundingExtent(pins.map((p) => fromLonLat([p.lng, p.lat]))), { size, padding: [70, 90, 70, 70], maxZoom: 6, duration: animate ? 600 : 0 });
    return true;
  };

  // Draw the pins whenever the projects, colours, filter or selection change.
  const pinKey = JSON.stringify(pins.map((p) => [p.id, p.lat, p.lng, p.category_id, getCategoryColor(p.category_id)]));
  useEffect(() => {
    const source = vectorSourceRef.current;
    if (!source) return;
    source.clear();
    if (!framedRef.current && pins.length && frameAllPins(false)) framedRef.current = true; // the first time pins arrive
    pins.forEach((project) => {
      if (filter !== 'all' && project.category_id !== filter) return;
      const feature = new Feature({ geometry: new Point(fromLonLat([project.lng, project.lat])), project });
      feature.setStyle(makeStyle(getCategoryColor(project.category_id), project.id === selectedId));
      source.addFeature(feature);
    });
  }, [pinKey, filter, selectedId]); // eslint-disable-line react-hooks/exhaustive-deps

  // Move to the selected pin.
  useEffect(() => {
    if (!selectedProject || !mapInstanceRef.current) return;
    mapInstanceRef.current.getView().animate({ center: fromLonLat([selectedProject.lng, selectedProject.lat]), zoom: 9, duration: 600 });
  }, [selectedId, selectedProject?.lat, selectedProject?.lng]); // eslint-disable-line react-hooks/exhaustive-deps

  // The admin preview opens the pin being previewed.
  useEffect(() => { if (focusProjectId) { setFilter('all'); setSelectedId(focusProjectId); } }, [focusProjectId]);

  const closePanel = () => setSelectedId(null);

  // Back to the starting view, closing any open project, for a visitor who has zoomed or dragged too far.
  const recenter = () => {
    closePanel();
    frameAllPins(true);
  };

  const readStudy = () => openCaseStudy(study.slug);

  return (
    <div>
      {/* Filter bar */}
      <div className="map-filter-bar">
        {filters.map((f) => (
          <button
            key={f.key}
            className={`map-filter-btn ${filter === f.key ? 'active' : ''}`}
            onClick={() => setFilter(f.key)}
          >
            {f.label}
          </button>
        ))}
      </div>

      {/* Map wrapper */}
      <div className="map-wrapper" id="project-map">
        <div ref={mapRef} className="ol-map" style={{ width: '100%', height: '100%' }} />
        {/* sits under the zoom buttons; its name shows on hover and is read aloud */}
        <button type="button" className="map-recenter map-recenter--zoom" onClick={recenter} title={c.text('map.recenter')} aria-label={c.text('map.recenter')}>
          <LocateFixed size={15} aria-hidden="true" />
        </button>

        {/* Selected Project Panel */}
        {selectedProject && (
          <div className="map-panel-overlay">
            <button className="map-panel-close" onClick={closePanel}>
              <X size={16} />
            </button>
            <div className="map-panel-badge">{label(selectedProject.category_id)}</div>
            <div className="map-panel-title">{selectedProject.title}</div>
            <div style={{ fontSize: '0.78rem', color: 'var(--text-tertiary)', fontWeight: 500, display: 'flex', alignItems: 'center', gap: '4px' }}>
              <MapPin size={12} style={{ color: 'var(--text-tertiary)', flexShrink: 0 }} /> {selectedProject.location}
            </div>
            <div style={{
              display: 'inline-block',
              fontSize: '0.7rem', fontWeight: 700,
              padding: '0.2rem 0.6rem',
              border: '1px solid rgba(255,255,255,0.25)',
              alignSelf: 'flex-start',
              color: '#fff',
              letterSpacing: '0.06em',
              textTransform: 'uppercase',
            }}>
              {selectedProject.method}
            </div>
            {selectedProject.method_tags && <div className="map-panel-note">{selectedProject.method_tags}</div>}
            <div className="map-panel-note">{c.text('map.position_label')}: {c.text(`map.precision_${selectedProject.location_precision || 'regional'}`)}</div>
            <div className="map-panel-desc">{selectedProject.public_summary}</div>
            {study && (
              <button type="button" className="map-panel-link" onClick={readStudy}>
                {c.text('map.read_study')} <ArrowRight size={13} />
              </button>
            )}
          </div>
        )}
      </div>

      {/* Legend */}
      <div className="map-pin-legend">
        {[...standard, ...extra].map((id) => (
          <div key={id} className="pin-legend-item">
            <div className="pin-dot" style={{ background: getCategoryColor(id) }} />
            <span>{label(id)}</span>
          </div>
        ))}
      </div>
    </div>
  );
}
