import React, { useContext } from 'react';
import { AppContext } from '../context/AppContext';
import { useContent } from '../content/useContent';
import { useCategories } from '../context/CategoryContext';
import CaseStudyCard from '../components/CaseStudyCard';
import { SECTOR_BY_ROUTE as CASE_SECTOR, inSector, homeTiles } from '../content/caseStudyModel.js';
import { ArrowRight } from 'lucide-react';

const SECTOR_BY_ROUTE = {
  'client-mining': 'mining',
  'client-defense': 'defense',
  'client-env': 'env',
};

/** Everything on an industry page, read from the website content. */
function sectorData(c, id) {
  const k = (name) => c.text(`industries.${id}.${name}`);
  return {
    title: k('title'),
    // one text box in the editor; an empty line starts a new paragraph
    paragraphs: k('overview').split(/\n\s*\n/).map((paragraph) => paragraph.trim()).filter(Boolean),
    cta: k('cta'),
    heroImage: c.image(`industries.${id}.photo`),
    accentImage: c.image(`industries.${id}.accent_photo`),
  };
}

export default function ClientPage() {
  const { currentRoute, navigateTo, publicCaseStudies = [] } = useContext(AppContext);
  const c = useContent();
  const { getCategoryName } = useCategories();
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
          <h1 style={{
            fontFamily: 'var(--font-display)',
            fontSize: 'clamp(2rem, 5vw, 4rem)',
            fontWeight: 900,
            textTransform: 'uppercase',
            color: '#fff',
            margin: 0,
            lineHeight: 1.0,
            letterSpacing: '-0.01em',
            maxWidth: '800px',
          }}>
            {data.title}
          </h1>
        </div>
      </div>

      {/* ── THE EXPLANATION, beside the industry's second photo ── */}
      <section className="content-section">
        <div className="container sector-detail">
          <div>
            {data.paragraphs.map((paragraph) => <p key={paragraph}>{paragraph}</p>)}
          </div>
          <img src={data.accentImage.src} alt={data.accentImage.alt} />
        </div>
      </section>

      {/* Published case studies in this sector */}
      {related.length > 0 && (
        <section className="cases-section cases-related" id="related-cases">
          <div className="container">
            <div className="section-header" style={{ marginBottom: '2rem' }}>
              <h2 className="section-title">{c.text('cases.page.related')}</h2>
              {c.text('cases.page.related_text') && <p className="section-subtitle" style={{ marginTop: '0.75rem', whiteSpace: 'pre-line' }}>{c.text('cases.page.related_text')}</p>}
            </div>
          </div>
          {/* One large case study from this industry (featured first), edge to edge */}
          <div className="cases-grid cases-grid--page">
            {homeTiles(related, 1).map((study) => <CaseStudyCard key={study.id} study={study} categoryName={getCategoryName(study.sector)} readLabel={c.text('cases.section.read')} />)}
          </div>
          <div className="container cases-all-link">
            <button type="button" className="btn-arrow" onClick={() => navigateTo('case-studies')}>
              <span>{c.text('cases.section.all')}</span>
              <span className="arrow">→</span>
            </button>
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
