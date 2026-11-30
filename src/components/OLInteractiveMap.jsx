import React, { useContext, useEffect, useRef, useState } from 'react';
import { X, MapPin, ArrowRight, LocateFixed } from 'lucide-react';
import { AppContext } from '../context/AppContext';
import { useCategories } from '../context/CategoryContext';
import { mapProjects, PRECISION_OPTIONS } from '../content/projectModel.js';
import { forProject } from '../content/caseStudyModel.js';

// OpenLayers imports
import Map from 'ol/Map';
import View from 'ol/View';
import VectorLayer from 'ol/layer/Vector';
import VectorSource from 'ol/source/Vector';
import Feature from 'ol/Feature';
import Point from 'ol/geom/Point';
import { fromLonLat } from 'ol/proj';
import { Style, Circle, Fill, Stroke } from 'ol/style';
import { defaults as defaultInteractions } from 'ol/interaction/defaults';
import DragPan from 'ol/interaction/DragPan';
import { primaryAction, noModifierKeys } from 'ol/events/condition';
import 'ol/ol.css';

import { createTechnicalDarkTileLayer } from '../utils/mapTileProvider';

// Where the map starts, and where "Recenter" returns to.
const START_VIEW = { center: [-88, 33], zoom: 4 };

// Short names for the standard categories; other categories use their own name.
const SHORT_LABELS = {
  cat_mining: { filter: 'Mining & Energy', legend: 'Mining & Energy' },
  cat_defense: { filter: 'Defence', legend: 'Defence' },
  cat_environmental: { filter: 'Environmental Monitoring', legend: 'Environmental Monitoring' },
};

function makeStyle(color, selected = false) {
  return new Style({
    image: new Circle({
      radius: selected ? 12 : 9,
      fill: new Fill({ color: color + (selected ? 'ff' : 'cc') }),
      stroke: new Stroke({
        color: selected ? '#ffffff' : color + '60',
        width: selected ? 2.5 : 1.5,
      }),
    }),
  });
}

export default function OLInteractiveMap() {
  const { publicProjects = [], publicCaseStudies = [], focusProjectId, openCaseStudy } = useContext(AppContext);
  const { categories, getCategoryColor, getCategoryName } = useCategories();
  const mapRef = useRef(null);
  const mapInstanceRef = useRef(null);
  const vectorSourceRef = useRef(null);
  const [filter, setFilter] = useState('all');
  const [selectedId, setSelectedId] = useState(null);

  // Pins come from the published projects in the database.
  const pins = mapProjects(publicProjects);
  const selectedProject = pins.find((p) => p.id === selectedId) || null;
  const study = selectedProject ? forProject(publicCaseStudies, selectedProject.id) : null;

  const standard = Object.keys(SHORT_LABELS);
  const extra = categories.map((c) => c.id).filter((id) => !standard.includes(id) && pins.some((p) => p.category_id === id));
  const label = (id, kind) => SHORT_LABELS[id]?.[kind] || getCategoryName(id);
  const filters = [{ key: 'all', label: 'All Projects' }, ...[...standard, ...extra].map((id) => ({ key: id, label: label(id, 'filter') }))];

  useEffect(() => {
    if (!mapRef.current || mapInstanceRef.current) return;

    const vectorSource = new VectorSource();
    vectorSourceRef.current = vectorSource;

    const vectorLayer = new VectorLayer({ source: vectorSource, zIndex: 10 });

    // Watermark-free Dark map tile layer using verified CartoDB dark matter subdomain array
    const tileLayer = createTechnicalDarkTileLayer();

    const map = new Map({
      target: mapRef.current,
      layers: [tileLayer, vectorLayer],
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
        minZoom: 4,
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

  // Draw the pins whenever the projects, colours, filter or selection change.
  const pinKey = JSON.stringify(pins.map((p) => [p.id, p.lat, p.lng, p.category_id, getCategoryColor(p.category_id)]));
  useEffect(() => {
    const source = vectorSourceRef.current;
    if (!source) return;
    source.clear();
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
    const view = mapInstanceRef.current?.getView();
    view?.cancelAnimations();
    view?.animate({ center: fromLonLat(START_VIEW.center), zoom: START_VIEW.zoom, duration: 600 });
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
        <button type="button" className="map-recenter" onClick={recenter}>
          <LocateFixed size={14} aria-hidden="true" /> Recenter
        </button>

        {/* Selected Project Panel */}
        {selectedProject && (
          <div className="map-panel-overlay">
            <button className="map-panel-close" onClick={closePanel}>
              <X size={16} />
            </button>
            <div className="map-panel-badge">{label(selectedProject.category_id, 'legend')}</div>
            <div className="map-panel-title">{selectedProject.title}</div>
            <div style={{ fontSize: '0.78rem', color: 'var(--text-tertiary)', fontWeight: 500, display: 'flex', alignItems: 'center', gap: '4px' }}>
              <MapPin size={12} style={{ color: 'var(--text-tertiary)', flexShrink: 0 }} /> {selectedProject.location}
            </div>
            <div style={{
              display: 'inline-block',
              fontSize: '0.7rem', fontWeight: 700,
              padding: '0.2rem 0.6rem',
              background: 'rgba(10,132,255,0.1)',
              border: '1px solid rgba(10,132,255,0.25)',
              borderRadius: '100px',
              color: 'var(--accent-primary)',
              letterSpacing: '0.06em',
              textTransform: 'uppercase',
            }}>
              {selectedProject.method}
            </div>
            {selectedProject.method_tags && <div className="map-panel-note">{selectedProject.method_tags}</div>}
            <div className="map-panel-note">Map position: {PRECISION_OPTIONS.find((p) => p.id === (selectedProject.location_precision || 'regional'))?.label}</div>
            <div className="map-panel-desc">{selectedProject.public_summary}</div>
            {study && (
              <button type="button" className="map-panel-link" onClick={readStudy}>
                Read case study <ArrowRight size={13} />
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
            <span>{label(id, 'legend')}</span>
          </div>
        ))}
      </div>
    </div>
  );
}
