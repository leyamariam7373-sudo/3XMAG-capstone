import React, { useContext } from 'react';
import { AppContext } from '../context/AppContext';
import { useContent } from '../content/useContent';

/** The last box of a case study row: it always leads to the full list. */
export default function ViewAllCasesTile() {
  const { navigateTo } = useContext(AppContext);
  const c = useContent();
  const photo = c.image('cases.section.all_photo');

  return (
    <a
      className="case-tile"
      href="/case-studies"
      onClick={(e) => { e.preventDefault(); navigateTo('case-studies'); }}
    >
      <img src={photo.src} alt={photo.alt} />
      <div className="case-tile-overlay" />
      <div className="case-tile-body">
        {/* Same style as the "Read Case Study →" links on the other tiles */}
        <span className="case-tile-cta">{c.text('cases.section.all')} →</span>
      </div>
    </a>
  );
}
