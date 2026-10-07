import React, { useContext } from 'react';
import { AppContext } from '../context/AppContext';
import TimelineVisualizer from '../components/TimelineVisualizer';
import { Target, Layers, Activity, ArrowRight, Clipboard, HelpCircle } from 'lucide-react';

const LOREM_SHORT = "Standard flight sweeps are designed using automated ground control stations, ensuring uniform line spacing and safety compliance.";
const LOREM_LONG = "Every UAV survey follows a strict multi-phase operational protocol. We handle the complete pipeline: starting from initial airspace safety audits, coordinating flight waivers with Transport Canada or the FAA, executing low-altitude autonomous sensor sweeps, and performing post-flight geomagnetic corrections and elevation modeling.";

export default function Procedures() {
  const { navigateTo } = useContext(AppContext);

  const methodsList = [
    {
      route: 'method-uav-mag',
      title: 'UAV Aeromagnetics',
      desc: LOREM_SHORT,
      icon: <Target size={28} className="method-icon-procedures" />
    },
    {
      route: 'method-lidar',
      title: 'Forestry LiDAR Analytics',
      desc: LOREM_SHORT,
      icon: <Layers size={28} className="method-icon-procedures" />
    },
    {
      route: 'method-radiometrics',
      title: 'Environmental Radiometrics',
      desc: LOREM_SHORT,
      icon: <Activity size={28} className="method-icon-procedures" />
    }
  ];

  return (
    <div className="procedures-page page-layout">
      {/* Centered Page Hero Banner */}
      <section className="client-hero centered" style={{ background: 'linear-gradient(135deg, #e9effd 0%, #d1dbed 100%)', color: 'var(--text-secondary)', textAlign: 'center' }}>
        <div className="container">
          <div className="client-hero-content animate-fade-in">
            <span className="hero-badge">Standard Operations</span>
            <div className="hero-title-wrapper">
              <Clipboard size={48} className="sector-page-icon env" style={{ color: 'var(--accent-primary)', background: 'rgba(0, 86, 179, 0.05)' }} />
              <h1 className="hero-title">Methods & Procedures</h1>
            </div>
            <p className="hero-subtitle">{LOREM_LONG}</p>
            <button onClick={() => navigateTo('contact')} className="btn btn-primary" style={{ marginTop: '1.5rem' }}>
              Inquire Now <ArrowRight size={14} />
            </button>
          </div>
        </div>
      </section>

      {/* Overview Block */}
      <section className="procedures-intro-section" style={{ padding: '5rem 0 3rem 0' }}>
        <div className="container">
          <div className="card" style={{ padding: '3rem', borderLeft: '4px solid var(--accent-primary)' }}>
            <h3 style={{ fontSize: '1.5rem', marginBottom: '1rem', color: 'var(--text-primary)' }}>Operational Framework & Data Integrity</h3>
            <p style={{ color: 'var(--text-secondary)', lineHeight: '1.7', fontSize: '0.95rem' }}>{LOREM_LONG}</p>
            <p style={{ color: 'var(--text-secondary)', lineHeight: '1.7', fontSize: '0.95rem', marginTop: '1rem' }}>{LOREM_LONG}</p>
          </div>
        </div>
      </section>

      {/* Delivery Timeline Component */}
      <section className="timeline-section-wrapper" style={{ padding: '3rem 0 5rem 0' }}>
        <div className="container">
          <TimelineVisualizer />
        </div>
      </section>

      {/* Methods and Capabilities Directory */}
      <section className="methods-directory-section" style={{ padding: '4rem 0 5rem 0', background: 'rgba(244, 247, 252, 0.5)', borderTop: '1px solid var(--border-color)', borderBottom: '1px solid var(--border-color)' }}>
        <div className="container">
          <div className="section-header text-center">
            <span className="section-badge">Methodology</span>
            <h2 className="section-title">Telemetry & Survey Methods</h2>
            <p className="section-subtitle">{LOREM_SHORT}</p>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '2rem', marginTop: '3rem' }}>
            {methodsList.map((m) => (
              <div key={m.route} className="card" style={{ display: 'flex', flexDirection: 'column', height: '100%' }}>
                <div style={{ background: 'rgba(0, 86, 179, 0.05)', color: 'var(--accent-primary)', width: '56px', height: '56px', borderRadius: 'var(--radius-md)', display: 'flex', alignItems: 'center', justifyContent: 'center', marginBottom: '1.5rem' }}>
                  {m.icon}
                </div>
                <h4 style={{ fontSize: '1.2rem', fontWeight: '700', marginBottom: '0.75rem', color: 'var(--text-primary)' }}>{m.title}</h4>
                <p style={{ fontSize: '0.9rem', color: 'var(--text-tertiary)', lineHeight: '1.6', flexGrow: 1, marginBottom: '1.5rem' }}>{m.desc}</p>
                <button onClick={() => navigateTo(m.route)} className="btn btn-secondary btn-sm" style={{ alignSelf: 'flex-start', marginTop: 'auto', display: 'inline-flex', alignItems: 'center', gap: '0.25rem' }}>
                  View Specifications <ArrowRight size={12} />
                </button>
              </div>
            ))}
          </div>

          <div style={{ marginTop: '3rem', display: 'flex', justifyContent: 'center' }}>
            <button onClick={() => navigateTo('contact')} className="btn btn-primary">
              Inquire Now <ArrowRight size={14} />
            </button>
          </div>
        </div>
      </section>

      {/* Call to Action Banner */}
      <section className="cta-banner-section text-center">
        <div className="container">
          <h2 className="cta-banner-title">
            Ready to launch your aerial survey operation?
          </h2>
          <div className="cta-banner-actions">
            <button onClick={() => navigateTo('contact')} className="btn btn-primary">
              Inquire Now <ArrowRight size={14} />
            </button>
          </div>
        </div>
      </section>
    </div>
  );
}
