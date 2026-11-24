import React, { useState, useEffect, useRef } from 'react';
import { usePortalMockState } from '../../context/PortalMockStateContext';
import { useCategories } from '../../context/CategoryContext';
import { createTechnicalDarkTileLayer } from '../../utils/mapTileProvider';
import PinPlacementModal from './PinPlacementModal';
import CategoryManagerModal from './CategoryManagerModal';
import MapEntryModal from './MapEntryModal';
import { 
  ArrowLeft,
  EyeOff, 
  Plus, 
  MapPin, 
  X, 
  Compass, 
  CheckCircle2, 
  Save, 
  Crosshair,
  Layers,
  Settings,
  Pencil,
  Trash2
} from 'lucide-react';

// OpenLayers imports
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

export default function MapManagementView({ startNewPin, onClearStartNewPin }) {
  const { 
    projects, 
    saveProject,
    deleteProject,
    toggleProjectMapVisibility, 
    updateProjectCoords 
  } = usePortalMockState();
  const { categories, getCategoryById, getCategoryColor, getCategoryName } = useCategories();

  const mapRef = useRef(null);
  const mapInstanceRef = useRef(null);
  const vectorSourceRef = useRef(null);

  const [activeTab, setActiveTab] = useState('active'); // 'active' | 'available'
  const [selectedPinProject, setSelectedPinProject] = useState(null);

  // Left Panel Sub-Tab Editing State
  const [editLat, setEditLat] = useState('46.4900');
  const [editLng, setEditLng] = useState('-80.9900');
  const [editSector, setEditSector] = useState('cat_mining');
  const [editPublicSummary, setEditPublicSummary] = useState('');
  const [editPrivateDetails, setEditPrivateDetails] = useState('');
  const [toastMessage, setToastMessage] = useState('');
  const [entryModal, setEntryModal] = useState(null); // null | { project } (project = null for a new entry)
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [isCategoryModalOpen, setIsCategoryModalOpen] = useState(false);
  const [showPrivateNotes, setShowPrivateNotes] = useState(false);
  const [locationSearchQuery, setLocationSearchQuery] = useState('');
  const [locationSuggestions, setLocationSuggestions] = useState([]);
  const [isSearchingLocation, setIsSearchingLocation] = useState(false);
  const [locationDebounceTimer, setLocationDebounceTimer] = useState(null);

  // Clean up location debounce
  useEffect(() => {
    return () => {
      if (locationDebounceTimer) clearTimeout(locationDebounceTimer);
    };
  }, [locationDebounceTimer]);

  const fetchLocationSuggestions = async (query) => {
    if (!query || query.trim().length < 3) {
      setLocationSuggestions([]);
      setIsSearchingLocation(false);
      return;
    }
    setIsSearchingLocation(true);
    try {
      const res = await fetch(
        `https://nominatim.openstreetmap.org/search?format=json&q=${encodeURIComponent(query)}&limit=4`
      );
      const data = await res.json();
      if (Array.isArray(data)) {
        setLocationSuggestions(data);
      } else {
        setLocationSuggestions([]);
      }
    } catch (err) {
      console.error('Location search error:', err);
      setLocationSuggestions([]);
    } finally {
      setIsSearchingLocation(false);
    }
  };

  const handleLocationSearchChange = (val) => {
    setLocationSearchQuery(val);
    if (locationDebounceTimer) clearTimeout(locationDebounceTimer);
    if (!val || val.trim().length < 3) {
      setLocationSuggestions([]);
      return;
    }
    const timer = setTimeout(() => {
      fetchLocationSuggestions(val);
    }, 300);
    setLocationDebounceTimer(timer);
  };

  const handleSelectLocationItem = (item) => {
    const newLat = parseFloat(parseFloat(item.lat).toFixed(4));
    const newLng = parseFloat(parseFloat(item.lon).toFixed(4));
    const parts = (item.display_name || '').split(',');
    const cleanName = parts.slice(0, 3).map(s => s.trim()).join(', ');

    setEditLat(newLat.toFixed(4));
    setEditLng(newLng.toFixed(4));
    setLocationSearchQuery(cleanName);
    setLocationSuggestions([]);
    setSelectedPinProject(prev => prev ? ({ ...prev, location: cleanName, lat: newLat, lng: newLng }) : null);

    if (mapInstanceRef.current) {
      mapInstanceRef.current.getView().animate({
        center: fromLonLat([newLng, newLat]),
        zoom: 9,
        duration: 400,
      });
    }
    showToast(`Location set: ${cleanName}`);
  };

  // Pin Placement Modal State (Geocoding search)
  const [placementModalProject, setPlacementModalProject] = useState(null);
  const [placementModalMode, setPlacementModalMode] = useState('edit');

  const showToast = (msg) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(''), 3500);
  };

  // 1. Current Projects on Map (show_on_map: true)
  const mappedProjects = projects.filter(p => p.show_on_map);

  // 2. Available Projects to Add (show_on_map: false, both active and archived)
  const availableProjects = projects.filter(p => !p.show_on_map);

  // Solid Pin Style for active pins
  const makePinStyle = (color, isSelected = false) => {
    return new Style({
      image: new Circle({
        radius: isSelected ? 10 : 7,
        fill: new Fill({ color: color + (isSelected ? 'ff' : 'ee') }),
        stroke: new Stroke({
          color: isSelected ? '#ffffff' : '#0f172a',
          width: isSelected ? 2.5 : 1.5,
        }),
      }),
    });
  };

  // Ghost Pin Style for unmapped projects preview (translucent with dashed pulse ring)
  const makeGhostPinStyle = (color) => {
    const baseColor = color || '#3B82F6';
    return [
      // Outer dashed preview ring
      new Style({
        image: new Circle({
          radius: 14,
          stroke: new Stroke({
            color: baseColor,
            width: 1.5,
            lineDash: [4, 4],
          }),
        }),
      }),
      // Inner translucent core (50% opacity)
      new Style({
        image: new Circle({
          radius: 8,
          fill: new Fill({
            color: baseColor.startsWith('#')
              ? `${baseColor}80`
              : 'rgba(59, 130, 246, 0.5)',
          }),
          stroke: new Stroke({
            color: '#FFFFFF',
            width: 1.5,
          }),
        }),
      }),
    ];
  };

  // Initialize OpenLayers Map with CartoDB technical dark tiles
  useEffect(() => {
    if (!mapRef.current || mapInstanceRef.current) return;

    const vectorSource = new VectorSource();
    vectorSourceRef.current = vectorSource;

    const vectorLayer = new VectorLayer({ 
      source: vectorSource, 
      zIndex: 10 
    });

    const tileLayer = createTechnicalDarkTileLayer();

    const map = new Map({
      target: mapRef.current,
      layers: [tileLayer, vectorLayer],
      view: new View({
        center: fromLonLat([-77.5, 45.8]),
        zoom: 6.5,
        minZoom: 4,
        maxZoom: 14,
      }),
    });

    // Translation Interaction for Draggable Pins (both active and ghost)
    const translate = new Translate({
      layers: [vectorLayer],
    });

    translate.on('translateend', (evt) => {
      const feature = evt.features.getArray()[0];
      if (feature) {
        const project = feature.get('project');
        const geom = feature.getGeometry();
        const coords = toLonLat(geom.getCoordinates());
        const newLng = parseFloat(coords[0].toFixed(4));
        const newLat = parseFloat(coords[1].toFixed(4));

        setEditLat(newLat.toFixed(4));
        setEditLng(newLng.toFixed(4));

        if (project.show_on_map) {
          updateProjectCoords(project.id, newLat, newLng);
          showToast(`Coordinates updated for ${project.title}: ${newLat.toFixed(4)}° N, ${Math.abs(newLng).toFixed(4)}° W`);
        } else {
          showToast(`Ghost pin moved for ${project.title}: ${newLat.toFixed(4)}° N, ${Math.abs(newLng).toFixed(4)}° W`);
        }

        setSelectedPinProject(prev => prev ? ({ ...prev, lat: newLat, lng: newLng }) : null);
      }
    });

    map.addInteraction(translate);

    // Click pin to select it and open left panel editor
    map.on('click', (evt) => {
      const feature = map.forEachFeatureAtPixel(evt.pixel, (f) => f);
      if (feature) {
        const proj = feature.get('project');
        handleSelectPin(proj);
      }
    });

    // Change cursor on pin hover
    map.on('pointermove', (e) => {
      const hit = map.hasFeatureAtPixel(e.pixel);
      map.getTargetElement().style.cursor = hit ? 'move' : '';
    });

    mapInstanceRef.current = map;

    return () => {
      map.setTarget(null);
      mapInstanceRef.current = null;
    };
  }, []);

  // Update Vector Features whenever mapped projects change or selectedPin changes
  useEffect(() => {
    if (!vectorSourceRef.current) return;

    vectorSourceRef.current.clear();

    // 1. Render all active mapped projects
    mappedProjects.forEach((p) => {
      const isSelected = selectedPinProject?.id === p.id;
      const pLng = isSelected && editLng ? parseFloat(editLng) : p.lng;
      const pLat = isSelected && editLat ? parseFloat(editLat) : p.lat;

      const feature = new Feature({
        geometry: new Point(fromLonLat([pLng, pLat])),
        project: p,
      });

      const assignedCategory = isSelected ? editSector : (p.categoryId || p.sector);
      const pinColor = getCategoryColor(assignedCategory);
      feature.setStyle(makePinStyle(pinColor, isSelected));
      vectorSourceRef.current.addFeature(feature);
    });

    // 2. If an unmapped project is selected, render its Ghost Pin preview
    if (selectedPinProject && !selectedPinProject.show_on_map) {
      const ghostLng = editLng ? parseFloat(editLng) : selectedPinProject.lng;
      const ghostLat = editLat ? parseFloat(editLat) : selectedPinProject.lat;
      const ghostFeature = new Feature({
        geometry: new Point(fromLonLat([ghostLng, ghostLat])),
        project: selectedPinProject,
        isGhost: true,
      });
      const ghostColor = getCategoryColor(editSector || selectedPinProject.categoryId || selectedPinProject.sector);
      ghostFeature.setStyle(makeGhostPinStyle(ghostColor));
      vectorSourceRef.current.addFeature(ghostFeature);
    }
  }, [mappedProjects, selectedPinProject, editSector, editLat, editLng, categories]);

  useEffect(() => {
    if (startNewPin) {
      setEntryModal({ project: null });
      if (onClearStartNewPin) onClearStartNewPin();
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [startNewPin]);

  const handleSaveEntry = (entry) => {
    const isNew = !projects.some((p) => p.id === entry.id);
    saveProject(entry);
    setEntryModal(null);
    if (selectedPinProject && selectedPinProject.id === entry.id) setSelectedPinProject(entry);
    showToast(isNew ? `Created map entry "${entry.title}".` : `Saved "${entry.title}".`);
  };

  const handleConfirmDelete = () => {
    if (!deleteTarget) return;
    deleteProject(deleteTarget.id);
    showToast(`Deleted "${deleteTarget.title}".`);
    if (selectedPinProject?.id === deleteTarget.id) setSelectedPinProject(null);
    setDeleteTarget(null);
  };

  // Select a project to inspect and edit in the left panel
  const handleSelectPin = (p) => {
    setSelectedPinProject(p);
    const pLat = p.lat !== undefined ? Number(p.lat).toFixed(4) : '46.4900';
    const pLng = p.lng !== undefined ? Number(p.lng).toFixed(4) : '-80.9900';

    setEditLat(pLat);
    setEditLng(pLng);
    setLocationSearchQuery(p.location || '');
    setLocationSuggestions([]);
    setShowPrivateNotes(false);
    setEditPublicSummary(p.public_summary || '');
    setEditPrivateDetails(p.private_details || '');
    setEditSector(p.categoryId || p.sector || 'cat_mining');

    if (mapInstanceRef.current) {
      mapInstanceRef.current.getView().animate({
        center: fromLonLat([parseFloat(pLng), parseFloat(pLat)]),
        zoom: 8,
        duration: 500,
      });
    }
  };

  // Sync typed coordinates live with map
  const handleCoordinateChange = (newLatStr, newLngStr) => {
    setEditLat(newLatStr);
    setEditLng(newLngStr);

    const latNum = parseFloat(newLatStr);
    const lngNum = parseFloat(newLngStr);

    if (
      !isNaN(latNum) &&
      !isNaN(lngNum) &&
      latNum >= -90 &&
      latNum <= 90 &&
      lngNum >= -180 &&
      lngNum <= 180
    ) {
      if (selectedPinProject) {
        setSelectedPinProject(prev => prev ? ({ ...prev, lat: latNum, lng: lngNum }) : null);
      }

      if (mapInstanceRef.current) {
        const coords = fromLonLat([lngNum, latNum]);
        mapInstanceRef.current.getView().animate({
          center: coords,
          duration: 350,
        });
      }

      // Also move the pin feature instantly if it exists in vector source
      if (vectorSourceRef.current && selectedPinProject) {
        const features = vectorSourceRef.current.getFeatures();
        const feat = features.find(f => f.get('project')?.id === selectedPinProject.id);
        if (feat) {
          feat.setGeometry(new Point(fromLonLat([lngNum, latNum])));
        }
      }
    }
  };

  // Save changes from Left Panel Sub-Tab
  const handleSavePinInfo = (e) => {
    if (e) e.preventDefault();
    if (!selectedPinProject) return;

    const latNum = parseFloat(editLat);
    const lngNum = parseFloat(editLng);
    const resolvedColor = getCategoryColor(editSector);

    const updated = {
      ...selectedPinProject,
      location: locationSearchQuery.trim() || selectedPinProject.location,
      lat: isNaN(latNum) ? selectedPinProject.lat : latNum,
      lng: isNaN(lngNum) ? selectedPinProject.lng : lngNum,
      sector: editSector,
      categoryId: editSector,
      pin_color: resolvedColor,
      public_summary: editPublicSummary,
      private_details: editPrivateDetails,
    };

    saveProject(updated);
    setSelectedPinProject(updated);
    showToast(`Saved pin info for "${selectedPinProject.title}"`);
  };

  // Convert unmapped project into an active pin
  const handlePinToMap = (projectToPin) => {
    const target = projectToPin || selectedPinProject;
    if (!target) return;

    const latNum = parseFloat(editLat);
    const lngNum = parseFloat(editLng);
    const resolvedColor = getCategoryColor(editSector || target.categoryId || target.sector);

    const updated = {
      ...target,
      show_on_map: true,
      lat: isNaN(latNum) ? target.lat : latNum,
      lng: isNaN(lngNum) ? target.lng : lngNum,
      sector: editSector || target.categoryId || target.sector,
      categoryId: editSector || target.categoryId || target.sector,
      pin_color: resolvedColor,
      public_summary: editPublicSummary,
      private_details: editPrivateDetails,
    };

    saveProject(updated);
    setSelectedPinProject(updated);
    setActiveTab('active');
    showToast(`Pinned "${target.title}" to public map.`);
  };

  return (
    <div>
      {/* Page Header */}
      <div className="portal-page-header">
        <div>
          <h1>Map Management</h1>
          <p className="portal-page-subtitle">
            Curate active public map pins, drag coordinates in real time, and audit public vs. private popup text
          </p>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          <button
            type="button"
            onClick={() => setEntryModal({ project: null })}
            className="p-btn p-btn-primary"
            style={{ fontSize: '0.74rem', padding: '5px 12px', display: 'flex', alignItems: 'center', gap: '6px' }}
          >
            <Plus size={13} /> New Map Entry
          </button>
          <button
            type="button"
            onClick={() => setIsCategoryModalOpen(true)}
            className="p-btn p-btn-secondary"
            style={{ fontSize: '0.74rem', padding: '5px 12px', display: 'flex', alignItems: 'center', gap: '6px' }}
            title="Configure map categories and uniform color scheme"
          >
            <Settings size={13} /> Manage Categories
          </button>
          <span className="p-badge p-badge-gray" style={{ fontSize: '0.72rem' }}>
            <Compass size={12} /> WGS84 / EPSG:3857
          </span>
          <span className="p-badge p-badge-green" style={{ fontSize: '0.72rem' }}>
            <span className="p-badge-dot" /> {mappedProjects.length} Active pins
          </span>
        </div>
      </div>

      {toastMessage && (
        <div style={{ background: '#ECFDF5', border: '1px solid #A7F3D0', color: '#047857', padding: '10px 16px', borderRadius: '8px', marginBottom: '16px', fontSize: '0.82rem', display: 'flex', alignItems: 'center', gap: '8px', boxShadow: '0 1px 2px rgba(0,0,0,0.03)' }}>
          <CheckCircle2 size={15} color="#059669" /> {toastMessage}
        </div>
      )}

      {/* Modern 2-Column Spacious Workspace */}
      <div style={{ display: 'grid', gridTemplateColumns: '360px 1fr', gap: '18px', alignItems: 'start' }}>
        
        {/* ========================================================
            COLUMN 1: Left Panel (Project List OR Edit Pin Sub-Tab)
           ======================================================== */}
        <div className="p-card" style={{ padding: '18px', display: 'flex', flexDirection: 'column', gap: '14px', height: '650px' }}>
          
          {selectedPinProject ? (
            /* ----------------------------------------------------
               SUB-TAB: Edit Pin Form in Left Sidebar (Decluttered)
               ---------------------------------------------------- */
            <div style={{ display: 'flex', flexDirection: 'column', height: '100%', gap: '12px' }}>
              {/* 1. Header: Back button + Title & Status */}
              <div style={{ borderBottom: '1px solid #E2E8F0', paddingBottom: '10px' }}>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '6px' }}>
                  <button
                    type="button"
                    onClick={() => setSelectedPinProject(null)}
                    className="p-btn p-btn-secondary p-btn-sm"
                    style={{ fontSize: '0.74rem', padding: '3px 8px', display: 'flex', alignItems: 'center', gap: '4px' }}
                  >
                    <ArrowLeft size={12} /> Back to Projects
                  </button>
                  <span 
                    className="p-badge"
                    style={{ 
                      fontSize: '0.66rem',
                      background: selectedPinProject.show_on_map ? '#F0FDF4' : '#F4F4F5',
                      color: selectedPinProject.show_on_map ? '#166534' : '#71717A',
                      border: `1px solid ${selectedPinProject.show_on_map ? '#BBF7D0' : '#E4E4E7'}`
                    }}
                  >
                    {selectedPinProject.show_on_map ? 'On Map' : 'Hidden'}
                  </span>
                </div>
                <h3 style={{ fontSize: '0.94rem', fontWeight: 600, color: '#18181B', margin: 0 }}>
                  {selectedPinProject.title}
                </h3>
              </div>

              {/* Scrollable Form Body */}
              <div style={{ flex: 1, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: '12px', paddingRight: '4px' }}>
                
                {/* 2. Category / Sector Selector with color dot (No noisy explanatory text) */}
                <div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '5px' }}>
                    <label className="p-label" style={{ fontSize: '0.72rem', margin: 0, fontWeight: 600 }}>
                      Category / Sector
                    </label>
                    <button
                      type="button"
                      onClick={() => setIsCategoryModalOpen(true)}
                      className="text-[11px] text-zinc-500 hover:text-zinc-900 font-medium underline border-none bg-transparent cursor-pointer"
                    >
                      Manage
                    </button>
                  </div>

                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <span 
                      style={{ 
                        width: '12px', 
                        height: '12px', 
                        borderRadius: '50%', 
                        background: getCategoryColor(editSector),
                        boxShadow: `0 0 0 2px #FFFFFF, 0 0 0 3px ${getCategoryColor(editSector)}80`,
                        flexShrink: 0
                      }} 
                    />
                    <select
                      value={editSector}
                      onChange={(e) => setEditSector(e.target.value)}
                      className="p-select"
                      style={{ flex: 1, fontSize: '0.8rem', padding: '6px 10px', fontWeight: 600 }}
                    >
                      {categories.map((cat) => (
                        <option key={cat.id} value={cat.id}>
                          {cat.name}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                {/* 3. Location & Coordinates (Search Autocomplete + Compact Mono Coordinates) */}
                <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                  <label className="p-label" style={{ fontSize: '0.72rem', margin: 0, fontWeight: 600 }}>
                    Location &amp; Placement
                  </label>
                  
                  <div style={{ position: 'relative' }}>
                    <div style={{ position: 'relative', display: 'flex', alignItems: 'center' }}>
                      <MapPin size={13} style={{ position: 'absolute', left: '10px', color: '#94A3B8' }} />
                      <input
                        type="text"
                        value={locationSearchQuery}
                        onChange={(e) => handleLocationSearchChange(e.target.value)}
                        placeholder="Search city, region, or address..."
                        className="p-input"
                        style={{ paddingLeft: '30px', fontSize: '0.78rem', width: '100%' }}
                      />
                      {isSearchingLocation && (
                        <span style={{ position: 'absolute', right: '10px', fontSize: '0.68rem', color: '#3B82F6' }}>
                          ...
                        </span>
                      )}
                    </div>

                    {/* Autocomplete suggestions dropdown */}
                    {locationSuggestions.length > 0 && (
                      <div
                        style={{
                          position: 'absolute',
                          top: '100%',
                          left: 0,
                          right: 0,
                          zIndex: 50,
                          marginTop: '4px',
                          backgroundColor: '#FFFFFF',
                          border: '1px solid #E4E4E7',
                          borderRadius: '10px',
                          boxShadow: '0 10px 25px -5px rgba(0,0,0,0.1)',
                          maxHeight: '160px',
                          overflowY: 'auto'
                        }}
                      >
                        {locationSuggestions.map((item, idx) => (
                          <button
                            key={item.place_id || idx}
                            type="button"
                            onClick={() => handleSelectLocationItem(item)}
                            style={{
                              width: '100%',
                              textAlign: 'left',
                              padding: '7px 10px',
                              borderBottom: '1px solid #F4F4F5',
                              cursor: 'pointer',
                              background: 'transparent',
                              border: 'none',
                              display: 'flex',
                              flexDirection: 'column',
                              gap: '2px'
                            }}
                            className="hover:bg-zinc-50"
                          >
                            <span style={{ fontSize: '0.76rem', fontWeight: 600, color: '#18181B' }}>
                              {item.display_name.split(',')[0]}
                            </span>
                            <span style={{ fontSize: '0.66rem', color: '#71717A', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                              {item.display_name}
                            </span>
                          </button>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* 1. Fully Editable Interactive Numerical Coordinates Inputs */}
                  <div className="space-y-1.5" style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                    <label className="block text-xs font-medium text-zinc-700" style={{ fontSize: '0.72rem', fontWeight: 600, color: '#374151', margin: 0 }}>
                      Project Coordinates
                    </label>
                    <div className="grid grid-cols-2 gap-2" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px' }}>
                      <div>
                        <span className="block text-[11px] text-zinc-400 mb-1" style={{ display: 'block', fontSize: '0.68rem', color: '#9CA3AF', marginBottom: '2px' }}>
                          Latitude (°N)
                        </span>
                        <input
                          type="number"
                          step="0.0001"
                          value={editLat}
                          onChange={(e) => handleCoordinateChange(e.target.value, editLng)}
                          placeholder="e.g. 46.4900"
                          className="w-full px-2.5 py-1.5 text-xs font-mono rounded-lg border border-zinc-200 bg-white focus:border-zinc-400 focus:ring-2 focus:ring-zinc-900/5 p-input"
                          style={{ fontFamily: 'monospace', fontSize: '0.78rem', padding: '6px 8px', width: '100%' }}
                        />
                      </div>
                      <div>
                        <span className="block text-[11px] text-zinc-400 mb-1" style={{ display: 'block', fontSize: '0.68rem', color: '#9CA3AF', marginBottom: '2px' }}>
                          Longitude (°W)
                        </span>
                        <input
                          type="number"
                          step="0.0001"
                          value={editLng}
                          onChange={(e) => handleCoordinateChange(editLat, e.target.value)}
                          placeholder="e.g. -80.9900"
                          className="w-full px-2.5 py-1.5 text-xs font-mono rounded-lg border border-zinc-200 bg-white focus:border-zinc-400 focus:ring-2 focus:ring-zinc-900/5 p-input"
                          style={{ fontFamily: 'monospace', fontSize: '0.78rem', padding: '6px 8px', width: '100%' }}
                        />
                      </div>
                    </div>
                  </div>
                </div>

                {/* 4. Public Summary (Clean & Spacious) */}
                <div>
                  <label className="p-label" style={{ fontSize: '0.72rem', marginBottom: '4px', fontWeight: 600 }}>
                    Public Summary
                  </label>
                  <textarea
                    rows={4}
                    value={editPublicSummary}
                    onChange={(e) => setEditPublicSummary(e.target.value)}
                    className="p-textarea"
                    style={{ minHeight: '85px', fontSize: '0.78rem', padding: '8px 10px', lineHeight: 1.45 }}
                    placeholder="Brief description visible on the public map popup..."
                  />
                </div>

                {/* 5. Collapsible Internal Notes Toggle */}
                <div style={{ borderTop: '1px solid #F1F5F9', paddingTop: '8px' }}>
                  <button
                    type="button"
                    onClick={() => setShowPrivateNotes(!showPrivateNotes)}
                    style={{
                      background: 'transparent',
                      border: 'none',
                      color: '#64748B',
                      fontSize: '0.72rem',
                      fontWeight: 600,
                      cursor: 'pointer',
                      display: 'flex',
                      alignItems: 'center',
                      gap: '4px',
                      padding: '2px 0'
                    }}
                  >
                    <span>{showPrivateNotes ? '[-] Hide Internal Notes' : '[+] Internal Private Notes'}</span>
                    {editPrivateDetails && !showPrivateNotes && (
                      <span style={{ width: '5px', height: '5px', borderRadius: '50%', background: '#3B82F6' }} />
                    )}
                  </button>

                  {showPrivateNotes && (
                    <div style={{ marginTop: '6px' }}>
                      <textarea
                        rows={2}
                        value={editPrivateDetails}
                        onChange={(e) => setEditPrivateDetails(e.target.value)}
                        className="p-textarea"
                        style={{ minHeight: '65px', fontSize: '0.76rem', padding: '6px 8px' }}
                        placeholder="Confidential tenure permits, flight notes, assay targets..."
                      />
                    </div>
                  )}
                </div>
              </div>

              {/* Bottom Action Buttons */}
              <div style={{ display: 'flex', flexDirection: 'column', gap: '6px', paddingTop: '10px', borderTop: '1px solid #E2E8F0' }}>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '6px' }}>
                  <button type="button" onClick={() => setEntryModal({ project: selectedPinProject })} className="p-btn p-btn-secondary" style={{ fontSize: '0.76rem', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '6px' }}>
                    <Pencil size={11} /> Edit Details
                  </button>
                  <button type="button" onClick={() => setDeleteTarget(selectedPinProject)} className="p-btn p-btn-secondary" style={{ fontSize: '0.76rem', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '6px', color: '#B91C1C' }}>
                    <Trash2 size={11} /> Delete
                  </button>
                </div>

                <button
                  type="button"
                  onClick={handleSavePinInfo}
                  className="p-btn p-btn-primary"
                  style={{ width: '100%', padding: '8px 12px', fontSize: '0.8rem', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '6px' }}
                >
                  <Save size={13} /> Save Pin Changes
                </button>

                {selectedPinProject.show_on_map ? (
                  <button
                    type="button"
                    onClick={() => {
                      toggleProjectMapVisibility(selectedPinProject.id);
                      showToast(`Removed "${selectedPinProject.title}" from public map.`);
                      setSelectedPinProject(null);
                    }}
                    className="p-btn p-btn-secondary"
                    style={{ width: '100%', padding: '7px 12px', fontSize: '0.76rem', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '6px', color: '#64748B' }}
                  >
                    <EyeOff size={11} /> Hide from Map
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => handlePinToMap(selectedPinProject)}
                    className="p-btn p-btn-secondary"
                    style={{ width: '100%', padding: '7px 12px', fontSize: '0.78rem', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '6px' }}
                  >
                    <Plus size={12} /> Convert to Active Pin
                  </button>
                )}
              </div>
            </div>
          ) : (
            /* ----------------------------------------------------
               PROJECT LIST (Active on Map vs. Available to Add)
               ---------------------------------------------------- */
            <>
              {/* Top Tab Switcher */}
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', background: '#F1F5F9', padding: '3px', borderRadius: '10px' }}>
                <button
                  onClick={() => setActiveTab('active')}
                  style={{
                    border: 'none',
                    background: activeTab === 'active' ? '#FFFFFF' : 'transparent',
                    color: activeTab === 'active' ? '#18181B' : '#64748B',
                    fontWeight: activeTab === 'active' ? 600 : 500,
                    fontSize: '0.8rem',
                    padding: '8px 10px',
                    borderRadius: '8px',
                    cursor: 'pointer',
                    boxShadow: activeTab === 'active' ? '0 1px 2px rgba(0,0,0,0.04)' : 'none',
                    transition: 'all 0.15s ease',
                  }}
                >
                  Active on Map ({mappedProjects.length})
                </button>
                <button
                  onClick={() => setActiveTab('available')}
                  style={{
                    border: 'none',
                    background: activeTab === 'available' ? '#FFFFFF' : 'transparent',
                    color: activeTab === 'available' ? '#18181B' : '#64748B',
                    fontWeight: activeTab === 'available' ? 600 : 500,
                    fontSize: '0.8rem',
                    padding: '8px 10px',
                    borderRadius: '8px',
                    cursor: 'pointer',
                    boxShadow: activeTab === 'available' ? '0 1px 2px rgba(0,0,0,0.04)' : 'none',
                    transition: 'all 0.15s ease',
                  }}
                >
                  Available to Add ({availableProjects.length})
                </button>
              </div>

              {/* List Items Inside Pin Directory */}
              <div style={{ flex: 1, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: '8px', paddingRight: '4px' }}>
                {activeTab === 'active' ? (
                  mappedProjects.length === 0 ? (
                    <div style={{ textAlign: 'center', padding: '40px 16px', color: '#94A3B8', fontSize: '0.82rem' }}>
                      No active projects currently displayed on the map. Switch to "Available to Add" to pin one.
                    </div>
                  ) : (
                    mappedProjects.map((p) => {
                      const assignedCategory = p.categoryId || p.sector;
                      const dotColor = getCategoryColor(assignedCategory);
                      return (
                        <div
                          key={p.id}
                          onClick={() => handleSelectPin(p)}
                          style={{
                            padding: '12px 14px',
                            borderRadius: '12px',
                            border: '1px solid #E2E8F0',
                            background: '#FFFFFF',
                            cursor: 'pointer',
                            transition: 'all 0.15s ease',
                            boxShadow: '0 1px 2px rgba(0,0,0,0.02)',
                            display: 'flex',
                            flexDirection: 'column',
                            gap: '6px'
                          }}
                        >
                          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px' }}>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', minWidth: 0 }}>
                              <span style={{ width: '8px', height: '8px', borderRadius: '50%', background: dotColor, flexShrink: 0 }} />
                              <span style={{ fontWeight: 600, fontSize: '0.86rem', color: '#18181B', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                                {p.title}
                              </span>
                              {p.status === 'archived' && (
                                <span 
                                  style={{ 
                                    fontSize: '0.65rem', 
                                    padding: '1px 6px', 
                                    borderRadius: '4px', 
                                    background: '#F4F4F5', 
                                    color: '#71717A', 
                                    fontWeight: 600, 
                                    letterSpacing: '0.02em',
                                    border: '1px solid #E4E4E7',
                                    flexShrink: 0
                                  }}
                                >
                                  Archived
                                </span>
                              )}
                            </div>
                            
                            {/* STRICT ACTION: HIDE ONLY */}
                            <button
                              onClick={(e) => {
                                e.stopPropagation();
                                toggleProjectMapVisibility(p.id);
                                showToast(`Removed "${p.title}" from public map.`);
                                if (selectedPinProject?.id === p.id) setSelectedPinProject(null);
                              }}
                              className="p-btn p-btn-secondary p-btn-sm"
                              style={{ borderRadius: '9999px', padding: '3px 10px', fontSize: '0.72rem', flexShrink: 0 }}
                              title="Hide pin from public visitors"
                            >
                              Hide
                            </button>
                          </div>

                          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '0.74rem', color: '#64748B' }}>
                            <span style={{ display: 'flex', alignItems: 'center', gap: '3px' }}>
                              <MapPin size={11} style={{ color: '#94A3B8' }} /> {p.location}
                            </span>
                            <span>·</span>
                            <span style={{ fontFamily: 'monospace' }}>{p.lat.toFixed(2)}°, {p.lng.toFixed(2)}°</span>
                          </div>
                        </div>
                      );
                    })
                  )
                ) : (
                  availableProjects.length === 0 ? (
                    <div style={{ textAlign: 'center', padding: '40px 16px', color: '#94A3B8', fontSize: '0.82rem' }}>
                      All projects are already placed on the map.
                    </div>
                  ) : (
                    availableProjects.map((p) => {
                      const assignedCategory = p.categoryId || p.sector;
                      const dotColor = getCategoryColor(assignedCategory);
                      return (
                        <div
                          key={p.id}
                          onClick={() => handleSelectPin(p)}
                          style={{
                            padding: '12px 14px',
                            borderRadius: '12px',
                            border: '1px solid #E2E8F0',
                            background: '#FFFFFF',
                            cursor: 'pointer',
                            transition: 'all 0.15s ease',
                            boxShadow: '0 1px 2px rgba(0,0,0,0.02)',
                            display: 'flex',
                            flexDirection: 'column',
                            gap: '6px'
                          }}
                        >
                          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px' }}>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', minWidth: 0 }}>
                              <span style={{ width: '8px', height: '8px', borderRadius: '50%', background: dotColor, flexShrink: 0 }} />
                              <span style={{ fontWeight: 600, fontSize: '0.86rem', color: '#18181B', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                                {p.title}
                              </span>
                              {p.status === 'archived' && (
                                <span 
                                  style={{ 
                                    fontSize: '0.65rem', 
                                    padding: '1px 6px', 
                                    borderRadius: '4px', 
                                    background: '#F4F4F5', 
                                    color: '#71717A', 
                                    fontWeight: 600, 
                                    letterSpacing: '0.02em',
                                    border: '1px solid #E4E4E7',
                                    flexShrink: 0
                                  }}
                                >
                                  Archived
                                </span>
                              )}
                            </div>

                            {/* STRICT ACTION: PIN ONLY */}
                            <button
                              onClick={(e) => {
                                e.stopPropagation();
                                toggleProjectMapVisibility(p.id);
                                showToast(`Pinned "${p.title}" to public map.`);
                                handleSelectPin({ ...p, show_on_map: true });
                                setActiveTab('active');
                              }}
                              className="p-btn p-btn-primary p-btn-sm"
                              style={{ borderRadius: '9999px', padding: '3px 12px', fontSize: '0.72rem', flexShrink: 0 }}
                              title="Activate pin on public map"
                            >
                              Pin
                            </button>
                          </div>

                          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '0.74rem', color: '#64748B' }}>
                            <span style={{ display: 'flex', alignItems: 'center', gap: '3px' }}>
                              <MapPin size={11} style={{ color: '#94A3B8' }} /> {p.location}
                            </span>
                            <span>·</span>
                            <span style={{ textTransform: 'capitalize' }}>{getCategoryName(p.categoryId || p.sector)}</span>
                          </div>
                        </div>
                      );
                    })
                  )
                )}
              </div>
            </>
          )}

        </div>

        {/* ========================================================
            COLUMN 2: Main Area: OpenLayers Canvas with Floating Controls
           ======================================================== */}
        <div 
          style={{ 
            position: 'relative', 
            height: '650px', 
            borderRadius: '16px', 
            border: '1px solid rgba(226, 232, 240, 0.85)', 
            overflow: 'hidden', 
            boxShadow: '0 1px 3px rgba(0, 0, 0, 0.03)', 
            background: '#0B0F19' 
          }}
        >
          {/* 1.2 Clean Minimal Micro-Pill in Top-Left Corner */}
          <div 
            className="absolute top-4 left-4 z-10 backdrop-blur-md bg-white/90 border border-zinc-200/80 rounded-full px-3 py-1 text-xs font-medium text-zinc-600 shadow-xs"
            style={{
              position: 'absolute',
              top: '16px',
              left: '16px',
              zIndex: 20,
              backdropFilter: 'blur(12px)',
              WebkitBackdropFilter: 'blur(12px)',
              backgroundColor: 'rgba(255, 255, 255, 0.92)',
              border: '1px solid rgba(226, 232, 240, 0.85)',
              borderRadius: '9999px',
              padding: '4px 12px',
              fontSize: '0.75rem',
              fontWeight: 500,
              color: '#3F3F46',
              boxShadow: '0 1px 3px rgba(0, 0, 0, 0.05)',
              display: 'inline-flex',
              alignItems: 'center',
              gap: '6px'
            }}
          >
            <span style={{ width: '6px', height: '6px', borderRadius: '50%', background: '#10B981', display: 'inline-block' }} />
            <span>{mappedProjects.length} Pin{mappedProjects.length === 1 ? '' : 's'} on Map</span>
          </div>

          {/* OpenLayers Map Canvas */}
          <div ref={mapRef} style={{ width: '100%', height: '100%' }} />

          {/* Dynamic Bottom Floating Legend Pill */}
          {(() => {
            // Find categories currently visible on map
            const visibleCatIds = new Set(
              mappedProjects.map(p => getCategoryById(p.categoryId || p.sector).id)
            );
            const activeCategoriesOnMap = categories.filter(c => visibleCatIds.has(c.id));

            if (activeCategoriesOnMap.length === 0) return null;

            return (
              <div 
                style={{ 
                  position: 'absolute', 
                  bottom: '16px', 
                  left: '16px', 
                  zIndex: 25, 
                  backdropFilter: 'blur(12px)', 
                  WebkitBackdropFilter: 'blur(12px)', 
                  background: 'rgba(255, 255, 255, 0.92)', 
                  border: '1px solid rgba(226, 232, 240, 0.85)', 
                  borderRadius: '9999px', 
                  padding: '6px 16px', 
                  fontSize: '0.74rem', 
                  boxShadow: '0 2px 8px rgba(0,0,0,0.06)', 
                  display: 'flex', 
                  alignItems: 'center', 
                  gap: '14px',
                  flexWrap: 'wrap'
                }}
              >
                {activeCategoriesOnMap.map((cat) => (
                  <div key={cat.id} style={{ display: 'flex', alignItems: 'center', gap: '6px', color: '#334155', fontWeight: 500 }}>
                    <span style={{ width: '8px', height: '8px', borderRadius: '50%', background: cat.color }} />
                    <span>{cat.name}</span>
                  </div>
                ))}
              </div>
            );
          })()}
        </div>

      </div>

      {/* Optional Geocoding Placement Modal (accessible via "Search Place" in left panel) */}
      {placementModalProject && (
        <PinPlacementModal
          isOpen={Boolean(placementModalProject)}
          onClose={() => setPlacementModalProject(null)}
          project={{
            ...placementModalProject,
            lat: parseFloat(editLat),
            lng: parseFloat(editLng),
            sector: editSector,
            categoryId: editSector,
            pin_color: getCategoryColor(editSector),
            public_summary: editPublicSummary,
          }}
          onConfirm={(updatedData) => {
            setEditLat(updatedData.lat.toFixed(4));
            setEditLng(updatedData.lng.toFixed(4));
            if (updatedData.sector) setEditSector(updatedData.sector);
            setEditPublicSummary(updatedData.public_summary);
            setPlacementModalProject(null);
            showToast(`Updated coordinates from address search: ${updatedData.lat.toFixed(4)}°, ${updatedData.lng.toFixed(4)}°`);
          }}
          confirmLabel="Apply Placement"
          title="Search Location / Coordinates"
        />
      )}

      {/* Category Manager Modal */}
      {isCategoryModalOpen && (
        <CategoryManagerModal
          isOpen={isCategoryModalOpen}
          onClose={() => setIsCategoryModalOpen(false)}
          projects={projects}
        />
      )}

      {entryModal && (
        <MapEntryModal project={entryModal.project} onSave={handleSaveEntry} onClose={() => setEntryModal(null)} />
      )}

      {deleteTarget && (
        <div className="p-modal-backdrop" onClick={() => setDeleteTarget(null)}>
          <div className="p-modal" style={{ maxWidth: '420px' }} onClick={(e) => e.stopPropagation()}>
            <div className="p-modal-header"><h3 style={{ fontSize: '1rem', fontWeight: 700 }}>Delete map entry?</h3></div>
            <div className="p-modal-body" style={{ fontSize: '0.84rem', color: '#52525B' }}>
              &ldquo;{deleteTarget.title}&rdquo; will be removed from the map and the database. This cannot be undone.
              To keep it but remove it from the public map, use <strong>Hide from Map</strong> instead.
            </div>
            <div className="p-modal-footer">
              <button type="button" onClick={() => setDeleteTarget(null)} className="p-btn p-btn-secondary">Cancel</button>
              <button type="button" onClick={handleConfirmDelete} className="p-btn p-btn-primary" style={{ background: '#B91C1C', borderColor: '#B91C1C' }}>Delete</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
