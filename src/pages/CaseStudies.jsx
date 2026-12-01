import React, { useContext, useState } from 'react';
import { ArrowLeft, ArrowRight, ExternalLink } from 'lucide-react';
import { AppContext } from '../context/AppContext';
import { useCategories } from '../context/CategoryContext';
import { useContent } from '../content/useContent';
import CaseStudyCard from '../components/CaseStudyCard';
import { SECTOR_FILTERS, inSector, findBySlug, formatDate, safeUrl, linksOf, splitValue } from '../content/caseStudyModel.js';

const FILTER_KEYS = { all: 'cases.filter_all', cat_mining: 'cases.filter_mining', cat_defense: 'cases.filter_defense', cat_environmental: 'cases.filter_env' };

/** The survey photo with the anomaly heatmap laid over it: drag the slider to compare. */
function HeatmapViewer({ study }) {
  const [reveal, setReveal] = useState(50);
  const c = useContent();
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
          <span>{c.text('cases.article.slider_photo')}</span>
          <input type="range" min="0" max="100" value={reveal} onChange={(e) => setReveal(Number(e.target.value))} aria-label="Compare survey photo and heatmap" />
          <span>{c.text('cases.article.slider_heatmap')}</span>
        </label>
      )}
      <figcaption>{study.heatmap_alt || c.text('cases.article.map_caption')}</figcaption>
    </figure>
  );
}

function Article({ study, categoryName }) {
  const { navigateTo } = useContext(AppContext);
  const c = useContent();
  const facts = [
    [c.text('cases.article.fact_organization'), study.organization],
    [c.text('cases.article.fact_sector'), categoryName],
    [c.text('cases.article.fact_method'), study.method],
    [c.text('cases.article.fact_tags'), study.method_tags],
    [c.text('cases.article.fact_location'), study.location],
    [c.text('cases.article.fact_date'), formatDate(study.survey_date)],
    [c.text('cases.article.fact_altitude'), study.flight_altitude],
    [c.text('cases.article.fact_sensor'), study.sensor_array],
    [c.text('cases.article.fact_attribution'), study.attribution],
  ].filter(([, v]) => v);
  // A paragraph in the findings that starts with "Value:" is shown as its own section.
  const [findings, value] = splitValue(study.results);
  const sections = [
    [c.text('industries.common.challenge_heading'), study.challenge],
    [c.text('industries.common.solution_heading'), study.methodology],
    [c.text('industries.common.results_heading'), findings],
    [c.text('industries.common.value_heading'), value],
    [c.text('cases.article.limits'), study.limits],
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
          <h1>{study.title}</h1>
        </div>
        {study.image_credit && <span className="case-image-credit">{c.text('cases.article.image_credit')}: {study.image_credit}</span>}
      </div>

      <section className="content-section case-article">
        <div className="container case-layout">
          <button type="button" onClick={() => navigateTo('case-studies')} className="btn-arrow case-back">
            <ArrowLeft size={14} aria-hidden="true" /> {c.text('cases.article.back')}
          </button>
          {study.summary && <p className="case-lead">{study.summary}</p>}
          {(facts.length > 0 || links.length > 0) && (
            <div className="case-meta">
              {facts.length > 0 && (
                <dl className="case-facts">
                  {facts.map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}
                </dl>
              )}
              {links.length > 0 && (
                <ul className="case-links" aria-label="Related links">
                  {links.map((l, i) => (
                    <li key={`${l.url}-${i}`}>
                      <a href={l.url} target="_blank" rel="noopener noreferrer">
                        {l.label || l.site} <ExternalLink size={13} aria-hidden="true" />
                      </a>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}
          <div className="case-grid">
            {sections.map(([heading, body]) => (
              <div className="case-row" key={heading}>
                <h2>{heading}</h2>
                <p>{body}</p>
              </div>
            ))}
          </div>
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
  if (caseStudiesStatus === 'loading') notice = c.text('cases.notice_loading');
  else if (caseStudiesStatus === 'error') notice = c.text('cases.notice_error');
  else if (caseSlug) notice = c.text('cases.notice_missing');
  else if (!visible.length) notice = c.text('cases.notice_empty');

  const newsUrl = safeUrl(c.text('cases.media.link_url'));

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
                {FILTER_KEYS[f.id] ? c.text(FILTER_KEYS[f.id]) : f.label}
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

      <section className="case-media" aria-label="In the news">
        <div className="container">
          <h2>{c.text('cases.media.headline')}</h2>
          <p>{c.text('cases.media.summary')}</p>
          {newsUrl && (
            <a className="btn-arrow" href={newsUrl} target="_blank" rel="noopener noreferrer">
              <span>{c.text('cases.media.link_label')}</span>
              <span className="arrow">→</span>
            </a>
          )}
        </div>
      </section>
      {cta}
    </div>
  );
}
