import React, { useContext } from 'react';
import { AppContext } from '../context/AppContext';
import { useContent } from '../content/useContent';
import { ArrowRight } from 'lucide-react';

// The supporting capabilities, in this order: [title key, description key].
const SUPPORTING = [
  ['methods.mag.card1_title', 'methods.mag.card1_desc'],
  ['methods.mag.card2_title', 'methods.mag.card2_desc'],
  ['methods.mag.card3_title', 'methods.mag.card3_desc'],
  ['methods.lidar.page_title', 'methods.lidar.page_overview'],
  ['methods.radiometrics.page_title', 'methods.radiometrics.page_overview'],
];

/** The Methods page: UAV magnetometry first, then the capabilities that support it. */
export default function Methods() {
  const { navigateTo } = useContext(AppContext);
  const c = useContent();
  const photo = c.image('methods.uav_mag.photo');
  const specs = c.text('methods.mag.specs');

  return (
    <div className="methods-page page-layout">
      {/* Header */}
      <section className="page-hero text-center" style={{ paddingBottom: '3rem' }}>
        <div className="container">
          <span className="page-hero-label">{c.text('methods.common.label')}</span>
          <h1 className="page-hero-title" style={{ margin: '0 auto' }}>
            {c.text('methods.common.title')}
          </h1>
        </div>
      </section>

      {/* ── FLAGSHIP METHOD — full-bleed photo ── */}
      <div
        id="method-detail"
        style={{
          width: '100%',
          height: 'clamp(240px, 38vw, 500px)',
          overflow: 'hidden',
          position: 'relative',
        }}
        className="animate-fade-in"
      >
        <img
          src={photo.src}
          alt={photo.alt}
          style={{ width: '100%', height: '100%', objectFit: 'cover', objectPosition: 'center', display: 'block' }}
        />
        {/* Gradient overlay */}
        <div style={{ position: 'absolute', inset: 0, background: 'linear-gradient(to bottom, rgba(0,0,0,0.15) 0%, rgba(0,0,0,0.65) 100%)' }} />
        {/* Tag overlay */}
        <div style={{ position: 'absolute', bottom: '1.75rem', left: '2.5rem', right: '2.5rem' }}>
          <span style={{ fontFamily: 'var(--font-display)', fontSize: '0.7rem', letterSpacing: '0.12em', textTransform: 'uppercase', color: 'rgba(255,255,255,0.5)', display: 'block', marginBottom: '0.35rem' }}>{c.text('methods.mag.tag')}</span>
          <h2 style={{ fontFamily: 'var(--font-display)', fontSize: 'clamp(1.4rem, 2.5vw, 2.2rem)', fontWeight: 900, textTransform: 'uppercase', color: '#fff', margin: 0, lineHeight: 1.1 }}>{c.text('methods.mag.page_title')}</h2>
        </div>
      </div>

      <section className="content-section">
        <div className="container">
          {/* Flagship description */}
          <div style={{ marginBottom: '4rem' }}>
            <p style={{
              fontFamily: 'var(--font-body)',
              fontSize: '1.05rem',
              color: 'var(--text-secondary)',
              lineHeight: 1.8,
              maxWidth: '820px',
            }}>
              {c.text('methods.mag.page_overview')}
            </p>
            {specs && <p className="method-extra">{specs}</p>}
          </div>

          {/* Supporting capabilities, listed like the steps on the home page */}
          <span className="section-badge" id="method-supporting">{c.text('methods.common.cards_badge')}</span>
          <div className="services-list">
            {SUPPORTING.map(([titleKey, descKey], i) => (
              <div key={titleKey} className="service-item">
                <span className="service-num">{`0${i + 1}`}</span>
                <div className="service-body">
                  <h3 className="service-title">{c.text(titleKey)}</h3>
                  <p className="service-desc">{c.text(descKey)}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Bottom CTA */}
      <section className="cta-banner-section text-center" id="method-cta">
        <div className="container">
          <h2 className="cta-banner-title">
            {c.text('wizard.header_title')}
          </h2>
          <div className="cta-banner-actions">
            <button onClick={() => navigateTo('contact')} className="btn btn-primary">
              {c.text('methods.common.cta')} <ArrowRight size={14} />
            </button>
          </div>
        </div>
      </section>
    </div>
  );
}
