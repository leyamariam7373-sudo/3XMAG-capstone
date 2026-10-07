import React, { useContext } from 'react';
import { AppContext } from '../context/AppContext';
import { Award, Eye, Target, BookOpen, ShieldCheck, Cpu, ArrowRight } from 'lucide-react';

export default function About() {
  const { navigateTo } = useContext(AppContext);

  const values = [
    { title: 'Sub-Nanotesla Precision', desc: 'We calibrate every sensor payload to isolate motor magnetic signatures, capturing variations down to the sub-nanotesla level.', icon: <Target className="val-icon" /> },
    { title: 'Safety & Autonomy First', desc: 'By deploying autonomous low-altitude UAV flight grids, we completely remove operators from high-risk terrain traverses.', icon: <ShieldCheck className="val-icon" /> },
    { title: 'Open Innovation', desc: 'We partner with leading academic research centers and defense coalitions to test and benchmark next-generation magnetic arrays.', icon: <BookOpen className="val-icon" /> },
    { title: 'Complete Integrity', desc: 'We guarantee clean chains of custody, delivering survey-grade geotagged GIS formats ready for immediate drill scoping.', icon: <Award className="val-icon" /> },
  ];

  const partnerships = [
    { organization: 'Carleton University Science Labs', project: 'Quantum Sensor Benchmarking', summary: 'Collaborating on miniature vapor-cell magnetometer field calibrations and payload stabilization.' },
    { organization: 'Invest Ottawa Innovation Hub', project: 'UAV Pilot Infrastructure', summary: 'Piloting regional environmental remote sensing operations and geological dataset testing.' },
    { organization: 'Mer Bleue Wetlands Project', project: 'Triaxial Magnetometry Validation', summary: 'Demonstrating drone-based magnetometer capabilities to detect legacy unexploded ordnance in Ottawa.' },
  ];

  return (
    <div className="about-page page-layout">

      {/* Hero */}
      <section className="page-hero text-center">
        <div className="container">
          <span className="page-hero-label">About 3XMAG</span>
          <h1 className="page-hero-title" style={{ margin: '0 auto 1.5rem' }}>
            Pioneering High-Resolution Aerial Diagnostics
          </h1>
          <p className="page-hero-subtitle" style={{ margin: '0 auto' }}>
            We specialize in custom multi-sensor UAV integrations, delivering survey-grade geospatial and subsurface data for resource exploration, defense, and environmental monitoring.
          </p>
        </div>
      </section>

      {/* ── FULL-BLEED FIELD IMAGE ── */}
      <div style={{ width: '100%', height: 'clamp(280px, 40vw, 520px)', overflow: 'hidden', position: 'relative' }}>
        <img
          src="/about-drone-field.png"
          alt="3XMAG UAV survey drone flying over Canadian Shield terrain"
          style={{ width: '100%', height: '100%', objectFit: 'cover', objectPosition: 'center 40%', display: 'block' }}
        />
        <div style={{ position: 'absolute', inset: 0, background: 'linear-gradient(to bottom, rgba(0,0,0,0.2) 0%, rgba(0,0,0,0.55) 100%)' }} />
      </div>

      {/* Mission & Background — with sensor image on right */}
      <section className="content-section">
        <div className="container">
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '2px', alignItems: 'stretch' }}>
            {/* Background card */}
            <div className="content-card" style={{ gridColumn: '1 / 2' }}>
              <h3 className="content-card-title">Our Background</h3>
              <p className="content-card-body">
                Founded by Carleton University graduate Pablo Arzate, 3XMAG Technologies Inc. was established in Ottawa, Canada, to address the high costs and safety hazards associated with regional manned helicopter flights and manual ground surveys.
              </p>
              <p className="content-card-body" style={{ marginTop: '1rem' }}>
                By designing active motor isolation systems and mounting sensitive triaxial magnetic arrays on lightweight drones, we successfully introduced survey-grade diagnostics to mineral exploration, defense remediation, and forestry canopy audits.
              </p>
            </div>

            {/* Mission card */}
            <div className="content-card" style={{ gridColumn: '2 / 3' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', marginBottom: '1rem' }}>
                <Eye size={20} style={{ color: 'var(--text-primary)' }} />
                <h3 className="content-card-title" style={{ margin: 0 }}>Our Mission</h3>
              </div>
              <p className="content-card-body" style={{ fontStyle: 'italic', fontSize: '0.95rem', color: '#fff', marginBottom: '1.5rem' }}>
                "To make high-resolution geophysical and remote sensing insights safe, accessible, and immediately actionable using autonomous drone technology."
              </p>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
                {[
                  'Deliver scientific-grade subsurface datasets.',
                  'Map legacy unexploded ordnance to protect land safety.',
                  'Automate low-altitude sweeps to replace ground grid crawls.',
                ].map((text, i) => (
                  <div key={i} style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', fontSize: '0.88rem', color: 'var(--text-secondary)' }}>
                    <span style={{ color: 'var(--text-tertiary)', fontFamily: 'var(--font-body)', fontSize: '0.75rem' }}>0{i + 1}</span>
                    <span>{text}</span>
                  </div>
                ))}
              </div>
            </div>

            {/* Sensor image card */}
            <div style={{ gridColumn: '3 / 4', overflow: 'hidden', minHeight: '320px', position: 'relative' }}>
              <img
                src="/about-sensor-detail.png"
                alt="Triaxial magnetometer sensor on UAV boom"
                style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }}
              />
              <div style={{ position: 'absolute', inset: 0, background: 'linear-gradient(to top, rgba(0,0,0,0.6) 0%, transparent 60%)' }} />
              <div style={{ position: 'absolute', bottom: '1.25rem', left: '1.25rem', right: '1.25rem' }}>
                <span style={{ fontFamily: 'var(--font-display)', fontSize: '0.7rem', letterSpacing: '0.1em', textTransform: 'uppercase', color: 'rgba(255,255,255,0.5)' }}>
                  Triaxial Fluxgate Array
                </span>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Core Values */}
      <section className="content-section" style={{ background: 'var(--bg-dark)' }}>
        <div className="container">
          <div className="section-header text-center">
            <span className="section-badge">Core Principles</span>
            <h2 className="section-title">What Drives Our Engineering</h2>
          </div>
          <div className="content-grid-2">
            {values.map((val, idx) => (
              <div key={idx} className="content-card">
                <h3 className="content-card-title" style={{ fontSize: '1.15rem' }}>{val.title}</h3>
                <p className="content-card-body">{val.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ── ATMOSPHERIC BANNER IMAGE ── */}
      <div style={{ width: '100%', height: 'clamp(200px, 28vw, 380px)', overflow: 'hidden', position: 'relative' }}>
        <img
          src="/about-drone-field.png"
          alt="Aerial survey operations"
          style={{ width: '100%', height: '100%', objectFit: 'cover', objectPosition: 'center 65%', display: 'block', filter: 'brightness(0.6)' }}
        />
        <div style={{ position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
          <div style={{ textAlign: 'center' }}>
            <p style={{ fontFamily: 'var(--font-display)', fontSize: 'clamp(1.5rem, 3vw, 2.5rem)', fontWeight: 900, textTransform: 'uppercase', letterSpacing: '0.06em', color: '#fff', lineHeight: 1.1 }}>
              Deployed Across<br />Canada & North America
            </p>
          </div>
        </div>
      </div>

      {/* Partnerships */}
      <section className="content-section">
        <div className="container">
          <div className="section-header">
            <span className="section-badge">R&D Network</span>
            <h2 className="section-title">Research &amp; Industry Partnerships</h2>
            <p className="section-subtitle">Collaborating with academic institutes and scientific panels to push remote sensing boundaries.</p>
          </div>
          <div className="content-grid-3">
            {partnerships.map((p, idx) => (
              <div key={idx} className="content-card">
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '0.5rem' }}>
                  <Cpu size={16} style={{ color: 'var(--text-tertiary)' }} />
                  <h4 style={{ fontFamily: 'var(--font-display)', fontSize: '1.1rem', fontWeight: 700, color: '#fff', textTransform: 'uppercase' }}>{p.organization}</h4>
                </div>
                <div className="content-card-num" style={{ margin: '0.5rem 0' }}>{p.project}</div>
                <p className="content-card-body">{p.summary}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* CTA */}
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
