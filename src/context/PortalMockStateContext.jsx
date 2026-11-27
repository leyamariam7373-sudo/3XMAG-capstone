import React, { createContext, useContext, useState, useEffect, useCallback, useRef } from 'react';
import * as projectRepo from '../lib/repositories/projectRepository.js';
import * as caseRepo from '../lib/repositories/caseStudyRepository.js';
import { getSiteContent, publishSiteContent } from '../lib/repositories/contentRepository.js';
import { subscribeToWebsiteChanges } from '../lib/repositories/changeFeedRepository.js';
import {
  buildInitialContent, fromStored, toStored, importLegacyDrafts, mergeRemote,
  setDraft, setAlt, discardDraft, changedContent, listChanges, markPublished,
} from '../content/contentModel.js';
import { CONTENT_STORAGE_KEY, LEGACY_STORAGE_KEY } from '../content/storageKeys.js';

const PortalMockStateContext = createContext(null);

// Every editable text and image is declared in src/content/siteContentSchema.js.
export const INITIAL_SITE_CONTENT = buildInitialContent();

const loadSiteContent = () => {
  try {
    const saved = localStorage.getItem(CONTENT_STORAGE_KEY);
    if (saved) return fromStored(JSON.parse(saved));
    const legacy = localStorage.getItem(LEGACY_STORAGE_KEY);
    if (legacy) return importLegacyDrafts(buildInitialContent(), JSON.parse(legacy));
  } catch (e) {
    console.warn('Failed to load saved site content:', e);
  }
  return buildInitialContent();
};

/**
 * One group of records with a lifecycle. Nothing is shown as changed until the database has accepted it.
 * { items, loaded, loadError, reload, save, publish, setStatus, purge }
 */
function useRecords(label, repo) {
  const [state, setState] = useState({ items: [], loaded: false, loadError: '' });
  const repoRef = useRef(repo);

  const reload = useCallback(async () => {
    const items = await repoRef.current.load();
    setState((s) => (items
      ? { items, loaded: true, loadError: '' }
      : { ...s, loaded: true, loadError: `${label} could not be loaded. Check the database connection, and that migration 002 has been run.` }));
  }, [label]);

  useEffect(() => { reload(); }, [reload]);

  const apply = async (request) => {
    const result = await request;
    if (result.ok && result.record) {
      setState((s) => ({
        ...s,
        items: s.items.some((r) => r.id === result.record.id)
          ? s.items.map((r) => (r.id === result.record.id ? result.record : r))
          : [result.record, ...s.items],
      }));
    }
    return result;
  };

  return {
    ...state,
    reload,
    save: (record) => apply(repoRef.current.save(record)),
    publish: (id) => apply(repoRef.current.publish(id)),
    setStatus: (id, status) => apply(repoRef.current.setStatus(id, status)),
    purge: async (id) => {
      const result = await repoRef.current.remove(id);
      if (result.ok) setState((s) => ({ ...s, items: s.items.filter((r) => r.id !== id) }));
      return result;
    },
  };
}

export function PortalMockStateProvider({ children }) {
  // Data states
  const projectsApi = useRecords('Projects', {
    load: projectRepo.getProjects, save: projectRepo.saveProject, publish: projectRepo.publishProject,
    setStatus: projectRepo.setProjectStatus, remove: projectRepo.deleteProject,
  });
  const caseStudiesApi = useRecords('Case studies', {
    load: caseRepo.getCaseStudies, save: caseRepo.saveCaseStudy, publish: caseRepo.publishCaseStudy,
    setStatus: caseRepo.setCaseStudyStatus, remove: caseRepo.deleteCaseStudy,
  });
  const [siteContent, setSiteContent] = useState(loadSiteContent);
  const [storageWarning, setStorageWarning] = useState(false);


  // Keep unpublished work on this device. If the browser's storage is full, say so instead of losing it silently.
  useEffect(() => {
    try {
      localStorage.setItem(CONTENT_STORAGE_KEY, JSON.stringify(toStored(siteContent)));
      setStorageWarning(false);
    } catch {
      setStorageWarning(true);
    }
  }, [siteContent]);

  // ── Real-Time Sync with Supabase on Mount & Channel Listener ─────────────────
  useEffect(() => {
    let active = true;

    // Load Site Content
    getSiteContent().then(dbContent => {
      if (active && dbContent && Object.keys(dbContent).length > 0) {
        setSiteContent(prev => mergeRemote(prev, dbContent));
      }
    });

    // Live updates: refresh when map entries or website content change elsewhere
    const unsubscribe = subscribeToWebsiteChanges({
      projects: () => { projectsApi.reload(); },
      case_studies: () => { caseStudiesApi.reload(); },
      site_content: () => { getSiteContent().then(res => { if (res) setSiteContent(prev => mergeRemote(prev, res)); }); },
    });

    return () => { active = false; unsubscribe(); };
  }, []);

  // Content Actions
  const updateContentDraft = (_section, key, draftVal, altVal) => {
    setSiteContent(prev => {
      let next = prev;
      if (draftVal !== undefined) next = setDraft(next, key, draftVal);
      if (altVal !== undefined) next = setAlt(next, key, altVal);
      return next;
    });
  };

  const discardContentDraft = (key) => setSiteContent(prev => discardDraft(prev, key));

  /**
   * Publish every unpublished change. Changes are only marked live once the database has accepted them.
   * @returns {Promise<{ ok: boolean, count: number }>}
   */
  const publishAllContent = async () => {
    const count = listChanges(siteContent).length;
    if (count === 0) return { ok: true, count: 0 };
    const sent = changedContent(siteContent);
    const ok = await publishSiteContent(sent);
    if (ok) setSiteContent(prev => markPublished(prev, sent));
    return { ok, count };
  };

  return (
    <PortalMockStateContext.Provider value={{
      projects: projectsApi.items,
      projectsApi,
      caseStudiesApi,
      siteContent,
      storageWarning,
      // Content actions
      updateContentDraft,
      publishAllContent,
      discardContentDraft,
    }}>
      {children}
    </PortalMockStateContext.Provider>
  );
}

export function usePortalMockState() {
  const context = useContext(PortalMockStateContext);
  if (!context) {
    throw new Error('usePortalMockState must be used within PortalMockStateProvider');
  }
  return context;
}

