import React, { useContext } from 'react';
import { AppContext } from '../context/AppContext';
import { useContent } from '../content/useContent';
import TimelineVisualizer from '../components/TimelineVisualizer';
import { Target, Layers, Activity, ArrowRight, Clipboard, HelpCircle } from 'lucide-react';

export default function Procedures() {
  const { navigateTo } = useContext(AppContext);

  const c = useContent();

  const methodsList = [
    ['method-uav-mag', Target],
    ['method-lidar', Layers],
    ['method-radiometrics', Activity],
  ].map(([route, Icon], i) => ({
    route,
    title: c.text(`procedures.method${i + 1}_title`),
    desc: c.text(`procedures.method${i + 1}_desc`),
    icon: <Icon size={28} className="method-icon-procedures" />,
  }));

  return (
    <div className="procedures-page page-layout" id="procedures">
      {/* Centered Page Hero Banner */}
      <section className="client-hero centered" style={{ background: 'linear-gradient(135deg, #e9effd 0%, #d1dbed 100%)', color: 'var(--text-secondary)', textAlign: 'center' }}>
        <div className="container">
          <div className="client-hero-content animate-fade-in">
            <span className="hero-badge">{c.text('procedures.badge')}</span>
            <div className="hero-title-wrapper">
              <Clipboard size={48} className="sector-page-icon env" style={{ color: 'var(--accent-primary)', background: 'rgba(0, 86, 179, 0.05)' }} />
              <h1 className="hero-title">{c.text('procedures.title')}</h1>
            </div>
            <p className="hero-subtitle">{c.text('procedures.intro')}</p>
            <button onClick={() => navigateTo('contact')} className="btn btn-primary" style={{ marginTop: '1.5rem' }}>
              {c.text('procedures.cta')} <ArrowRight size={14} />
            </button>
          </div>
        </div>
      </section>

      {/* Overview Block */}
      <section className="procedures-intro-section" style={{ padding: '5rem 0 3rem 0' }}>
        <div className="container">
          <div className="card" style={{ padding: '3rem', borderLeft: '4px solid var(--accent-primary)' }}>
            <h3 style={{ fontSize: '1.5rem', marginBottom: '1rem', color: 'var(--text-primary)' }}>{c.text('procedures.framework_heading')}</h3>
            <p style={{ color: 'var(--text-secondary)', lineHeight: '1.7', fontSize: '0.95rem' }}>{c.text('procedures.framework_p1')}</p>
            <p style={{ color: 'var(--text-secondary)', lineHeight: '1.7', fontSize: '0.95rem', marginTop: '1rem' }}>{c.text('procedures.framework_p2')}</p>
          </div>
        </div>
      </section>

      {/* Delivery Timeline Component */}
      <section id="procedures-timeline" className="timeline-section-wrapper" style={{ padding: '3rem 0 5rem 0' }}>
        <div className="container">
          <TimelineVisualizer />
        </div>
      </section>

      {/* Methods and Capabilities Directory */}
      <section className="methods-directory-section" style={{ padding: '4rem 0 5rem 0', background: 'rgba(244, 247, 252, 0.5)', borderTop: '1px solid var(--border-color)', borderBottom: '1px solid var(--border-color)' }}>
        <div className="container">
          <div className="section-header text-center">
            <span className="section-badge">{c.text('procedures.methods_badge')}</span>
            <h2 className="section-title">{c.text('procedures.methods_heading')}</h2>
            <p className="section-subtitle">{c.text('procedures.methods_subtitle')}</p>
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
                  {c.text('procedures.method_link')} <ArrowRight size={12} />
                </button>
              </div>
            ))}
          </div>

          <div style={{ marginTop: '3rem', display: 'flex', justifyContent: 'center' }}>
            <button onClick={() => navigateTo('contact')} className="btn btn-primary">
              {c.text('procedures.cta')} <ArrowRight size={14} />
            </button>
          </div>
        </div>
      </section>

      {/* Call to Action Banner */}
      <section className="cta-banner-section text-center">
        <div className="container">
          <h2 className="cta-banner-title">
            {c.text('wizard.header_title')}
          </h2>
          <div className="cta-banner-actions">
            <button onClick={() => navigateTo('contact')} className="btn btn-primary">
              {c.text('procedures.cta')} <ArrowRight size={14} />
            </button>
          </div>
        </div>
      </section>
    </div>
  );
}
