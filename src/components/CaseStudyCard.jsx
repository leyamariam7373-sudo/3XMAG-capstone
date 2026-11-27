import React, { useContext } from 'react';
import { AppContext } from '../context/AppContext';
import { safeUrl } from '../content/caseStudyModel.js';

/**
 * One case study tile. An external report opens in a new tab; a written case study opens its page.
 */
export default function CaseStudyCard({ study, categoryName, readLabel = 'Read Case Study →' }) {
  const { openCaseStudy } = useContext(AppContext);
  const external = study.mode === 'external' ? safeUrl(study.external_url) : '';
  const tag = [study.tag || categoryName, study.organization].filter(Boolean).join(' · ');

  const body = (
    <>
      {study.cover_image && <img src={study.cover_image} alt={study.cover_alt || study.title} />}
      <div className="case-tile-overlay" />
      <div className="case-tile-body">
        {tag && <span className="case-tile-tag">{tag}</span>}
        <h4 className="case-tile-title">{study.title}</h4>
        {study.summary && <p className="case-tile-desc">{study.summary}</p>}
        <span className="case-tile-cta">{external ? 'Open Report ↗' : readLabel}</span>
      </div>
    </>
  );

  return external ? (
    <a className="case-tile" href={external} target="_blank" rel="noopener noreferrer">{body}</a>
  ) : (
    <a
      className="case-tile"
      href={`/case-studies/${study.slug}`}
      onClick={(e) => { e.preventDefault(); openCaseStudy(study.slug); }}
    >
      {body}
    </a>
  );
}
