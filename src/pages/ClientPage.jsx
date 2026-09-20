import React, { useContext } from 'react';
import { AppContext } from '../context/AppContext';
import { ArrowLeft, ArrowRight, Check } from 'lucide-react';

const CLIENT_DATA = {
  'client-mining': {
    title: 'Mining & Critical Minerals',
    tag: 'Subsurface Exploration',
    overview: 'We map structural boundaries, faults, and mineralized contacts hidden beneath thick overburden. Our low-altitude drone magnetics provide clean, high-resolution geodatasets that identify exploration targets faster and at lower costs than traditional helicopter sweeps.',
    heroImage: '/sector-mining.png',
    accentImage: '/industry-mining-aerial.png',
    benefits: [
      { num: '01', title: 'Subsurface Precision', desc: 'Isolate minute magnetic variations down to the sub-nanotesla level to trace target shear zones.' },
      { num: '02', title: 'Zero Line Cutting', desc: 'Completely bypass the high costs and environmental footprint of cutting ground grid lines.' },
      { num: '03', title: 'Rapid Turnaround', desc: 'Deploy automated flight grids to map hundreds of line-kilometers in days instead of weeks.' },
    ],
    applications: [
      'Structural mapping beneath heavy till and glacial overburden',
      'Gold, copper, and nickel deposit geological targeting',
      'Drill target prioritization and exploration lease scoping',
      'Tailings containment monitoring and volumetric surveys',
    ],
    caseStudy: {
      title: 'Sudbury Nickel-Copper Exploration Sweep',
      challenge: 'Industrial EMI grid noise and dense forest cover prevented traditional manned flights from mapping contact zones.',
      solution: 'Deployed custom hexacopter arrays with active noise filters and digital compensation algorithms.',
      results: 'Mapped a clear 1.2km anomaly zone, identifying two drill-ready targets under 40 meters of till cover.',
    },
  },
  'client-defense': {
    title: 'Defense & Government',
    tag: 'Tactical Solutions',
    overview: 'We integrate advanced triaxial fluxgate magnetometer arrays to locate buried legacy unexploded ordnance (UXO), map utilities, and verify military range safety grids, with a proven track record in complex Canadian terrain.',
    heroImage: '/sector-defense.png',
    accentImage: '/industry-defense-wetlands.png',
    benefits: [
      { num: '01', title: 'Micro-Magnetic Profiling', desc: 'Highly sensitive detection capability for small metallic ordnance items.' },
      { num: '02', title: 'Tactical Security', desc: 'Autonomous sweeps reduce human exposure in high-risk UXO and impact zones.' },
      { num: '03', title: 'Proven Capability', desc: 'Validated methodologies that successfully map buried anomalies in challenging wetlands.' },
    ],
    applications: [
      'Buried unexploded ordnance (UXO) detection and classification',
      'Historical military training range environmental remediation',
      'Subsurface pipeline and metallic infrastructure tracing',
      'Archaeological and historical foundation grid audits',
    ],
    caseStudy: {
      title: 'Mer Bleue Wetlands UXO Validation',
      challenge: 'Scanning saturated, boggy marshland safely to map historical legacy ordnance dipoles.',
      solution: 'Executed dense, low-altitude autonomous sweeps using our triaxial magnetometer UAV array.',
      results: 'Identified and cataloged distinct anomalies, verifying range boundaries with zero ground footprint.',
    },
  },
  'client-env': {
    title: 'Environmental & Infrastructure',
    tag: 'Remote Sensing',
    overview: 'We acquire high-density remote sensing data to map environmental resources, evaluate hydrology, and monitor infrastructure. Using multi-return LiDAR and thermal sensors, we deliver bare-earth models under canopy.',
    heroImage: '/sector-env.png',
    accentImage: '/industry-env-forest.png',
    benefits: [
      { num: '01', title: 'Canopy Penetration', desc: 'Multi-return laser pulses strip thick forest crowns to reveal true ground contours.' },
      { num: '02', title: 'Ecosystem Tracking', desc: 'Thermal and multispectral indices map vegetation health, moisture, and seeps.' },
      { num: '03', title: 'Infrastructure Safety', desc: 'Continuous pipeline and powerline corridor audits to flag soil slips and vegetation.' },
    ],
    applications: [
      'Commercial timber volume calculations and carbon offset monitoring',
      'Pipeline and transmission line right-of-way corridor safety audits',
      'Wetland boundaries and surface water pooling hydrology models',
      'Slope stability, erosion, and soil creep monitoring',
    ],
    caseStudy: {
      title: 'Eastern Ontario Watershed Hydrology Grid',
      challenge: 'Densely forested runoff basins made ground hydrology audits and contouring impossible.',
      solution: 'Conducted high-density LiDAR and multispectral drone flights over a 450-hectare grid.',
      results: 'Generated 10cm contour DTMs, pinpointing active runoff pathways and erosion risk spots.',
    },
  },
  'client-collab': {
    title: 'Special Collaboration Cases',
    tag: 'Research & R&D',
    overview: 'We partner with leading academic research facilities, university labs, and aerospace engineering groups to test, calibrate, and flight-demonstrate experimental sensors, quantum magnetometers, and payloads.',
    heroImage: '/sector-collab.png',
    accentImage: '/industry-collab-lab.png',
    benefits: [
      { num: '01', title: 'Hardware Testing', desc: 'Flexible payload mounts and custom telemetry systems to fly experimental sensors.' },
      { num: '02', title: 'EMI Isolation Calibration', desc: 'Active motor noise logging to isolate payload sensors from electrical current.' },
      { num: '03', title: 'Validation Protocols', desc: 'Coordinating structured test flights to benchmark and gather scientific datasets.' },
    ],
    applications: [
      'Quantum and atomic magnetometer payload flight calibration',
      'Custom UAV payload bracket and gimbal stress-test flights',
      'Scientific data collection for permafrost and glacial change research',
      'Defense industry technology innovation demonstrator sweeps',
    ],
    caseStudy: {
      title: 'Carleton University Quantum Calibration Trials',
      challenge: 'Measuring motor electrical current interference on high-sensitivity atomic magnetometer sensors.',
      solution: 'Built a specialized non-magnetic composite extension boom and conducted active flight grids.',
      results: 'Calibrated active compensation filters, reducing noise floor below 0.3 nT under full motor load.',
    },
  },
};

export default function ClientPage() {
  const { currentRoute, navigateTo } = useContext(AppContext);
  const data = CLIENT_DATA[currentRoute];

  if (!data) {
    return (
      <div className="container text-center" style={{ padding: '8rem 2rem' }}>
        <h2 style={{ fontFamily: 'var(--font-display)', fontSize: '2rem', textTransform: 'uppercase', color: '#fff' }}>Sector Page Not Found</h2>
        <button onClick={() => navigateTo('home')} className="btn btn-primary" style={{ marginTop: '2rem' }}>
          Return to Home
        </button>
      </div>
    );
  }

  return (
    <div className="client-page page-layout">

      {/* ── CINEMATIC HERO IMAGE ── */}
      <div style={{ width: '100%', height: 'clamp(300px, 45vw, 580px)', overflow: 'hidden', position: 'relative' }}>
        <img
          src={data.heroImage}
          alt={data.title}
          style={{ width: '100%', height: '100%', objectFit: 'cover', objectPosition: 'center', display: 'block' }}
        />
        <div style={{ position: 'absolute', inset: 0, background: 'linear-gradient(to bottom, rgba(0,0,0,0.3) 0%, rgba(0,0,0,0.75) 100%)' }} />
        {/* Text overlay */}
        <div style={{ position: 'absolute', inset: 0, display: 'flex', flexDirection: 'column', justifyContent: 'flex-end', padding: '3rem 2.5rem' }}>
          <button onClick={() => navigateTo('home')} className="back-btn" style={{ alignSelf: 'flex-start', marginBottom: '1.5rem' }}>
            <ArrowLeft size={14} /> Back to Homepage
          </button>
          <span className="page-hero-label">{data.tag}</span>
          <h1 style={{
            fontFamily: 'var(--font-display)',
            fontSize: 'clamp(2rem, 5vw, 4rem)',
            fontWeight: 900,
            textTransform: 'uppercase',
            color: '#fff',
            margin: '0.5rem 0 1rem',
            lineHeight: 1.0,
            letterSpacing: '-0.01em',
            maxWidth: '800px',
          }}>
            {data.title}
          </h1>
          <p style={{ fontFamily: 'var(--font-body)', fontSize: '1rem', color: 'rgba(255,255,255,0.7)', maxWidth: '640px', lineHeight: 1.7 }}>
            {data.overview}
          </p>
        </div>
      </div>

      {/* Benefits Section */}
      <section className="content-section">
        <div className="container">
          <div style={{ marginBottom: '2.5rem' }}>
            <span className="section-badge" style={{ marginBottom: '0.75rem', display: 'block' }}>Key Benefits</span>
            <h2 className="section-title">Core Operational Advantages</h2>
          </div>
          <div className="content-grid-3">
            {data.benefits.map((b) => (
              <div key={b.num} className="content-card">
                <div className="content-card-num">{b.num}</div>
                <h3 className="content-card-title" style={{ fontSize: '1.25rem' }}>{b.title}</h3>
                <p className="content-card-body">{b.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ── ACCENT IMAGE + APPLICATIONS — split layout ── */}
      <section className="content-section" style={{ borderTop: '1px solid var(--border-color)', padding: 0 }}>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '2px' }}>
          {/* Image panel */}
          <div style={{ overflow: 'hidden', position: 'relative', minHeight: '400px' }}>
            <img
              src={data.accentImage}
              alt={data.title + ' operations'}
              style={{ width: '100%', height: '100%', objectFit: 'cover', objectPosition: 'center', display: 'block' }}
            />
            <div style={{ position: 'absolute', inset: 0, background: 'linear-gradient(to right, rgba(0,0,0,0.2) 0%, transparent 60%)' }} />
          </div>

          {/* Applications */}
          <div className="content-card" style={{ padding: '3rem 2.5rem', display: 'flex', flexDirection: 'column', justifyContent: 'center' }}>
            <span className="section-badge" style={{ marginBottom: '1rem', display: 'block' }}>Applications</span>
            <h2 className="section-title" style={{ fontSize: 'clamp(1.4rem, 2.5vw, 2rem)', marginBottom: '1.75rem' }}>Primary Sector Use Cases</h2>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
              {data.applications.map((app, idx) => (
                <div key={idx} style={{ display: 'flex', alignItems: 'flex-start', gap: '0.75rem' }}>
                  <Check size={17} style={{ color: 'var(--text-primary)', marginTop: '0.15rem', flexShrink: 0 }} />
                  <span style={{ fontSize: '0.95rem', color: 'var(--text-secondary)', lineHeight: 1.6 }}>{app}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* Case Study Section */}
      <section className="content-section" style={{ background: 'var(--bg-dark)', borderTop: '1px solid var(--border-color)' }}>
        <div className="container">
          <div className="section-header">
            <span className="section-badge">Case File</span>
            <h2 className="section-title">{data.caseStudy.title}</h2>
          </div>

          <div className="content-grid-3">
            <div className="content-card">
              <div className="content-card-num">01 / CHALLENGE</div>
              <h3 className="content-card-title" style={{ fontSize: '1.15rem' }}>Operating Obstacle</h3>
              <p className="content-card-body">{data.caseStudy.challenge}</p>
            </div>

            <div className="content-card">
              <div className="content-card-num">02 / SOLUTION</div>
              <h3 className="content-card-title" style={{ fontSize: '1.15rem' }}>Deployed Methodology</h3>
              <p className="content-card-body">{data.caseStudy.solution}</p>
            </div>

            <div className="content-card">
              <div className="content-card-num">03 / RESULTS &amp; IMPACT</div>
              <h3 className="content-card-title" style={{ fontSize: '1.15rem' }}>Verified Deliverables</h3>
              <p className="content-card-body" style={{ color: '#ffffff', fontWeight: 500 }}>{data.caseStudy.results}</p>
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
              Contact Us <ArrowRight size={14} />
            </button>
          </div>
        </div>
      </section>
    </div>
  );
}
