import React, { useContext } from 'react';
import { AppContext } from '../context/AppContext';
import { useContent } from '../content/useContent';
import CaseStudyCard from '../components/CaseStudyCard';
import { SECTOR_BY_ROUTE as CASE_SECTOR, inSector } from '../content/caseStudyModel.js';
import { ArrowLeft, ArrowRight, Check } from 'lucide-react';

const SECTOR_BY_ROUTE = {
  'client-mining': 'mining',
  'client-defense': 'defense',
  'client-env': 'env',
  'client-collab': 'collab',
};

/** Everything on a sector page, read from the website content. */
function sectorData(c, id) {
  const k = (name) => c.text(`industries.${id}.${name}`);
  return {
    title: k('title'),
    tag: k('tag'),
    overview: k('overview'),
    highlight: k('highlight'),
    cta: k('cta'),
    heroImage: c.image(`industries.${id}.photo`),
    accentImage: c.image(`industries.${id}.accent_photo`),
    benefits: [1, 2, 3].map((n) => ({ num: `0${n}`, title: k(`card${n}_title`), desc: k(`card${n}_desc`) })),
    applications: c.lines(`industries.${id}.applications`),
    caseStudy: { title: k('case_title'), challenge: k('case_challenge'), solution: k('case_solution'), results: k('case_results') },
  };
}

export default function ClientPage() {
  const { currentRoute, navigateTo, publicCaseStudies = [] } = useContext(AppContext);
  const c = useContent();
  const sector = SECTOR_BY_ROUTE[currentRoute];
  const data = sector ? sectorData(c, sector) : null;
  const related = sector ? inSector(publicCaseStudies, CASE_SECTOR[currentRoute]) : [];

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
    <div className="client-page page-layout" id="client-page">

      {/* ── CINEMATIC HERO IMAGE ── */}
      <div style={{ width: '100%', height: 'clamp(300px, 45vw, 580px)', overflow: 'hidden', position: 'relative' }}>
        <img
          src={data.heroImage.src}
          alt={data.heroImage.alt}
          style={{ width: '100%', height: '100%', objectFit: 'cover', objectPosition: 'center', display: 'block' }}
        />
        <div style={{ position: 'absolute', inset: 0, background: 'linear-gradient(to bottom, rgba(0,0,0,0.3) 0%, rgba(0,0,0,0.75) 100%)' }} />
        {/* Text overlay */}
        <div style={{ position: 'absolute', inset: 0, display: 'flex', flexDirection: 'column', justifyContent: 'flex-end', padding: '3rem 2.5rem' }}>
          <button onClick={() => navigateTo('home')} className="back-btn" style={{ alignSelf: 'flex-start', marginBottom: '1.5rem' }}>
            <ArrowLeft size={14} /> {c.text('industries.common.back')}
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
          {data.highlight && <p className="sector-highlight">{data.highlight}</p>}
        </div>
      </div>

      {/* Benefits Section */}
      <section className="content-section">
        <div className="container">
          <div style={{ marginBottom: '2.5rem' }}>
            <span className="section-badge" style={{ marginBottom: '0.75rem', display: 'block' }}>{c.text('industries.common.cards_badge')}</span>
            <h2 className="section-title">{c.text('industries.common.cards_heading')}</h2>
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
              src={data.accentImage.src}
              alt={data.accentImage.alt}
              style={{ width: '100%', height: '100%', objectFit: 'cover', objectPosition: 'center', display: 'block' }}
            />
            <div style={{ position: 'absolute', inset: 0, background: 'linear-gradient(to right, rgba(0,0,0,0.2) 0%, transparent 60%)' }} />
          </div>

          {/* Applications */}
          <div className="content-card" style={{ padding: '3rem 2.5rem', display: 'flex', flexDirection: 'column', justifyContent: 'center' }}>
            <span className="section-badge" style={{ marginBottom: '1rem', display: 'block' }}>{c.text('industries.common.apps_badge')}</span>
            <h2 className="section-title" style={{ fontSize: 'clamp(1.4rem, 2.5vw, 2rem)', marginBottom: '1.75rem' }}>{c.text('industries.common.apps_heading')}</h2>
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
      {data.caseStudy.title && (
      <section className="content-section" style={{ background: 'var(--bg-dark)', borderTop: '1px solid var(--border-color)' }}>
        <div className="container">
          <div className="section-header">
            <span className="section-badge">{c.text('industries.common.case_badge')}</span>
            <h2 className="section-title">{data.caseStudy.title}</h2>
          </div>

          <div className="content-grid-3">
            <div className="content-card">
              <div className="content-card-num">01 / CHALLENGE</div>
              <h3 className="content-card-title" style={{ fontSize: '1.15rem' }}>{c.text('industries.common.challenge_heading')}</h3>
              <p className="content-card-body">{data.caseStudy.challenge}</p>
            </div>

            <div className="content-card">
              <div className="content-card-num">02 / SOLUTION</div>
              <h3 className="content-card-title" style={{ fontSize: '1.15rem' }}>{c.text('industries.common.solution_heading')}</h3>
              <p className="content-card-body">{data.caseStudy.solution}</p>
            </div>

            <div className="content-card">
              <div className="content-card-num">03 / RESULTS &amp; IMPACT</div>
              <h3 className="content-card-title" style={{ fontSize: '1.15rem' }}>{c.text('industries.common.results_heading')}</h3>
              <p className="content-card-body" style={{ color: '#ffffff', fontWeight: 500 }}>{data.caseStudy.results}</p>
            </div>
          </div>
        </div>
      </section>

      )}

      {/* Published case studies in this sector */}
      {related.length > 0 && (
        <section className="cases-section" id="related-cases">
          <div className="cases-header">
            <div>
              <span className="section-badge">{c.text('cases.section.badge')}</span>
              <h2 className="section-title" style={{ marginTop: '0.5rem' }}>{c.text('cases.page.related')}</h2>
            </div>
            <button type="button" className="btn-arrow" onClick={() => navigateTo('case-studies')}>
              <span className="arrow">→</span>
              <span>{c.text('cases.section.all')}</span>
            </button>
          </div>
          <div className="cases-grid cases-grid--page">
            {related.map((study) => <CaseStudyCard key={study.id} study={study} readLabel={c.text('cases.section.read')} />)}
          </div>
        </section>
      )}

      {/* Bottom CTA */}
      <section className="cta-banner-section text-center">
        <div className="container">
          <h2 className="cta-banner-title">
            {c.text('wizard.header_title')}
          </h2>
          <div className="cta-banner-actions">
            <button onClick={() => navigateTo('contact')} className="btn btn-primary">
              {data.cta} <ArrowRight size={14} />
            </button>
          </div>
        </div>
      </section>
    </div>
  );
}
