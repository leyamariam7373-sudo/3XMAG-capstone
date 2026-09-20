import React, { useState, useContext } from 'react';
import { AppContext } from '../context/AppContext';
import { MapPin, Info, Layers, Crosshair, ZoomIn, ZoomOut } from 'lucide-react';

const PROJECTS = [
  {
    id: 'proj-1',
    title: 'Red Lake Gold Aeromagnetics',
    category: 'mining',
    categoryLabel: 'Mining & Critical Minerals',
    location: 'Red Lake, ON, Canada',
    coords: { x: 42, y: 35 },
    metrics: { resolution: '0.1m', area: '1,200 ha', duration: '12 days' },
    summary: 'Identified key shear-zone magnetic anomalies beneath glacial till, guiding a subsequent multi-million dollar drill program.',
    challenge: 'High glacial till cover obscured surface geological expressions.',
    results: 'Mapped three previously unknown shear zones with high magnetic susceptibility.'
  },
  {
    id: 'proj-2',
    title: 'UAV signature mapping',
    category: 'defense',
    categoryLabel: 'Defense / Military',
    location: 'Nevada Test Range, NV, USA',
    coords: { x: 28, y: 55 },
    metrics: { sensors: '3x Overhauser', speed: '12 m/s', altitude: '5m AGL' },
    summary: 'High-resolution signature mapping of tactical vehicles to calibrate ground-based sensor arrays and train classification models.',
    challenge: 'Extreme high-temperature operation and strict airspace control constraints.',
    results: 'Created comprehensive magnetic signature library for five vehicle classes.'
  },
  {
    id: 'proj-3',
    title: 'Appalachian Canopy Analytics',
    category: 'environmental',
    categoryLabel: 'Environmental / Infrastructure',
    location: 'Monongahela Forest, WV, USA',
    coords: { x: 58, y: 50 },
    metrics: { multispectral: '5-band', points: '120 pts/m²', accuracy: '1.5cm' },
    summary: 'LiDAR and multispectral canopy analysis to evaluate tree species distribution and biomass density across challenging terrain.',
    challenge: 'Densely forested, steep mountainsides with limited GPS satellite visibility.',
    results: 'Delivered tree-level inventory and biomass estimation with over 95% classification accuracy.'
  },
  {
    id: 'proj-4',
    title: 'St. Lawrence Soil Moisture Grid',
    category: 'environmental',
    categoryLabel: 'Environmental / Infrastructure',
    location: 'St. Lawrence River, NY, USA',
    coords: { x: 62, y: 38 },
    metrics: { moistureUnits: 'vol %', depth: '0-10cm', spacing: '5m grid' },
    summary: 'High-resolution radiometric thermal imaging to map soil moisture variations for flood risk mitigation and runoff modeling.',
    challenge: 'Complex wetland vegetation cover interfering with traditional thermal sensors.',
    results: 'Created actionable soil moisture index maps highlighting active pooling zones.'
  },
  {
    id: 'proj-5',
    title: 'Sudbury Basin Exploration',
    category: 'mining',
    categoryLabel: 'Mining & Critical Minerals',
    location: 'Sudbury, ON, Canada',
    coords: { x: 50, y: 32 },
    metrics: { sensorType: 'Fluxgate', altitude: '8m', spacing: '25m lines' },
    summary: 'Low-altitude drone-borne magnetic profiling targeting nickel-copper-PGE sulfides under deep cover.',
    challenge: 'Strong electromagnetic interference from active mining power grids.',
    results: 'Filtered industrial noise to reveal a distinct 800m magnetic anomaly trend.'
  },
  {
    id: 'proj-6',
    title: 'MIT Drone Sensor Research',
    category: 'collaborations',
    categoryLabel: 'Special Collaborations',
    location: 'Boston, MA, USA',
    coords: { x: 68, y: 44 },
    metrics: { model: 'Quantum Magnetometer', drift: '<0.1nT/hr', weight: '450g' },
    summary: 'Joint development and field-testing of an experimental atomic-drift quantum magnetometer mounted on custom octocopters.',
    challenge: 'Minimizing motor electromagnetic signature interference on the experimental sensor.',
    results: 'Successfully demonstrated sub-nanotesla resolution in flight conditions.'
  },
  {
    id: 'proj-7',
    title: 'Yukon Permafrost Monitoring',
    category: 'collaborations',
    categoryLabel: 'Special Collaborations',
    location: 'Dawson City, YT, Canada',
    coords: { x: 18, y: 20 },
    metrics: { frequency: 'Bi-monthly', layers: 'Active & Permafrost', sensor: 'GPR' },
    summary: 'Multi-year ground-penetrating radar (GPR) drone surveys tracking seasonal active layer changes and subsidence rates.',
    challenge: 'Extremely cold temperatures limiting battery performance and sensor reliability.',
    results: 'Documented 14cm subsidence trend in high-risk infrastructure zones.'
  }
];

export default function InteractiveMap() {
  const { mapCategoryFilter, setMapCategoryFilter } = useContext(AppContext);
  const [selectedProject, setSelectedProject] = useState(null);
  const [showFilters, setShowFilters] = useState(true);

  const filteredProjects = mapCategoryFilter === 'all'
    ? PROJECTS
    : PROJECTS.filter(p => p.category === mapCategoryFilter);

  const handlePinClick = (proj) => {
    setSelectedProject(proj === selectedProject ? null : proj);
  };

  const getCategoryColor = (category) => {
    switch (category) {
      case 'mining': return '#3b82f6'; // Blue
      case 'defense': return '#ef4444'; // Red
      case 'environmental': return '#10b981'; // Emerald
      case 'collaborations': return '#f59e0b'; // Amber
      default: return '#3b82f6';
    }
  };

  return (
    <div className="interactive-map-component">
      <div className="map-header">
        <div>
          <h3 className="section-title-sm">Operational Footprint</h3>
          <p className="section-subtitle-sm">Explore interactive case studies across North America</p>
        </div>
        <div className="map-legend">
          <span className="legend-item"><span className="legend-dot mining"></span> Mining</span>
          <span className="legend-item"><span className="legend-dot defense"></span> Defense</span>
          <span className="legend-item"><span className="legend-dot environmental"></span> Environmental</span>
          <span className="legend-item"><span className="legend-dot collaborations"></span> Collaborations</span>
        </div>
      </div>

      <div className="map-layout">
        {/* Map Container */}
        <div className="map-container-wrapper">
          {/* Controls Overlay */}
          <div className="map-controls">
            <button 
              onClick={() => setMapCategoryFilter('all')} 
              className={`map-control-btn ${mapCategoryFilter === 'all' ? 'active' : ''}`}
            >
              All Projects
            </button>
            <button 
              onClick={() => setMapCategoryFilter('mining')} 
              className={`map-control-btn ${mapCategoryFilter === 'mining' ? 'active' : ''}`}
            >
              Mining
            </button>
            <button 
              onClick={() => setMapCategoryFilter('defense')} 
              className={`map-control-btn ${mapCategoryFilter === 'defense' ? 'active' : ''}`}
            >
              Defense
            </button>
            <button 
              onClick={() => setMapCategoryFilter('environmental')} 
              className={`map-control-btn ${mapCategoryFilter === 'environmental' ? 'active' : ''}`}
            >
              Environmental
            </button>
            <button 
              onClick={() => setMapCategoryFilter('collaborations')} 
              className={`map-control-btn ${mapCategoryFilter === 'collaborations' ? 'active' : ''}`}
            >
              Collaborations
            </button>
          </div>

          <div className="map-svg-container">
            {/* Background SVG Grid Pattern representing map */}
            <svg viewBox="0 0 100 80" className="map-svg" xmlns="http://www.w3.org/2000/svg">
              <defs>
                <pattern id="grid" width="4" height="4" patternUnits="userSpaceOnUse">
                  <path d="M 4 0 L 0 0 0 4" fill="none" stroke="rgba(255, 255, 255, 0.05)" strokeWidth="0.2"/>
                </pattern>
              </defs>
              
              {/* Real map background image */}
              <image 
                href="/map_background.png" 
                x="0" 
                y="0" 
                width="100" 
                height="80" 
                preserveAspectRatio="none"
                opacity="0.75"
              />

              {/* Grid Background */}
              <rect width="100" height="80" fill="url(#grid)" />
              
              {/* Stylized Continent Borders (North America Outline) */}
              <path 
                d="M 15 10 L 40 5 L 60 8 L 75 15 L 85 30 L 78 45 L 68 55 L 60 75 L 56 75 L 50 60 L 38 52 L 25 45 L 18 35 L 12 25 Z" 
                fill="rgba(255, 255, 255, 0.01)" 
                stroke="rgba(255, 255, 255, 0.15)" 
                strokeWidth="0.5"
                strokeDasharray="1 1"
              />

              {/* Decorative Tech Elements */}
              <circle cx="50" cy="40" r="30" fill="none" stroke="rgba(59, 130, 246, 0.03)" strokeWidth="0.5" />
              <line x1="50" y1="0" x2="50" y2="80" stroke="rgba(255, 255, 255, 0.03)" strokeWidth="0.3" />
              <line x1="0" y1="40" x2="100" y2="40" stroke="rgba(255, 255, 255, 0.03)" strokeWidth="0.3" />

              {/* Render Project Pins */}
              {filteredProjects.map((proj) => {
                const color = getCategoryColor(proj.category);
                const isSelected = selectedProject?.id === proj.id;
                return (
                  <g 
                    key={proj.id} 
                    className="map-pin-g" 
                    onClick={() => handlePinClick(proj)}
                    style={{ cursor: 'pointer' }}
                  >
                    {/* Animated Pulsing Ring */}
                    <circle 
                      cx={proj.coords.x} 
                      cy={proj.coords.y} 
                      r={isSelected ? 4 : 2} 
                      fill="none" 
                      stroke={color} 
                      strokeWidth="0.4"
                      className="map-pin-pulse"
                    />
                    
                    {/* Inner Pin Dot */}
                    <circle 
                      cx={proj.coords.x} 
                      cy={proj.coords.y} 
                      r={isSelected ? 1.5 : 1} 
                      fill={color} 
                      stroke="#ffffff"
                      strokeWidth="0.2"
                    />

                    {/* Tooltip Label (Visible on hover or selection) */}
                    <text 
                      x={proj.coords.x} 
                      y={proj.coords.y - 3} 
                      textAnchor="middle" 
                      fill="#ffffff" 
                      fontSize="1.8" 
                      fontWeight="600"
                      className={`map-pin-text ${isSelected ? 'visible' : ''}`}
                    >
                      {proj.title}
                    </text>
                  </g>
                );
              })}
            </svg>
          </div>
        </div>

        {/* Project Detail Sidebar */}
        <div className="map-detail-sidebar">
          {selectedProject ? (
            <div className="sidebar-card animate-fade-in">
              <div className="sidebar-header">
                <span className={`project-badge ${selectedProject.category}`}>
                  {selectedProject.categoryLabel}
                </span>
                <span className="project-location">{selectedProject.location}</span>
              </div>
              <h4 className="project-title-large">{selectedProject.title}</h4>
              <p className="project-summary">{selectedProject.summary}</p>
              
              <div className="project-metrics-grid">
                {Object.entries(selectedProject.metrics).map(([key, value]) => (
                  <div key={key} className="metric-box">
                    <span className="metric-label">{key.replace(/([A-Z])/g, ' $1')}</span>
                    <span className="metric-value">{value}</span>
                  </div>
                ))}
              </div>

              <div className="project-details-split">
                <div>
                  <h5 className="sidebar-section-title">The Challenge</h5>
                  <p className="sidebar-detail-text">{selectedProject.challenge}</p>
                </div>
                <div>
                  <h5 className="sidebar-section-title">Our Solution & Results</h5>
                  <p className="sidebar-detail-text">{selectedProject.results}</p>
                </div>
              </div>
            </div>
          ) : (
            <div className="sidebar-placeholder">
              <Crosshair className="placeholder-icon animate-pulse" />
              <h4>Select a project marker</h4>
              <p>Click on any pulsing node on the map to load case study parameters, operational telemetry, and project results.</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
