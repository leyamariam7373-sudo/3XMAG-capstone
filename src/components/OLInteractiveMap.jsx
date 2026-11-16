import React, { useEffect, useRef, useState } from 'react';
import { X, MapPin } from 'lucide-react';

// OpenLayers imports
import Map from 'ol/Map';
import View from 'ol/View';
import TileLayer from 'ol/layer/Tile';
import VectorLayer from 'ol/layer/Vector';
import VectorSource from 'ol/source/Vector';
import XYZ from 'ol/source/XYZ';
import Feature from 'ol/Feature';
import Point from 'ol/geom/Point';
import { fromLonLat } from 'ol/proj';
import { Style, Circle, Fill, Stroke } from 'ol/style';
import { defaults as defaultInteractions } from 'ol/interaction/defaults';
import DragPan from 'ol/interaction/DragPan';
import { primaryAction, noModifierKeys } from 'ol/events/condition';
import 'ol/ol.css';

// Project data
const PROJECTS = [
  {
    id: 1, category: 'mining',
    title: 'Sudbury Nickel-Copper Sweep',
    location: 'Sudbury, ON, Canada',
    method: 'UAV Aeromagnetics',
    desc: 'Mapped a 1.2km anomaly zone identifying two drill-ready nickel-copper targets under 40m of glacial till.',
    lon: -80.99, lat: 46.49,
    color: '#eab308',
  },
  {
    id: 2, category: 'defense',
    title: 'Mer Bleue Ordnance Mapping',
    location: 'Ottawa, ON, Canada',
    method: 'UAV Magnetics',
    desc: 'Scanned Ottawa wetlands using triaxial magnetometer array to map legacy ordnance anomalies with zero ground footprint.',
    lon: -75.49, lat: 45.39,
    color: '#ef4444',
  },
  {
    id: 3, category: 'env',
    title: 'Ottawa Biomass & Volume Audit',
    location: 'Ottawa Region, ON, Canada',
    method: 'LiDAR Analytics',
    desc: 'Deployed multi-return LiDAR arrays over 450ha of commercial forestry grids mapping canopy metrics and biomass indices.',
    lon: -75.70, lat: 45.42,
    color: '#22c55e',
  },
  {
    id: 4, category: 'collab',
    title: 'Carleton Quantum Calibration',
    location: 'Ottawa, ON, Canada',
    method: 'Research & Calibration',
    desc: 'Calibrated active compensation filters for atomic magnetometers, reducing noise floor below 0.3 nT under full motor load.',
    lon: -75.70, lat: 45.38,
    color: '#0a84ff',
  },
  {
    id: 5, category: 'mining',
    title: 'Timmins Gold Target Survey',
    location: 'Timmins, ON, Canada',
    method: 'UAV Aeromagnetics',
    desc: 'High-resolution aeromagnetic survey resolving quartz-carbonate vein systems across historical mining claims.',
    lon: -81.33, lat: 48.47,
    color: '#eab308',
  },
  {
    id: 6, category: 'env',
    title: 'Gatineau Watershed Analysis',
    location: 'Gatineau, QC, Canada',
    method: 'LiDAR Analytics',
    desc: 'Digital elevation model (DEM) generation for flood risk assessment and hydrological modeling across riverbanks.',
    lon: -75.85, lat: 45.48,
    color: '#22c55e',
  },
  {
    id: 7, category: 'defense',
    title: 'CFB Petawawa Subsurface Survey',
    location: 'Petawawa, ON, Canada',
    method: 'UAV Magnetics',
    desc: 'Detailed subsurface UXO footprint detection with sub-meter spatial accuracy.',
    lon: -77.29, lat: 45.90,
    color: '#ef4444',
  },
  {
    id: 8, category: 'mining',
    title: 'Val-d’Or Lithium Anomaly Scan',
    location: 'Val-d’Or, QC, Canada',
    method: 'UAV Radiometrics + Mag',
    desc: 'Pegmatite intrusion mapping using combined radiometric potassium-thorium ratios and magnetic contours.',
    lon: -77.78, lat: 48.10,
    color: '#eab308',
  },
  {
    id: 9, category: 'collab',
    title: 'NRC Flight Dynamics Benchmark',
    location: 'Ottawa, ON, Canada',
    method: 'Sensor R&D',
    desc: 'Joint validation with the National Research Council for sub-nanotesla sensor stability in turbulent wind profiles.',
    lon: -75.62, lat: 45.46,
    color: '#0a84ff',
  },
  {
    id: 10, category: 'env',
    title: 'Algonquin Park Peatland Carbon Survey',
    location: 'Whitney, ON, Canada',
    method: 'LiDAR + Multispectral',
    desc: 'Carbon biomass indexing and water table profiling across sensitive wetland corridors.',
    lon: -78.22, lat: 45.55,
    color: '#22c55e',
  },
];

const CATEGORY_COLORS = {
  mining: '#eab308',
  defense: '#ef4444',
  env: '#22c55e',
  collab: '#0a84ff',
};

const CATEGORY_LABELS = {
  mining: 'Mining',
  defense: 'Defense',
  env: 'Environmental',
  collab: 'Collaboration',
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
  const mapRef = useRef(null);
  const mapInstanceRef = useRef(null);
  const vectorSourceRef = useRef(null);
  const [filter, setFilter] = useState('all');
  const [selectedProject, setSelectedProject] = useState(null);

  const filters = [
    { key: 'all', label: 'All Projects' },
    { key: 'mining', label: 'Mining' },
    { key: 'defense', label: 'Defense' },
    { key: 'env', label: 'Environmental' },
    { key: 'collab', label: 'Collaborations' },
  ];

  useEffect(() => {
    if (!mapRef.current || mapInstanceRef.current) return;

    const vectorSource = new VectorSource();
    vectorSourceRef.current = vectorSource;

    // Add features
    PROJECTS.forEach((project) => {
      const feature = new Feature({
        geometry: new Point(fromLonLat([project.lon, project.lat])),
        project,
      });
      feature.setStyle(makeStyle(project.color));
      vectorSource.addFeature(feature);
    });

    const vectorLayer = new VectorLayer({ source: vectorSource, zIndex: 10 });

    // No API key required: use a public OpenStreetMap tile source.
    const tileLayer = new TileLayer({
      source: new XYZ({
        url: 'https://tile.openstreetmap.org/{z}/{x}/{y}.png',
        crossOrigin: 'anonymous',
        attributions: '© OpenStreetMap contributors',
        maxZoom: 19,
      }),
    });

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
        center: fromLonLat([-77.5, 45.6]),
        zoom: 7,
        minZoom: 4,
        maxZoom: 14,
      }),
    });

    // Click handler
    map.on('click', (evt) => {
      const feature = map.forEachFeatureAtPixel(evt.pixel, (f) => f, { hitTolerance: 10 });
      if (feature) {
        const project = feature.get('project');
        setSelectedProject(project);
        // Animate to clicked feature
        map.getView().animate({
          center: fromLonLat([project.lon, project.lat]),
          zoom: 9,
          duration: 600,
        });
        // Update styles
        vectorSource.getFeatures().forEach((f) => {
          const p = f.get('project');
          f.setStyle(makeStyle(p.color, p.id === project.id));
        });
      } else {
        setSelectedProject(null);
        vectorSource.getFeatures().forEach((f) => {
          const p = f.get('project');
          f.setStyle(makeStyle(p.color, false));
        });
      }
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

  // Filter features
  useEffect(() => {
    if (!vectorSourceRef.current) return;
    vectorSourceRef.current.getFeatures().forEach((feature) => {
      const project = feature.get('project');
      const visible = filter === 'all' || project.category === filter;
      feature.setStyle(
        visible
          ? makeStyle(project.color, selectedProject?.id === project.id)
          : new Style(null)
      );
    });
  }, [filter, selectedProject]);

  const closePanel = () => {
    setSelectedProject(null);
    vectorSourceRef.current?.getFeatures().forEach((f) => {
      const p = f.get('project');
      f.setStyle(makeStyle(p.color, false));
    });
  };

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
      <div className="map-wrapper">
        <div ref={mapRef} className="ol-map" style={{ width: '100%', height: '100%' }} />

        {/* Selected Project Panel */}
        {selectedProject && (
          <div className="map-panel-overlay">
            <button className="map-panel-close" onClick={closePanel}>
              <X size={16} />
            </button>
            <div className="map-panel-badge">{CATEGORY_LABELS[selectedProject.category]}</div>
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
            <div className="map-panel-desc">{selectedProject.desc}</div>
          </div>
        )}
      </div>

      {/* Legend */}
      <div className="map-pin-legend">
        {Object.entries(CATEGORY_LABELS).map(([key, label]) => (
          <div key={key} className="pin-legend-item">
            <div className="pin-dot" style={{ background: CATEGORY_COLORS[key] }} />
            <span>{label}</span>
          </div>
        ))}
      </div>
    </div>
  );
}
