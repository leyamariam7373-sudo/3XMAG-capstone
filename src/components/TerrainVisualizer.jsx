import React, { useState } from 'react';
import { Cpu, HardHat, RefreshCw, BarChart2 } from 'lucide-react';

const MODES = [
  { id: 'elevation', label: 'Elevation Map', desc: 'Normalized digital surface height data (DSM)' },
  { id: 'slope', label: 'Slope Analysis', desc: 'Calculated steepness angles for water runoff modeling' },
  { id: 'magnetic', label: 'Magnetic Susceptibility', desc: 'Subsurface aeromagnetic anomalies for minerals' }
];

// 8x8 Grid elevation values
const TERRAIN_DATA = [
  [45, 48, 52, 58, 62, 59, 54, 48],
  [47, 51, 56, 64, 70, 68, 61, 50],
  [50, 55, 62, 75, 82, 78, 68, 53],
  [52, 58, 68, 85, 95, 88, 72, 55],
  [48, 54, 63, 78, 88, 82, 69, 52],
  [44, 49, 54, 62, 68, 65, 57, 46],
  [40, 43, 47, 52, 55, 53, 48, 41],
  [35, 38, 41, 44, 46, 45, 42, 38]
];

export default function TerrainVisualizer() {
  const [activeMode, setActiveMode] = useState('elevation');
  const [resolution, setResolution] = useState('high'); // 'high' = drone (0.1m), 'low' = satellite (30m)
  const [hoveredCell, setHoveredCell] = useState(null);

  const getCellColor = (val, r, c) => {
    // If low resolution, mock it by grouping blocks of 2x2
    let displayVal = val;
    if (resolution === 'low') {
      const mockRow = Math.floor(r / 2) * 2;
      const mockCol = Math.floor(c / 2) * 2;
      displayVal = TERRAIN_DATA[mockRow][mockCol];
    }

    if (activeMode === 'elevation') {
      // Elevation Heatmap: Blue (low) to Red (high)
      const ratio = (displayVal - 35) / 60; // 35 to 95 range
      const red = Math.floor(ratio * 255);
      const blue = Math.floor((1 - ratio) * 255);
      const green = Math.floor(ratio * 100);
      return `rgb(${red}, ${green}, ${blue})`;
    } else if (activeMode === 'slope') {
      // Slope: Green (flat) to Orange/Red (steep)
      // Estimate slope based on differences with neighbors
      const nextR = r < 7 ? TERRAIN_DATA[r+1][c] : val;
      const nextC = c < 7 ? TERRAIN_DATA[r][c+1] : val;
      const diff = Math.max(Math.abs(val - nextR), Math.abs(val - nextC));
      const ratio = Math.min(1, diff / 15);
      const red = Math.floor(ratio * 255);
      const green = Math.floor((1 - ratio) * 200);
      return `rgb(${red + 30}, ${green}, 40)`;
    } else {
      // Magnetic Susceptibility: Dark Blue to Glowing Cyan / White
      // Let's create an anomaly peak in the center
      const distToPeak = Math.sqrt(Math.pow(r - 3, 2) + Math.pow(c - 4, 2));
      const magneticStrength = Math.max(0, 1 - (distToPeak / 5)); // 0 to 1
      const intensity = Math.floor(magneticStrength * 255);
      return `rgb(${Math.floor(intensity * 0.2)}, ${intensity}, ${Math.floor(intensity * 0.9 + 50)})`;
    }
  };

  const handleCellHover = (val, r, c) => {
    let displayVal = val;
    if (resolution === 'low') {
      const mockRow = Math.floor(r / 2) * 2;
      const mockCol = Math.floor(c / 2) * 2;
      displayVal = TERRAIN_DATA[mockRow][mockCol];
    }
    setHoveredCell({ val: displayVal, r, c });
  };

  return (
    <div className="terrain-visualizer-component">
      <div className="visualizer-header">
        <div>
          <h4 className="visualizer-title">3D Terrain Analytics Sandbox</h4>
          <p className="visualizer-desc">Compare sensor processing resolutions and select multi-spectral telemetry overlays.</p>
        </div>
      </div>

      <div className="visualizer-layout">
        {/* Render Control Panel */}
        <div className="visualizer-panel">
          <h5 className="panel-section-title">Overlay Modes</h5>
          <div className="mode-selector">
            {MODES.map((mode) => (
              <button
                key={mode.id}
                onClick={() => setActiveMode(mode.id)}
                className={`panel-mode-btn ${activeMode === mode.id ? 'active' : ''}`}
              >
                <span>{mode.label}</span>
                <span className="mode-desc">{mode.desc}</span>
              </button>
            ))}
          </div>

          <h5 className="panel-section-title" style={{ marginTop: '1.5rem' }}>Data Resolution</h5>
          <div className="resolution-toggle">
            <button
              onClick={() => setResolution('low')}
              className={`res-btn ${resolution === 'low' ? 'active' : ''}`}
            >
              Satellite (30m Grid)
              <span className="res-sub">Low Density</span>
            </button>
            <button
              onClick={() => setResolution('high')}
              className={`res-btn ${resolution === 'high' ? 'active' : ''}`}
            >
              3XMAG UAV (0.1m Grid)
              <span className="res-sub">UAV Survey-Grade</span>
            </button>
          </div>

          {hoveredCell ? (
            <div className="cell-inspector animate-fade-in">
              <h6 className="inspector-title">Telemetry Probe</h6>
              <div className="inspector-grid">
                <div>
                  <span className="ins-label">Grid Coordinates:</span>
                  <span className="ins-val">X: {hoveredCell.c}, Y: {hoveredCell.r}</span>
                </div>
                <div>
                  <span className="ins-label">Sensor Output:</span>
                  <span className="ins-val">
                    {activeMode === 'elevation' && `${hoveredCell.val}m (AMSL)`}
                    {activeMode === 'slope' && `${Math.floor((hoveredCell.val - 35) * 0.8)}°`}
                    {activeMode === 'magnetic' && `${(hoveredCell.val * 14.5 + 42000).toFixed(0)} nT`}
                  </span>
                </div>
                <div>
                  <span className="ins-label">Vertical Accuracy:</span>
                  <span className="ins-val">{resolution === 'high' ? '±1.5 cm' : '±5.0 m'}</span>
                </div>
              </div>
            </div>
          ) : (
            <div className="cell-inspector-placeholder">
              Hover over the terrain grids to inspect raw coordinate parameters.
            </div>
          )}
        </div>

        {/* 3D Grid Visualizer */}
        <div className="visualizer-scene">
          <div className="scene-rotation-wrapper">
            <div className="terrain-grid-3d">
              {TERRAIN_DATA.map((row, r) => (
                <div key={r} className="terrain-grid-row">
                  {row.map((val, c) => {
                    const color = getCellColor(val, r, c);
                    const isHovered = hoveredCell?.r === r && hoveredCell?.c === c;
                    return (
                      <div
                        key={c}
                        className={`terrain-cell ${isHovered ? 'hovered' : ''}`}
                        style={{
                          backgroundColor: color,
                          transform: `translateZ(${resolution === 'high' ? (val - 35) * 0.4 : (TERRAIN_DATA[Math.floor(r/2)*2][Math.floor(c/2)*2] - 35) * 0.4}px)`,
                          boxShadow: isHovered ? '0 0 15px rgba(255,255,255,0.4)' : 'none'
                        }}
                        onMouseEnter={() => handleCellHover(val, r, c)}
                        onMouseLeave={() => setHoveredCell(null)}
                      />
                    );
                  })}
                </div>
              ))}
            </div>
          </div>
          <div className="scene-legend">
            <div className="scene-axis-indicator">
              <span className="axis-item"><span className="axis-color red"></span> X-Axis (Easting)</span>
              <span className="axis-item"><span className="axis-color green"></span> Y-Axis (Northing)</span>
              <span className="axis-item"><span className="axis-color blue"></span> Z-Axis (Altitude)</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
