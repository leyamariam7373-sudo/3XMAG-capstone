import React, { useContext, useState } from 'react';
import { ArrowLeft, ArrowRight, ExternalLink } from 'lucide-react';
import { AppContext } from '../context/AppContext';
import { useCategories } from '../context/CategoryContext';
import { useContent } from '../content/useContent';
import CaseStudyCard from '../components/CaseStudyCard';
import { SECTOR_FILTERS, inSector, findBySlug, formatDate, safeUrl, linksOf } from '../content/caseStudyModel.js';

/** The survey photo with the anomaly heatmap laid over it: drag the slider to compare. */
function HeatmapViewer({ study }) {
  const [reveal, setReveal] = useState(50);
  const photo = study.cover_image;
  const heatmap = study.heatmap_image;
  if (!heatmap) return null;
  return (
    <figure className="case-viewer">
      <div className="case-viewer-stage">
        {photo && <img src={photo} alt={study.cover_alt || study.title} />}
        <img
          src={heatmap}
          alt={study.heatmap_alt || `${study.title} survey heatmap`}
          className={photo ? 'case-viewer-top' : ''}
          style={photo ? { clipPath: `inset(0 ${100 - reveal}% 0 0)` } : undefined}
        />
      </div>
      {photo && (
        <label className="case-viewer-control">
          <span>Survey photo</span>
          <input type="range" min="0" max="100" value={reveal} onChange={(e) => setReveal(Number(e.target.value))} aria-label="Compare survey photo and heatmap" />
          <span>Heatmap</span>
        </label>
      )}
      <figcaption>{study.heatmap_alt || 'Magnetic survey map'}</figcaption>
    </figure>
  );
}

function Article({ study, categoryName }) {
  const { navigateTo } = useContext(AppContext);
  const c = useContent();
  const facts = [
    ['Client / organization', study.organization],
    ['Sector', categoryName],
    ['Survey method', study.method],
    ['Method tags', study.method_tags],
    ['Location', study.location],
    ['Survey date', formatDate(study.survey_date)],
    ['Flight altitude', study.flight_altitude],
    ['Sensor array', study.sensor_array],
    ['Attribution', study.attribution],
  ].filter(([, v]) => v);
  // A paragraph in the findings that starts with "Value:" is shown as its own section.
  const [findings, value] = String(study.results || '').split(/\n\s*Value:\s*/);
  const sections = [
    [c.text('industries.common.challenge_heading'), study.challenge],
    [c.text('industries.common.solution_heading'), study.methodology],
    [c.text('industries.common.results_heading'), findings],
    [c.text('industries.common.value_heading'), value],
    ['Limits', study.limits],
  ].filter(([, body]) => body);
  // Only ordinary web links are shown. Without a label, the site the link goes to is used.
  const links = linksOf(study)
    .map((l) => ({ url: safeUrl(l.url), label: l.label }))
    .filter((l) => l.url)
    .map((l) => ({ ...l, site: new URL(l.url).hostname.replace(/^www\./, '') }));

  return (
    <article>
      <div className="case-hero">
        {study.cover_image && <img src={study.cover_image} alt={study.cover_alt || study.title} />}
        <div className="case-hero-shade" />
        <div className="case-hero-text">
          <button type="button" onClick={() => navigateTo('case-studies')} className="back-btn">
            <ArrowLeft size={14} /> All case studies
          </button>
          {categoryName && <span className="page-hero-label">{categoryName}</span>}
          <h1>{study.title}</h1>
        </div>
        {study.image_credit && <span className="case-image-credit">Image: {study.image_credit}</span>}
      </div>

      <section className="content-section">
        <div className="container">
          {facts.length > 0 && (
            <dl className="case-facts">
              {facts.map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}
            </dl>
          )}
          {study.summary && <p className="case-abstract">{study.summary}</p>}
          {sections.map(([heading, body], i) => (
            <div className="content-card case-narrative" key={heading}>
              <div className="content-card-num">{`0${i + 1}`}</div>
              <h3 className="content-card-title" style={{ fontSize: '1.25rem' }}>{heading}</h3>
              <p className="content-card-body">{body}</p>
            </div>
          ))}
          {links.length > 0 && (
            <ul className="case-links" aria-label="Related links">
              {links.map((l, i) => (
                <li key={`${l.url}-${i}`}>
                  <a href={l.url} target="_blank" rel="noopener noreferrer">
                    <span>
                      <strong>{l.label || l.site}</strong>
                      {l.label && <small>{l.site}</small>}
                    </span>
                    <ExternalLink size={16} aria-hidden="true" />
                  </a>
                </li>
              ))}
            </ul>
          )}
          <HeatmapViewer study={study} />
        </div>
      </section>
    </article>
  );
}

export default function CaseStudies() {
  const { publicCaseStudies = [], caseStudiesStatus = 'ok', caseSlug, navigateTo } = useContext(AppContext);
  const { getCategoryName } = useCategories();
  const c = useContent();
  const [sector, setSector] = useState('all');
  const study = caseSlug ? findBySlug(publicCaseStudies, caseSlug) : null;
  const nameOf = (id) => (id ? getCategoryName(id) : '');

  const cta = (
    <section className="cta-banner-section text-center">
      <div className="container">
        <h2 className="cta-banner-title">{c.text('wizard.header_title')}</h2>
        <div className="cta-banner-actions">
          <button type="button" onClick={() => navigateTo('contact')} className="btn btn-primary">
            {c.text('home.hero.cta_contact')} <ArrowRight size={14} />
          </button>
        </div>
      </div>
    </section>
  );

  if (study) {
    return (
      <div className="case-study-page page-layout" id="case-study">
        <Article study={study} categoryName={nameOf(study.sector)} />
        {cta}
      </div>
    );
  }

  const visible = inSector(publicCaseStudies, sector);
  let notice = '';
  if (caseStudiesStatus === 'loading') notice = 'Loading case studies…';
  else if (caseStudiesStatus === 'error') notice = 'Case studies are temporarily unavailable. Please try again shortly.';
  else if (caseSlug) notice = 'That case study is no longer available.';
  else if (!visible.length) notice = 'No case studies in this sector yet.';

  return (
    <div className="case-studies-page page-layout" id="case-studies">
      <section className="page-hero text-center" style={{ paddingBottom: '3rem' }}>
        <div className="container">
          <span className="page-hero-label">{c.text('cases.section.badge')}</span>
          <h1 className="page-hero-title" style={{ margin: '0 auto 1rem' }}>{c.text('cases.page.title')}</h1>
          {c.text('cases.page.intro') && <p className="page-hero-subtitle" style={{ margin: '0 auto' }}>{c.text('cases.page.intro')}</p>}
          <div className="map-filter-bar case-filters" role="group" aria-label="Filter by sector">
            {SECTOR_FILTERS.map((f) => (
              <button key={f.id} type="button" aria-pressed={sector === f.id} className={`map-filter-btn ${sector === f.id ? 'active' : ''}`} onClick={() => setSector(f.id)}>
                {f.label}
              </button>
            ))}
          </div>
        </div>
      </section>

      <section className="cases-section">
        {notice && <p className="case-notice" role="status">{notice}</p>}
        <div className="cases-grid cases-grid--page">
          {visible.map((s) => <CaseStudyCard key={s.id} study={s} categoryName={nameOf(s.sector)} readLabel={c.text('cases.section.read')} />)}
        </div>
      </section>
      {cta}
    </div>
  );
}
