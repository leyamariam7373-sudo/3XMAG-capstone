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
      {/* ── OPENING PHOTO with the page title on it, as on the other pages ── */}
      <section className="about-hero">
        <img src={photo.src} alt={photo.alt} />
        <div className="about-hero-shade" />
        <div className="container">
          <h1 className="page-hero-title">{c.text('methods.common.title')}</h1>
        </div>
      </section>

      <section className="content-section" id="method-detail">
        <div className="container">
          {/* Flagship method */}
          <div style={{ marginBottom: '4rem' }}>
            <h2 className="section-title" style={{ marginBottom: '1rem' }}>{c.text('methods.mag.page_title')}</h2>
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
