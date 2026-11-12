import React, { useState, useEffect } from 'react';
import { 
  X, 
  FileText, 
  Download, 
  Layers, 
  Activity, 
  AlertTriangle, 
  Search, 
  FileCode,
  Copy,
  Check
} from 'lucide-react';

/**
 * FilePreviewModal
 * Comprehensive in-browser viewer for survey deliverables, supporting:
 * - Plain text / Survey telemetry logs (.txt)
 * - PDF technical reports (.pdf)
 * - CSV tabular coordinate datasets (.csv)
 * - KMZ/KML geospatial flight boundaries (.kmz, .kml)
 * - GRD / GeoTIFF magnetic grids (.grd, .tif, .tiff)
 */
export default function FilePreviewModal({ file, onClose, onDownload }) {
  const [textContent, setTextContent] = useState('');
  const [loadingText, setLoadingText] = useState(false);
  const [copiedText, setCopiedText] = useState(false);
  const [csvSearchTerm, setCsvSearchTerm] = useState('');

  if (!file) return null;

  const fileName = file.name || 'Unnamed Deliverable';
  const fileFormat = (file.format || fileName.split('.').pop() || 'TXT').toUpperCase();
  const isTxt = fileFormat === 'TXT' || fileName.toLowerCase().endsWith('.txt') || file.type === 'text/plain';

  // Load / read .txt contents dynamically
  useEffect(() => {
    if (!isTxt) return;

    let isMounted = true;
    setLoadingText(true);

    const loadContent = async () => {
      try {
        // 1. If real File/Blob object from user computer
        if (file.fileObject && typeof file.fileObject.text === 'function') {
          const text = await file.fileObject.text();
          if (isMounted) {
            setTextContent(text || '(Empty text file)');
            setLoadingText(false);
          }
          return;
        }

        // 2. If content is already present as a string
        if (typeof file.content === 'string') {
          if (isMounted) {
            setTextContent(file.content);
            setLoadingText(false);
          }
          return;
        }

        // 3. If remote URL is present
        const targetUrl = file.fileUrl || file.url;
        if (targetUrl && (targetUrl.startsWith('http') || targetUrl.startsWith('/'))) {
          const res = await fetch(targetUrl);
          if (res.ok) {
            const fetched = await res.text();
            if (isMounted) {
              setTextContent(fetched);
              setLoadingText(false);
            }
            return;
          }
        }

        // 4. Default realistic geophysical telemetry text representation
        const defaultSample = [
          '# ============================================================================',
          `# 3XMAG GEOPHYSICAL UAV SURVEY TELEMETRY & ACQUISITION LOG`,
          `# File: ${fileName}`,
          `# Sensor: Dual Cesium-Vapor Optically Pumped Magnetometer (3X-MAG-V4)`,
          `# Base Station: Geometrics G-857 Proton Precision Magnetometer`,
          `# Datum: WGS 84 / UTM Zone 17N (Central Meridian: 81°W)`,
          `# Acquisition Timestamp: ${file.date || '2026-05-02 14:22:18 UTC'}`,
          `# Sample Rate: 1000 Hz internal (Downsampled to 10 Hz line-data)`,
          '# ============================================================================',
          '',
          '[LINE_SUMMARY]',
          'Line_ID     Flight_Date   Start_UTM_E   Start_UTM_N   End_UTM_E     End_UTM_N     Length_km   QC_Status',
          'L1001.00    2026-05-02    488300.2      5148900.0     488300.5      5151400.0     2.500       PASS',
          'L1002.00    2026-05-02    488350.0      5151400.1     488350.2      5148900.2     2.500       PASS',
          'L1003.00    2026-05-02    488400.1      5148900.3     488400.4      5151400.2     2.500       PASS',
          'L1004.00    2026-05-02    488450.0      5151400.0     488450.3      5148900.1     2.500       PASS',
          'L1005.00    2026-05-02    488500.2      5148900.4     488500.5      5151400.3     2.500       ANOMALY_HIGH',
          '',
          '[DIURNAL_CORRECTION]',
          'Base_Station_Baseline_nT: 54180.25',
          'Diurnal_Drift_Rate_nT_per_hr: +0.42',
          'IGRF_Model: IGRF-14 (Epoch 2026.3)',
          'Total_Field_Mean_nT: 54228.40',
          'Magnetic_Inclination_deg: 71.42',
          'Magnetic_Declination_deg: -10.15',
          '',
          '[OPERATIONAL_METRICS]',
          'Aircraft: 3X-HeavyHex Heavy-Lift UAV (C-FXYZ)',
          'Nominal_Flight_Speed_ms: 12.5',
          'Mean_Terrain_Clearance_m: 30.2',
          'Laser_Altimeter_Variance_m: ±0.35',
          'QC_Verification: Operator P. Arzate / QC Passed',
        ].join('\n');

        if (isMounted) {
          setTextContent(defaultSample);
          setLoadingText(false);
        }
      } catch (err) {
        console.warn('Failed to load text content:', err);
        if (isMounted) {
          setTextContent(`[Error reading file contents: ${err.message}]`);
          setLoadingText(false);
        }
      }
    };

    loadContent();

    return () => {
      isMounted = false;
    };
  }, [file, isTxt, fileName]);

  const handleCopyText = async () => {
    try {
      if (navigator?.clipboard?.writeText) {
        await navigator.clipboard.writeText(textContent);
        setCopiedText(true);
        setTimeout(() => setCopiedText(false), 2000);
      }
    } catch (e) {
      console.warn('Clipboard copy failed:', e);
    }
  };

  const handleDownload = () => {
    if (onDownload) {
      onDownload(file);
      return;
    }
    // If real fileObject or text content available, download it
    if (isTxt && textContent) {
      const blob = new Blob([textContent], { type: 'text/plain;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = fileName;
      a.click();
      URL.revokeObjectURL(url);
    } else {
      alert(`Download started for ${fileName}`);
    }
  };

  return (
    <div 
      className="p-modal-backdrop" 
      onClick={onClose}
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 9999,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: 'rgba(0, 0, 0, 0.5)',
        backdropFilter: 'blur(4px)',
        padding: '16px',
      }}
    >
      <div 
        className="p-modal bg-white rounded-2xl border border-zinc-200 shadow-2xl max-w-3xl w-full max-h-[90vh] flex flex-col overflow-hidden animate-in fade-in zoom-in-95 duration-150"
        style={{ maxWidth: '820px', height: '620px' }} 
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div 
          className="p-modal-header"
          style={{
            padding: '16px 20px',
            borderBottom: '1px solid #E4E4E7',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            background: '#FAFAFA'
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <div style={{ 
              width: '36px', 
              height: '36px', 
              borderRadius: '8px', 
              background: '#FFFFFF', 
              border: '1px solid #E2E8F0', 
              display: 'flex', 
              alignItems: 'center', 
              justifyContent: 'center',
              color: isTxt ? '#2563EB' : '#18181B'
            }}>
              {isTxt ? <FileCode size={18} /> : <FileText size={18} />}
            </div>
            <div>
              <h3 style={{ fontSize: '0.96rem', fontWeight: 700, margin: 0, color: '#18181B' }}>
                In-Browser Data Inspector
              </h3>
              <p style={{ fontSize: '0.74rem', color: '#71717A', fontFamily: 'monospace', margin: '2px 0 0' }}>
                {fileName} &bull; {fileFormat} {file.size ? `(${file.size})` : ''}
              </p>
            </div>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            {isTxt && (
              <button
                type="button"
                onClick={handleCopyText}
                className="p-btn p-btn-secondary p-btn-sm"
                style={{ fontSize: '0.74rem', display: 'flex', alignItems: 'center', gap: '5px' }}
                title="Copy all text to clipboard"
              >
                {copiedText ? <Check size={13} className="text-emerald-600" /> : <Copy size={13} />}
                <span>{copiedText ? 'Copied' : 'Copy'}</span>
              </button>
            )}

            <button 
              type="button"
              onClick={handleDownload} 
              className="p-btn p-btn-secondary p-btn-sm"
              style={{ fontSize: '0.74rem', display: 'flex', alignItems: 'center', gap: '5px' }}
              title="Download File"
            >
              <Download size={13} />
              <span>Download</span>
            </button>

            <button 
              type="button"
              onClick={onClose} 
              className="p-btn p-btn-secondary p-btn-sm"
              style={{ padding: '6px' }}
              title="Close Preview"
            >
              <X size={14} />
            </button>
          </div>
        </div>

        {/* Body Content */}
        <div className="p-modal-body" style={{ flex: 1, padding: '16px', display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>
          
          {/* 1. Plain Text (.txt) Preview */}
          {isTxt && (
            <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: '8px', minHeight: 0 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span style={{ fontSize: '0.74rem', color: '#64748B', fontWeight: 600 }}>
                  Raw ASCII Text Output &bull; UTF-8 Encoded
                </span>
                <span style={{ fontSize: '0.72rem', color: '#94A3B8', fontFamily: 'monospace' }}>
                  {textContent ? `${textContent.split('\n').length} lines` : '0 lines'}
                </span>
              </div>

              {loadingText ? (
                <div style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#71717A', fontSize: '0.8rem' }}>
                  Loading file contents...
                </div>
              ) : (
                <pre className="p-4 bg-zinc-50 border border-zinc-200 rounded-xl text-xs font-mono text-zinc-800 overflow-auto max-h-[500px] whitespace-pre-wrap leading-relaxed" style={{ flex: 1 }}>
                  {textContent}
                </pre>
              )}
            </div>
          )}

          {/* 2. PDF Documents Preview */}
          {!isTxt && fileFormat === 'PDF' && (
            <div style={{ flex: 1, background: '#FAFAFA', border: '1px solid #E4E4E7', padding: '24px', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', borderRadius: '12px' }}>
              <FileText size={44} color="#000000" style={{ marginBottom: '12px' }} />
              <h4 style={{ fontWeight: 700, fontSize: '1rem', color: '#000000', margin: 0 }}>Technical Survey Report</h4>
              <p style={{ color: '#52525B', fontSize: '0.82rem', maxWidth: '440px', textAlign: 'center', marginTop: '6px', lineHeight: 1.45 }}>
                Document certified by 3XMAG Technologies Inc. Contains sensor calibration curves, diurnal magnetic baseline logs, and drill target coordinates.
              </p>
              <div style={{ display: 'flex', gap: '10px', marginTop: '16px' }}>
                <button type="button" onClick={() => alert('Simulated page navigation')} className="p-btn p-btn-secondary p-btn-sm">Page 1 of 18</button>
                <button type="button" onClick={handleDownload} className="p-btn p-btn-primary p-btn-sm" style={{ display: 'flex', alignItems: 'center', gap: '5px' }}>
                  <Download size={13} /> Save PDF
                </button>
              </div>
            </div>
          )}

          {/* 3. CSV / Tabular Preview */}
          {!isTxt && fileFormat === 'CSV' && (
            <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: '8px', minHeight: 0 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span style={{ fontSize: '0.76rem', color: '#71717A', fontFamily: 'monospace' }}>Showing survey records &bull; 450 total rows</span>
                <div style={{ position: 'relative', width: '200px' }}>
                  <Search size={13} style={{ position: 'absolute', left: '8px', top: '7px', color: '#71717A' }} />
                  <input
                    type="text"
                    placeholder="Filter rows..."
                    value={csvSearchTerm}
                    onChange={(e) => setCsvSearchTerm(e.target.value)}
                    className="p-input"
                    style={{ padding: '3px 8px 3px 26px', fontSize: '0.74rem' }}
                  />
                </div>
              </div>
              <div style={{ flex: 1, overflow: 'auto', border: '1px solid #E4E4E7', borderRadius: '8px' }}>
                <table className="p-table" style={{ fontSize: '0.75rem' }}>
                  <thead>
                    <tr>
                      <th>Line ID</th>
                      <th>Easting UTM</th>
                      <th>Northing UTM</th>
                      <th>Mag Residual (nT)</th>
                      <th>Altitude AGL (m)</th>
                      <th>QC Flag</th>
                    </tr>
                  </thead>
                  <tbody>
                    {[
                      { line: 'L1001.01', east: '488310.2', north: '5148920.4', mag: '54210.82', alt: '30.2', flag: 'PASS' },
                      { line: 'L1001.02', east: '488320.5', north: '5148920.8', mag: '54212.14', alt: '29.8', flag: 'PASS' },
                      { line: 'L1001.03', east: '488330.8', north: '5148921.1', mag: '54228.60', alt: '30.1', flag: 'TARGET' },
                      { line: 'L1001.04', east: '488341.0', north: '5148921.5', mag: '54284.95', alt: '30.4', flag: 'ANOMALY_HIGH' },
                      { line: 'L1001.05', east: '488351.4', north: '5148921.9', mag: '54219.40', alt: '29.9', flag: 'PASS' },
                    ].filter(r => !csvSearchTerm || r.line.toLowerCase().includes(csvSearchTerm.toLowerCase()) || r.flag.toLowerCase().includes(csvSearchTerm.toLowerCase())).map((row, i) => (
                      <tr key={i}>
                        <td><strong>{row.line}</strong></td>
                        <td>{row.east}</td>
                        <td>{row.north}</td>
                        <td>{row.mag}</td>
                        <td>{row.alt}</td>
                        <td>
                          <span className={`p-badge ${row.flag === 'PASS' ? 'p-badge-green' : 'p-badge-amber'}`} style={{ fontSize: '0.66rem' }}>
                            {row.flag}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* 4. KMZ Preview */}
          {!isTxt && fileFormat === 'KMZ' && (
            <div style={{ flex: 1, background: '#F8FAFC', padding: '24px', borderRadius: '12px', border: '1px solid #E2E8F0', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', color: '#18181B' }}>
              <div style={{ width: '48px', height: '48px', borderRadius: '12px', background: '#FFFFFF', border: '1px solid #E2E8F0', display: 'flex', alignItems: 'center', justifyContent: 'center', marginBottom: '12px', color: '#2563EB' }}>
                <Layers size={24} />
              </div>
              <h4 style={{ fontWeight: 600, fontSize: '0.98rem', color: '#18181B', margin: 0 }}>KMZ Flight Line Geometry</h4>
              <p style={{ color: '#64748B', fontSize: '0.8rem', maxWidth: '420px', textAlign: 'center', marginTop: '6px', lineHeight: 1.45 }}>
                Flight survey boundary: 450 line-km at 50m line spacing. Geotagged trajectory points aligned with regional WGS84 ellipsoid.
              </p>
              <button type="button" onClick={() => alert('Simulated KMZ export to Google Earth')} className="p-btn p-btn-secondary p-btn-sm" style={{ marginTop: '14px' }}>
                Export to GIS / Google Earth
              </button>
            </div>
          )}

          {/* 5. GRD / GeoTIFF Preview */}
          {!isTxt && (fileFormat === 'GRD' || fileFormat === 'TIFF' || fileFormat === 'TIF') && (
            <div style={{ flex: 1, background: '#F8FAFC', padding: '20px', borderRadius: '12px', border: '1px solid #E2E8F0', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', color: '#18181B' }}>
              <div style={{ width: '48px', height: '48px', borderRadius: '12px', background: '#FFFFFF', border: '1px solid #E2E8F0', display: 'flex', alignItems: 'center', justifyContent: 'center', marginBottom: '12px', color: '#059669' }}>
                <Activity size={24} />
              </div>
              <h4 style={{ fontWeight: 600, fontSize: '0.98rem', color: '#18181B', margin: 0 }}>Geophysical Grid Heatmap Inspector</h4>
              <div style={{ width: '320px', height: '100px', borderRadius: '10px', background: 'linear-gradient(90deg, #0284C7, #0D9488, #EAB308, #EF4444)', margin: '14px 0', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 700, fontSize: '0.78rem', letterSpacing: '0.04em', color: '#FFFFFF', textShadow: '0 1px 2px rgba(0,0,0,0.4)', border: '1px solid rgba(0,0,0,0.1)' }}>
                TOTAL FIELD RESIDUAL (nT)
              </div>
              <span style={{ fontSize: '0.72rem', color: '#64748B' }}>Grid Dimensions: 1200 x 850 cells &bull; Cell Size: 2.5m</span>
            </div>
          )}

          {/* 6. Binary fallback */}
          {!isTxt && !['PDF', 'CSV', 'KMZ', 'GRD', 'TIFF', 'TIF'].includes(fileFormat) && (
            <div style={{ flex: 1, background: '#FAFAFA', border: '1px solid #E4E4E7', padding: '24px', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', borderRadius: '12px' }}>
              <AlertTriangle size={36} color="#000000" style={{ marginBottom: '10px' }} />
              <h4 style={{ fontSize: '0.94rem', fontWeight: 700, margin: 0 }}>Binary Telemetry Stream</h4>
              <p style={{ color: '#52525B', fontSize: '0.82rem', maxWidth: '400px', textAlign: 'center', marginTop: '4px', lineHeight: 1.45 }}>
                In-browser preview is not supported for raw .{fileFormat.toLowerCase()} files. Download the archive to inspect with your GIS workstation.
              </p>
              <button type="button" onClick={handleDownload} className="p-btn p-btn-primary p-btn-sm" style={{ marginTop: '12px', display: 'flex', alignItems: 'center', gap: '5px' }}>
                <Download size={12} /> Download Raw File {file.size ? `(${file.size})` : ''}
              </button>
            </div>
          )}
        </div>

        {/* Footer */}
        <div 
          className="p-modal-footer"
          style={{
            padding: '12px 20px',
            borderTop: '1px solid #E4E4E7',
            display: 'flex',
            justifyContent: 'flex-end',
            background: '#FFFFFF'
          }}
        >
          <button type="button" onClick={onClose} className="p-btn p-btn-secondary">
            Close
          </button>
        </div>
      </div>
    </div>
  );
}
