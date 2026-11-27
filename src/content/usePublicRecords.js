/**
 * The published projects and case studies the website shows. In the admin preview they are replaced by what the
 * editor sends. While no database is connected (or before migration 002), the built-in samples are shown.
 */
import { useEffect, useState } from 'react';
import { getPublishedProjects } from '../lib/repositories/projectRepository.js';
import { getPublishedCaseStudies } from '../lib/repositories/caseStudyRepository.js';
import { SAMPLE_PROJECTS, SAMPLE_PUBLIC_CASE_STUDIES } from './sampleRecords.js';

const resolve = (result, samples) => {
  if (result.status === 'ok') return { status: 'ok', items: result.items };
  if (result.status === 'unavailable') return { status: 'ok', items: samples };
  // A failed request must not bring back samples: something the owner removed has to stay removed.
  return { status: 'error', items: [] };
};

const LOADING = { status: 'loading', items: [] };

export function usePublicRecords(paused) {
  const [projects, setProjects] = useState(LOADING);
  const [caseStudies, setCaseStudies] = useState(LOADING);

  useEffect(() => {
    if (paused) return undefined; // in the admin console: fetch again on returning to the website
    let active = true;
    getPublishedProjects().then((r) => { if (active) setProjects(resolve(r, SAMPLE_PROJECTS)); });
    getPublishedCaseStudies().then((r) => { if (active) setCaseStudies(resolve(r, SAMPLE_PUBLIC_CASE_STUDIES)); });
    return () => { active = false; };
  }, [paused]);

  return { projects, caseStudies };
}
