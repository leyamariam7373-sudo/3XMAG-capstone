import React, { useContext, useState } from 'react';
import { AppContext } from '../context/AppContext';
import { ArrowRight, Check } from 'lucide-react';

const METHODS = {
  'method-uav-mag': {
    id: 'method-uav-mag',
    label: 'UAV Aeromagnetics',
    tag: 'Subsurface Exploration',
    title: 'Sub-Nanotesla Triaxial Magnetic Mapping',
    overview: 'We mount triaxial cesium-vapor and fluxgate magnetometer payloads on custom electromagnetically isolated hexacopter frames. Active motor noise compensation enables sub-nanotesla sensitivity at low flight altitudes — delivering data quality that rivals traditional helicopter sweeps at a fraction of the cost.',
    image: '/method-mag.png',
    imageAlt: 'UAV drone flying aeromagnetic survey grid with magnetic field data overlay',
    capabilities: [
      { num: '01', title: 'Sub-Nanotesla Precision', desc: 'Isolate geological anomalies at 0.1 nT sensitivity with real-time base station diurnal corrections.' },
      { num: '02', title: 'Zero Line Cutting', desc: 'Autonomous flight grids completely bypass the environmental footprint and cost of ground grid clearance.' },
      { num: '03', title: 'Rapid Turnaround', desc: 'Cover 200+ line-km daily with automated GIS-ready datasets within 48 hours.' },
    ],
    applications: [
      'Mineral exploration targeting beneath heavy overburden',
      'Buried unexploded ordnance (UXO) detection & dipole classification',
      'Fault, shear zone, and contact structural mapping',
      'Archaeological foundation & buried feature mapping',
      'Pipeline and buried utility corridor tracing',
    ],
    caseStudy: {
      title: 'Sudbury Copper-Nickel Exploration',
      challenge: 'Dense boreal forest and industrial mine EMI masked target contact zones.',
      solution: 'Deployed active motor EMI compensation; flew 350 line-km at 30m altitude.',
      results: 'Mapped 1.2km magnetic anomaly with 2 confirmed drill-ready targets under 40m till.',
    },
  },
  'method-lidar': {
    id: 'method-lidar',
    label: 'Forestry LiDAR',
    tag: '3D Canopy & Topography',
    title: 'Multi-Return Point Cloud Analytics',
    overview: 'Our multi-return LiDAR payloads penetrate dense forest canopy to generate bare-earth Digital Elevation Models with centimeter-level vertical accuracy. Raw point clouds are converted into actionable metrics: tree height, basal area, crown diameter, biomass estimates, and timber volume.',
    image: '/method-lidar.png',
    imageAlt: 'LiDAR point cloud visualization stripping forest canopy to reveal bare-earth terrain',
    capabilities: [
      { num: '01', title: 'Full Canopy Penetration', desc: 'Multi-return pulses strip 95%+ closed canopy to expose true bare-earth topography.' },
      { num: '02', title: 'Automated Tree Metrics', desc: 'Algorithmic extraction of individual tree heights, volumes, and stand densities.' },
      { num: '03', title: 'Carbon & Biomass Audits', desc: 'Biomass outputs formatted for certified carbon offset compliance and REDD+ programs.' },
    ],
    applications: [
      'Commercial timber volume and yield inventory',
      'Carbon offset measurement and accreditation verification',
      'Watershed hydrology, runoff modeling, and contouring',
      'Powerline and pipeline corridor vegetation encroachment audits',
      'Slope stability, soil erosion, and landslide risk profiling',
    ],
    caseStudy: {
      title: 'Eastern Ontario Watershed Hydrology',
      challenge: 'Dense mixed-boreal canopy made ground contouring impossible across 450ha.',
      solution: 'Acquired high-density LiDAR point clouds at 200 pts/m² across watershed grid.',
      results: 'Delivered 10cm contour DTMs pinpointing 12 runoff pathways and erosion zones.',
    },
  },
  'method-radiometrics': {
    id: 'method-radiometrics',
    label: 'Radiometrics & Thermal',
    tag: 'Remote Sensing',
    title: 'Multispectral & Infrared Radiometry',
    overview: 'We deploy multispectral and calibrated thermal infrared sensor payloads to map surface conditions across vast infrastructure corridors and agricultural grids. From pipeline leak detection to crop stress analysis, our acquisitions deliver environmental intelligence without manned aircraft costs.',
    image: '/method-thermal.png',
    imageAlt: 'Thermal infrared false-color aerial scan of pipeline corridor showing temperature anomalies',
    capabilities: [
      { num: '01', title: 'Thermal Anomaly Detection', desc: 'Pinpoint subsurface leaks, heat vents, and moisture seeps invisible to optical cameras.' },
      { num: '02', title: 'Multispectral Stress Indices', desc: 'Generate NDVI, NDWI, and red-edge stress maps for crop and forest ecosystem health.' },
      { num: '03', title: 'Corridor Safety Audits', desc: 'Continuous pipeline and utility sweeps flagging thermal hotspots and soil slips.' },
    ],
    applications: [
      'Pipeline and gas corridor thermal leak inspection',
      'Agricultural crop health, stress, and yield forecasting',
      'Wetland surface water pooling and hydrology mapping',
      'Industrial heat source and effluent monitoring',
      'Archaeological soil thermal contrast imaging',
    ],
    caseStudy: {
      title: 'Pipeline Corridor Right-of-Way Audit',
      challenge: 'Manual walking inspections of a 90km corridor delayed operations.',
      solution: 'Flew thermal and multispectral sweeps at 60m AGL across the right-of-way.',
      results: 'Flagged 7 thermal anomalies and 23 encroachment zones in 3 flight days.',
    },
  },
};

export default function Methods() {
  const { navigateTo, selectedMethod, setSelectedMethod } = useContext(AppContext);
  const [activeTab, setActiveTab] = useState(selectedMethod || 'method-uav-mag');

  const m = METHODS[activeTab] || METHODS['method-uav-mag'];

  const handleTabChange = (tabKey) => {
    setActiveTab(tabKey);
    setSelectedMethod(tabKey);
  };

  return (
    <div className="methods-page page-layout">
      {/* Header */}
      <section className="page-hero text-center" style={{ paddingBottom: '3rem' }}>
        <div className="container">
          <span className="page-hero-label">Survey Technologies</span>
          <h1 className="page-hero-title" style={{ margin: '0 auto 1.5rem' }}>
            Methods &amp; Capabilities
          </h1>

          {/* Method selector buttons */}
          <div style={{
            display: 'flex',
            justifyContent: 'center',
            gap: '2px',
            background: 'var(--border-color)',
            maxWidth: '720px',
            margin: '2rem auto 0',
          }}>
            {Object.values(METHODS).map((method) => (
              <button
                key={method.id}
                onClick={() => handleTabChange(method.id)}
                style={{
                  flex: 1,
                  padding: '0.85rem 1rem',
                  fontFamily: 'var(--font-display)',
                  fontSize: '1rem',
                  fontWeight: 700,
                  letterSpacing: '0.04em',
                  textTransform: 'uppercase',
                  border: 'none',
                  cursor: 'pointer',
                  background: activeTab === method.id ? '#ffffff' : '#0a0a0a',
                  color: activeTab === method.id ? '#000000' : 'var(--text-tertiary)',
                  transition: 'all 0.15s ease',
                }}
              >
                {method.label}
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* ── METHOD IMAGE — full-bleed below tab bar ── */}
      <div
        key={m.id + '-img'}
        style={{
          width: '100%',
          height: 'clamp(240px, 38vw, 500px)',
          overflow: 'hidden',
          position: 'relative',
        }}
        className="animate-fade-in"
      >
        <img
          src={m.image}
          alt={m.imageAlt}
          style={{ width: '100%', height: '100%', objectFit: 'cover', objectPosition: 'center', display: 'block', transition: 'opacity 0.3s ease' }}
        />
        {/* Gradient overlay */}
        <div style={{ position: 'absolute', inset: 0, background: 'linear-gradient(to bottom, rgba(0,0,0,0.15) 0%, rgba(0,0,0,0.65) 100%)' }} />
        {/* Tag overlay */}
        <div style={{ position: 'absolute', bottom: '1.75rem', left: '2.5rem', right: '2.5rem', display: 'flex', alignItems: 'flex-end', justifyContent: 'space-between' }}>
          <div>
            <span style={{ fontFamily: 'var(--font-display)', fontSize: '0.7rem', letterSpacing: '0.12em', textTransform: 'uppercase', color: 'rgba(255,255,255,0.5)', display: 'block', marginBottom: '0.35rem' }}>{m.tag}</span>
            <h2 style={{ fontFamily: 'var(--font-display)', fontSize: 'clamp(1.4rem, 2.5vw, 2.2rem)', fontWeight: 900, textTransform: 'uppercase', color: '#fff', margin: 0, lineHeight: 1.1 }}>{m.title}</h2>
          </div>
        </div>
      </div>

      {/* Main Detail Section */}
      <section className="content-section">
        <div className="container">

          {/* Overview */}
          <div style={{ marginBottom: '4rem' }}>
            <p style={{
              fontFamily: 'var(--font-body)',
              fontSize: '1.05rem',
              color: 'var(--text-secondary)',
              lineHeight: 1.8,
              maxWidth: '820px',
            }}>
              {m.overview}
            </p>
          </div>

          {/* Capabilities Grid */}
          <div style={{ marginBottom: '4rem' }}>
            <span className="section-badge" style={{ marginBottom: '1.5rem', display: 'block' }}>Key Advantages</span>
            <div className="content-grid-3">
              {m.capabilities.map((cap) => (
                <div key={cap.num} className="content-card">
                  <div className="content-card-num">{cap.num}</div>
                  <h3 className="content-card-title" style={{ fontSize: '1.25rem' }}>{cap.title}</h3>
                  <p className="content-card-body">{cap.desc}</p>
                </div>
              ))}
            </div>
          </div>

          {/* Applications — split layout with visual accent */}
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '2px', marginBottom: '0' }}>
            {/* Applications list */}
            <div className="content-card" style={{ padding: '2.5rem' }}>
              <span className="section-badge" style={{ marginBottom: '1rem', display: 'block' }}>Applications</span>
              <h3 className="content-card-title" style={{ fontSize: '1.4rem', marginBottom: '1.5rem' }}>Primary Deployments</h3>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                {m.applications.map((app, idx) => (
                  <div key={idx} style={{ display: 'flex', alignItems: 'flex-start', gap: '0.75rem' }}>
                    <Check size={16} style={{ color: 'var(--text-primary)', marginTop: '0.2rem', flexShrink: 0 }} />
                    <span style={{ fontSize: '0.93rem', color: 'var(--text-secondary)', lineHeight: 1.6 }}>{app}</span>
                  </div>
                ))}
              </div>
            </div>

            {/* Image panel */}
            <div style={{ overflow: 'hidden', position: 'relative', minHeight: '320px' }}>
              <img
                src={m.image}
                alt={m.imageAlt}
                style={{ width: '100%', height: '100%', objectFit: 'cover', objectPosition: 'center', display: 'block', filter: 'brightness(0.75) saturate(1.2)' }}
              />
              <div style={{ position: 'absolute', inset: 0, background: 'linear-gradient(135deg, rgba(0,0,0,0.4) 0%, transparent 60%)' }} />
            </div>
          </div>

        </div>
      </section>

      {/* Standalone Full-Width Case Study Section */}
      <section className="content-section" style={{ background: 'var(--bg-dark)', borderTop: '1px solid var(--border-color)' }}>
        <div className="container">
          <div className="section-header">
            <span className="section-badge">Case File</span>
            <h2 className="section-title">{m.caseStudy.title}</h2>
          </div>

          <div className="content-grid-3">
            <div className="content-card">
              <div className="content-card-num">01 / CHALLENGE</div>
              <h3 className="content-card-title" style={{ fontSize: '1.15rem' }}>Operating Obstacle</h3>
              <p className="content-card-body">{m.caseStudy.challenge}</p>
            </div>

            <div className="content-card">
              <div className="content-card-num">02 / SOLUTION</div>
              <h3 className="content-card-title" style={{ fontSize: '1.15rem' }}>Deployed Methodology</h3>
              <p className="content-card-body">{m.caseStudy.solution}</p>
            </div>

            <div className="content-card">
              <div className="content-card-num">03 / RESULTS &amp; IMPACT</div>
              <h3 className="content-card-title" style={{ fontSize: '1.15rem' }}>Verified Deliverables</h3>
              <p className="content-card-body" style={{ color: '#ffffff', fontWeight: 500 }}>{m.caseStudy.results}</p>
            </div>
          </div>
        </div>
      </section>

      {/* Bottom CTA */}
      <section className="cta-banner-section text-center">
        <div className="container">
          <h2 className="cta-banner-title">
            Ready to launch your aerial survey operation?
          </h2>
          <div className="cta-banner-actions">
            <button onClick={() => navigateTo('contact')} className="btn btn-primary">
              Contact Operations <ArrowRight size={14} />
            </button>
          </div>
        </div>
      </section>
    </div>
  );
}
