import React, { useContext } from 'react';
import { AppContext } from '../context/AppContext';
import { useContent } from '../content/useContent';
import TimelineVisualizer from '../components/TimelineVisualizer';
import { ArrowRight } from 'lucide-react';

// The pages the three method columns lead to.
const METHOD_ROUTES = ['method-uav-mag', 'method-lidar', 'method-radiometrics'];

export default function Procedures() {
  const { navigateTo } = useContext(AppContext);
  const c = useContent();
  const photo = c.image('procedures.photo');

  return (
    <div className="procedures-page page-layout" id="procedures">
      {/* ── OPENING PHOTO with the page title on it, as on the other pages ── */}
      <section className="about-hero">
        <img src={photo.src} alt={photo.alt} />
        <div className="about-hero-shade" />
        <div className="container">
          <h1 className="page-hero-title">{c.text('procedures.title')}</h1>
        </div>
      </section>

      {/* Introduction and framework */}
      <section className="content-section">
        <div className="container">
          <p className="about-lead">{c.text('procedures.intro')}</p>
          <h2 className="section-title">{c.text('procedures.framework_heading')}</h2>
          <p className="proc-text">{c.text('procedures.framework_text')}</p>
        </div>
      </section>

      {/* Delivery timeline */}
      <section id="procedures-timeline" className="content-section">
        <div className="container">
          <TimelineVisualizer />
        </div>
      </section>

      {/* Methods and capabilities */}
      <section className="content-section">
        <div className="container">
          <div className="section-header">
            <h2 className="section-title">{c.text('procedures.methods_heading')}</h2>
            <p className="section-subtitle">{c.text('procedures.methods_subtitle')}</p>
          </div>
          <div className="proc-methods">
            {METHOD_ROUTES.map((route, i) => (
              <div key={route} className="proc-method">
                <h3>{c.text(`procedures.method${i + 1}_title`)}</h3>
                <p>{c.text(`procedures.method${i + 1}_desc`)}</p>
                <button type="button" onClick={() => navigateTo(route)} className="btn-arrow">
                  <span>{c.text('procedures.method_link')}</span>
                  <span className="arrow">→</span>
                </button>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Bottom CTA */}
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
