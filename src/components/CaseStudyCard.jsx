import React, { useContext } from 'react';
import { AppContext } from '../context/AppContext';

/**
 * One case study tile. It opens the case study's page.
 */
export default function CaseStudyCard({ study, categoryName, readLabel = 'Read Case Study →' }) {
  const { openCaseStudy } = useContext(AppContext);
  const tag = [categoryName, study.organization].filter(Boolean).join(' · ');

  return (
    <a
      className="case-tile"
      href={`/case-studies/${study.slug}`}
      onClick={(e) => { e.preventDefault(); openCaseStudy(study.slug); }}
    >
      {study.cover_image && <img src={study.cover_image} alt={study.cover_alt || study.title} />}
      <div className="case-tile-overlay" />
      <div className="case-tile-body">
        {tag && <span className="case-tile-tag">{tag}</span>}
        <h4 className="case-tile-title">{study.title}</h4>
        {study.summary && <p className="case-tile-desc">{study.summary}</p>}
        <span className="case-tile-cta">{readLabel}</span>
      </div>
    </a>
  );
}
