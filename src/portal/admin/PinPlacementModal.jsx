import React, { useState, useEffect, useRef } from 'react';
import { useCategories } from '../../context/CategoryContext';
import { createTechnicalDarkTileLayer } from '../../utils/mapTileProvider';
import { 
  Search, 
  MapPin, 
  X, 
  Crosshair, 
  Check, 
  Loader2, 
  CheckCircle2, 
  AlertCircle,
  HelpCircle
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

export default function PinPlacementModal({
  isOpen,
  onClose,
  project,
  onConfirm,
  confirmLabel = 'Confirm & Place on Map',
  title = 'Add to Map / Set Coordinates'
}) {
  if (!isOpen || !project) return null;

  const { categories, getCategoryById, getCategoryColor, getCategoryName } = useCategories();

  // Initial values
  const currentCategory = project.categoryId || project.sector || categories[0]?.id || 'cat_mining';
  const defaultSectorColor = getCategoryColor(currentCategory);
  const initialLat = project.lat !== undefined && project.lat !== null ? Number(project.lat) : 46.49;
  const initialLng = project.lng !== undefined && project.lng !== null ? Number(project.lng) : -80.99;

  // Form State
  const [selectedCategory, setSelectedCategory] = useState(currentCategory);
  const [locationName, setLocationName] = useState(project.location || '');
  const [searchQuery, setSearchQuery] = useState(project.location || '');
  const [lat, setLat] = useState(initialLat.toFixed(4));
  const [lng, setLng] = useState(initialLng.toFixed(4));
  const [pinColor, setPinColor] = useState(defaultSectorColor);
  const [publicSummary, setPublicSummary] = useState(project.public_summary || '');

  // Geocoding Search State
  const [searchResults, setSearchResults] = useState([]);
  const [isSearching, setIsSearching] = useState(false);
  const [showDropdown, setShowDropdown] = useState(false);
  const [searchError, setSearchError] = useState('');

  // Map & OL refs
  const mapElementRef = useRef(null);
  const mapInstanceRef = useRef(null);
  const vectorSourceRef = useRef(null);
  const pinFeatureRef = useRef(null);
  const dropdownRef = useRef(null);

  // Helper to build pin style
  const makePinStyle = (color) => {
    return new Style({
      image: new Circle({
        radius: 9,
        fill: new Fill({ color: color + 'ff' }),
        stroke: new Stroke({
          color: '#FFFFFF',
          width: 2.5,
        }),
      }),
    });
  };

  // Close dropdown on outside click
  useEffect(() => {
    const handleOutsideClick = (e) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target)) {
        setShowDropdown(false);
      }
    };
    document.addEventListener('mousedown', handleOutsideClick);
    return () => document.removeEventListener('mousedown', handleOutsideClick);
  }, []);

  // 1. Initialize OpenLayers Map when modal opens
  useEffect(() => {
    if (!mapElementRef.current) return;

    const initialCoord = [parseFloat(lng) || -80.99, parseFloat(lat) || 46.49];
    const initialMercator = fromLonLat(initialCoord);

    const pinFeature = new Feature({
      geometry: new Point(initialMercator),
    });
    pinFeature.setStyle(makePinStyle(pinColor));
    pinFeatureRef.current = pinFeature;

    const vectorSource = new VectorSource({
      features: [pinFeature],
    });
    vectorSourceRef.current = vectorSource;

    const vectorLayer = new VectorLayer({
      source: vectorSource,
      zIndex: 10,
    });

    const tileLayer = createTechnicalDarkTileLayer();

    const map = new Map({
      target: mapElementRef.current,
      layers: [tileLayer, vectorLayer],
      view: new View({
        center: initialMercator,
        zoom: 8.5,
        minZoom: 3,
        maxZoom: 16,
      }),
    });

    // Translation Interaction for Draggable Pin
    const translate = new Translate({
      layers: [vectorLayer],
    });

    translate.on('translateend', (evt) => {
      const feat = evt.features.getArray()[0];
      if (feat) {
        const geom = feat.getGeometry();
        const coords = toLonLat(geom.getCoordinates());
        const newLng = parseFloat(coords[0].toFixed(4));
        const newLat = parseFloat(coords[1].toFixed(4));
        setLat(newLat.toFixed(4));
        setLng(newLng.toFixed(4));
      }
    });

    map.addInteraction(translate);

    // Click anywhere on map to reposition pin & update inputs
    map.on('click', (evt) => {
      const coords = toLonLat(evt.coordinate);
      const clickedLng = parseFloat(coords[0].toFixed(4));
      const clickedLat = parseFloat(coords[1].toFixed(4));

      setLat(clickedLat.toFixed(4));
      setLng(clickedLng.toFixed(4));

      if (pinFeatureRef.current) {
        pinFeatureRef.current.setGeometry(new Point(fromLonLat([clickedLng, clickedLat])));
      }
    });

    // Cursor styling
    map.on('pointermove', (e) => {
      const hit = map.hasFeatureAtPixel(e.pixel);
      map.getTargetElement().style.cursor = hit ? 'grab' : 'crosshair';
    });

    mapInstanceRef.current = map;

    // Trigger updateSize shortly after mount to accommodate modal rendering
    const timer = setTimeout(() => {
      map.updateSize();
    }, 80);

    return () => {
      clearTimeout(timer);
      map.setTarget(null);
      mapInstanceRef.current = null;
      pinFeatureRef.current = null;
      vectorSourceRef.current = null;
    };
  }, []);

  // Update pin color dynamically when color state changes
  useEffect(() => {
    if (pinFeatureRef.current) {
      pinFeatureRef.current.setStyle(makePinStyle(pinColor));
    }
  }, [pinColor]);

  // Synchronize pin and map view when lat/lng inputs change manually
  const updateMapFromCoords = (newLatStr, newLngStr) => {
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
      const mercator = fromLonLat([lngNum, latNum]);
      if (pinFeatureRef.current) {
        pinFeatureRef.current.setGeometry(new Point(mercator));
      }
      if (mapInstanceRef.current) {
        mapInstanceRef.current.getView().animate({
          center: mercator,
          duration: 300,
        });
      }
    }
  };

  const handleLatChange = (e) => {
    const val = e.target.value;
    setLat(val);
    updateMapFromCoords(val, lng);
  };

  const handleLngChange = (e) => {
    const val = e.target.value;
    setLng(val);
    updateMapFromCoords(lat, val);
  };

  // 2. OpenStreetMap Nominatim Geocoding Search
  const performGeocoding = async (queryStr) => {
    if (!queryStr || queryStr.trim().length < 2) {
      setSearchResults([]);
      setIsSearching(false);
      return;
    }

    setIsSearching(true);
    setSearchError('');
    try {
      const url = `https://nominatim.openstreetmap.org/search?format=json&q=${encodeURIComponent(
        queryStr.trim()
      )}&limit=5`;
      const res = await fetch(url, {
        headers: {
          'Accept-Language': 'en',
        },
      });
      if (!res.ok) throw new Error('Search request failed');
      const data = await res.json();
      setSearchResults(data || []);
      setShowDropdown(true);
    } catch (err) {
      if (err.name !== 'AbortError') {
        setSearchError('Unable to fetch locations. You can enter coordinates manually.');
      }
    } finally {
      setIsSearching(false);
    }
  };

  useEffect(() => {
    if (!searchQuery || searchQuery.trim().length < 2) {
      setSearchResults([]);
      setIsSearching(false);
      return;
    }

    const timeoutId = setTimeout(() => {
      performGeocoding(searchQuery);
    }, 380);

    return () => clearTimeout(timeoutId);
  }, [searchQuery]);

  const handleSearchKeyDown = (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      if (searchResults.length > 0) {
        handleSelectLocation(searchResults[0]);
      } else {
        performGeocoding(searchQuery);
      }
    } else if (e.key === 'Escape') {
      setShowDropdown(false);
    }
  };

  const handleSelectLocation = (item) => {
    const selectedLat = parseFloat(parseFloat(item.lat).toFixed(4));
    const selectedLng = parseFloat(parseFloat(item.lon).toFixed(4));

    // Formulate a concise clean location name
    const parts = item.display_name.split(',');
    const conciseName = parts.length > 2 
      ? `${parts[0].trim()}, ${parts[1].trim()}` 
      : item.display_name;

    setLocationName(conciseName);
    setSearchQuery(conciseName);
    setLat(selectedLat.toFixed(4));
    setLng(selectedLng.toFixed(4));
    setShowDropdown(false);

    // Pan map to new location
    if (mapInstanceRef.current && pinFeatureRef.current) {
      const mercator = fromLonLat([selectedLng, selectedLat]);
      pinFeatureRef.current.setGeometry(new Point(mercator));
      mapInstanceRef.current.getView().animate({
        center: mercator,
        zoom: 9.5,
        duration: 500,
      });
    }
  };

  const handleConfirm = (e) => {
    e.preventDefault();
    const finalLat = parseFloat(lat);
    const finalLng = parseFloat(lng);

    if (isNaN(finalLat) || isNaN(finalLng)) {
      alert('Please provide valid numerical coordinates.');
      return;
    }

    onConfirm({
      location: locationName.trim() || searchQuery.trim() || project.location || 'Custom Location',
      lat: finalLat,
      lng: finalLng,
      sector: selectedCategory,
      categoryId: selectedCategory,
      pin_color: getCategoryColor(selectedCategory),
      public_summary: publicSummary,
    });
  };

  return (
    <div className="p-modal-backdrop" onClick={onClose} style={{ zIndex: 60 }}>
      <div 
        className="p-modal" 
        style={{ 
          maxWidth: '680px', 
          width: '94%',
          maxHeight: '92vh',
          display: 'flex',
          flexDirection: 'column',
          borderRadius: '16px',
          boxShadow: '0 20px 35px -10px rgba(0, 0, 0, 0.15), 0 1px 3px rgba(0,0,0,0.05)',
          overflow: 'hidden'
        }} 
        onClick={(e) => e.stopPropagation()}
      >
        {/* Modal Header */}
        <div className="p-modal-header" style={{ padding: '16px 20px', borderBottom: '1px solid rgba(226, 232, 240, 0.85)' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <div style={{ width: '32px', height: '32px', borderRadius: '8px', background: '#F1F5F9', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#0F172A' }}>
              <MapPin size={16} />
            </div>
            <div>
              <h3 style={{ fontSize: '1rem', fontWeight: 600, color: '#0F172A', margin: 0 }}>
                {title}
              </h3>
              <p style={{ fontSize: '0.74rem', color: '#64748B', margin: 0 }}>
                Position project <strong style={{ color: '#0F172A' }}>{project.title}</strong> using search, manual coordinates, or map click
              </p>
            </div>
          </div>
          <button 
            type="button" 
            onClick={onClose} 
            className="p-btn p-btn-secondary p-btn-sm"
            style={{ padding: '4px 8px', borderRadius: '6px' }}
          >
            <X size={14} />
          </button>
        </div>

        {/* Modal Body */}
        <form onSubmit={handleConfirm} style={{ display: 'flex', flexDirection: 'column', overflowY: 'auto', flex: 1 }}>
          <div className="p-modal-body" style={{ padding: '18px 20px', display: 'flex', flexDirection: 'column', gap: '16px' }}>
            
            {/* ========================================================
                SECTION 1: TOP - Location Search & Manual Coordinates
               ======================================================== */}
            <div style={{ display: 'grid', gridTemplateColumns: '1.4fr 1fr 1fr', gap: '12px', alignItems: 'start' }}>
              
              {/* A. Location Search Input with Suggestions */}
              <div style={{ position: 'relative' }} ref={dropdownRef}>
                <label className="p-label" style={{ fontSize: '0.74rem', marginBottom: '5px' }}>
                  Location Search (Geocoding)
                </label>
                <div style={{ position: 'relative' }}>
                  <span style={{ position: 'absolute', left: '10px', top: '50%', transform: 'translateY(-50%)', color: '#94A3B8', pointerEvents: 'none', display: 'flex' }}>
                    {isSearching ? <Loader2 size={14} className="portal-spin" /> : <Search size={14} />}
                  </span>
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => {
                      setSearchQuery(e.target.value);
                      setLocationName(e.target.value);
                      setShowDropdown(true);
                    }}
                    onFocus={() => {
                      if (searchResults.length > 0) setShowDropdown(true);
                    }}
                    onKeyDown={handleSearchKeyDown}
                    placeholder="e.g. Timmins, Sudbury, Val-d'Or"
                    className="p-input"
                    style={{ paddingLeft: '32px', paddingRight: searchQuery ? '28px' : '10px', fontSize: '0.82rem' }}
                  />
                  {searchQuery && (
                    <button
                      type="button"
                      onClick={() => {
                        setSearchQuery('');
                        setLocationName('');
                        setSearchResults([]);
                      }}
                      style={{ position: 'absolute', right: '8px', top: '50%', transform: 'translateY(-50%)', background: 'none', border: 'none', color: '#94A3B8', cursor: 'pointer', padding: '2px', display: 'flex' }}
                    >
                      <X size={13} />
                    </button>
                  )}
                </div>

                {/* Dropdown Suggestions */}
                {showDropdown && searchResults.length > 0 && (
                  <div
                    style={{
                      position: 'absolute',
                      top: '100%',
                      left: 0,
                      right: 0,
                      marginTop: '4px',
                      background: '#FFFFFF',
                      border: '1px solid #E2E8F0',
                      borderRadius: '10px',
                      boxShadow: '0 8px 20px rgba(0, 0, 0, 0.1)',
                      zIndex: 80,
                      maxHeight: '210px',
                      overflowY: 'auto',
                    }}
                  >
                    {searchResults.map((item) => (
                      <div
                        key={item.place_id}
                        onClick={() => handleSelectLocation(item)}
                        style={{
                          padding: '8px 12px',
                          cursor: 'pointer',
                          borderBottom: '1px solid #F1F5F9',
                          fontSize: '0.78rem',
                          color: '#1E293B',
                          display: 'flex',
                          alignItems: 'flex-start',
                          gap: '8px',
                          transition: 'background 0.1s ease',
                        }}
                        onMouseEnter={(e) => (e.currentTarget.style.background = '#F8FAFC')}
                        onMouseLeave={(e) => (e.currentTarget.style.background = '#FFFFFF')}
                      >
                        <MapPin size={13} style={{ color: '#64748B', flexShrink: 0, marginTop: '2px' }} />
                        <div style={{ flex: 1, minWidth: 0 }}>
                          <div style={{ fontWeight: 600, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                            {item.display_name.split(',')[0]}
                          </div>
                          <div style={{ fontSize: '0.7rem', color: '#64748B', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                            {item.display_name}
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* B. Manual Latitude Input */}
              <div>
                <label className="p-label" style={{ fontSize: '0.74rem', marginBottom: '5px' }}>
                  Latitude (°N)
                </label>
                <input
                  type="number"
                  step="0.0001"
                  value={lat}
                  onChange={handleLatChange}
                  className="p-input"
                  placeholder="46.4900"
                  style={{ fontFamily: 'monospace', fontSize: '0.82rem' }}
                />
              </div>

              {/* C. Manual Longitude Input */}
              <div>
                <label className="p-label" style={{ fontSize: '0.74rem', marginBottom: '5px' }}>
                  Longitude (°W)
                </label>
                <input
                  type="number"
                  step="0.0001"
                  value={lng}
                  onChange={handleLngChange}
                  className="p-input"
                  placeholder="-80.9900"
                  style={{ fontFamily: 'monospace', fontSize: '0.82rem' }}
                />
              </div>
            </div>

            {searchError && (
              <div style={{ fontSize: '0.72rem', color: '#DC2626', display: 'flex', alignItems: 'center', gap: '4px' }}>
                <AlertCircle size={12} /> {searchError}
              </div>
            )}

            {/* ========================================================
                SECTION 2: MIDDLE - Interactive OpenLayers Map (h-[320px])
               ======================================================== */}
            <div>
              <div
                style={{
                  position: 'relative',
                  height: '320px',
                  borderRadius: '12px',
                  border: '1px solid #E2E8F0',
                  overflow: 'hidden',
                  background: '#0B0F19',
                  boxShadow: '0 1px 3px rgba(0,0,0,0.03)',
                }}
              >
                {/* Map Canvas */}
                <div ref={mapElementRef} style={{ width: '100%', height: '100%' }} />

                {/* Helper Badge: Top Frosted Banner */}
                <div
                  style={{
                    position: 'absolute',
                    top: '12px',
                    left: '50%',
                    transform: 'translateX(-50%)',
                    zIndex: 25,
                    backdropFilter: 'blur(10px)',
                    WebkitBackdropFilter: 'blur(10px)',
                    background: 'rgba(255, 255, 255, 0.92)',
                    border: '1px solid rgba(226, 232, 240, 0.85)',
                    borderRadius: '9999px',
                    padding: '5px 14px',
                    boxShadow: '0 2px 6px rgba(0,0,0,0.08)',
                    fontSize: '0.72rem',
                    fontWeight: 500,
                    color: '#334155',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '6px',
                    pointerEvents: 'none',
                    whiteSpace: 'nowrap',
                  }}
                >
                  <Crosshair size={12} style={{ color: '#2563EB' }} />
                  <span>Click anywhere on the map or drag the pin to fine-tune placement</span>
                </div>

                {/* Active Coordinates Bottom Tag */}
                <div
                  style={{
                    position: 'absolute',
                    bottom: '12px',
                    right: '12px',
                    zIndex: 25,
                    backdropFilter: 'blur(10px)',
                    WebkitBackdropFilter: 'blur(10px)',
                    background: 'rgba(15, 23, 42, 0.85)',
                    color: '#F8FAFC',
                    border: '1px solid rgba(255, 255, 255, 0.1)',
                    borderRadius: '8px',
                    padding: '4px 10px',
                    fontSize: '0.7rem',
                    fontFamily: 'monospace',
                    letterSpacing: '0.02em',
                    pointerEvents: 'none',
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
                    <MapPin size={11} style={{ color: '#94A3B8' }} />
                    <span>{lat}° N, {Math.abs(lng)}° W</span>
                  </div>
                </div>
              </div>
            </div>

            {/* ========================================================
                SECTION 3: BOTTOM - Pin Color & Public Summary
               ======================================================== */}
            <div style={{ display: 'grid', gridTemplateColumns: '160px 1fr', gap: '14px', alignItems: 'start' }}>
              
              {/* Category-Driven Pin Color */}
              <div>
                <label className="p-label" style={{ fontSize: '0.74rem', marginBottom: '5px' }}>
                  Project Category / Sector
                </label>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <span
                    style={{
                      width: '14px',
                      height: '14px',
                      borderRadius: '50%',
                      background: getCategoryColor(selectedCategory),
                      boxShadow: `0 0 0 2px #FFFFFF, 0 0 0 3px ${getCategoryColor(selectedCategory)}80`,
                      flexShrink: 0,
                    }}
                  />
                  <select
                    value={selectedCategory}
                    onChange={(e) => {
                      const newCat = e.target.value;
                      setSelectedCategory(newCat);
                      const newColor = getCategoryColor(newCat);
                      setPinColor(newColor);
                      if (pinFeatureRef.current) {
                        pinFeatureRef.current.setStyle(makePinStyle(newColor));
                      }
                    }}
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
                <div style={{ fontSize: '0.68rem', color: '#64748B', marginTop: '4px' }}>
                  Pin color is automatically assigned by category: <strong style={{ color: getCategoryColor(selectedCategory) }}>{getCategoryColor(selectedCategory).toUpperCase()}</strong>
                </div>
              </div>

              {/* Public Summary */}
              <div>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '5px' }}>
                  <label className="p-label" style={{ fontSize: '0.74rem', margin: 0 }}>
                    Public Summary (Shown on public map popup)
                  </label>
                  <span style={{ fontSize: '0.68rem', color: '#94A3B8' }}>Non-confidential</span>
                </div>
                <textarea
                  rows={3}
                  value={publicSummary}
                  onChange={(e) => setPublicSummary(e.target.value)}
                  placeholder="e.g. Ultra-high-resolution aeromagnetic survey over greenstone geological belt..."
                  className="p-textarea"
                  style={{ minHeight: '80px', fontSize: '0.8rem', padding: '8px 12px' }}
                />
              </div>

            </div>

          </div>

          {/* Modal Footer */}
          <div 
            className="p-modal-footer" 
            style={{ 
              padding: '14px 20px', 
              borderTop: '1px solid rgba(226, 232, 240, 0.85)', 
              background: '#F8FAFC',
              display: 'flex',
              justifyContent: 'flex-end',
              gap: '10px'
            }}
          >
            <button 
              type="button" 
              onClick={onClose} 
              className="p-btn p-btn-secondary"
              style={{ fontSize: '0.82rem', padding: '8px 16px' }}
            >
              Cancel
            </button>
            <button 
              type="submit" 
              className="p-btn p-btn-primary"
              style={{ fontSize: '0.82rem', padding: '8px 18px', display: 'flex', alignItems: 'center', gap: '6px' }}
            >
              <Check size={14} /> {confirmLabel}
            </button>
          </div>
        </form>

      </div>
    </div>
  );
}
