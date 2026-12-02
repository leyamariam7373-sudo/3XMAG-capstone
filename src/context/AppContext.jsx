import React, { createContext, useState, useEffect } from 'react';
import { addInquiry as repoAddInquiry } from '../lib/repositories/inquiryRepository.js';
import { getSiteContent } from '../lib/repositories/contentRepository.js';
import { uploadFile, STORAGE_BUCKETS } from '../lib/repositories/storageRepository.js';
import { newUuid, planUpload } from '../lib/inquiryForm.js';
import { fromStored, mergeRemote } from '../content/contentModel.js';
import { CONTENT_STORAGE_KEY } from '../content/storageKeys.js';
import { usePublicRecords } from '../content/usePublicRecords.js';

export const AppContext = createContext();

// ─── Provider ────────────────────────────────────────────────────────────────

const getInitialRoute = () => {
  const path = window.location.pathname.toLowerCase();
  // old addresses of two method pages keep working, under their new names
  const renamed = { '/methods/lidar': ['method-lidar', '/methods/complementary'], '/methods/radiometrics': ['method-radiometrics', '/methods/research'] }[path];
  if (renamed) {
    window.history.replaceState(null, '', renamed[1]);
    return renamed[0];
  }
  // the cross-sector page no longer exists: anyone using its old address is taken to the enquiry form
  if (path === '/industries/research-collaboration') {
    window.history.replaceState(null, '', '/contact');
    return 'contact';
  }
  if (path === '/admin' || path.startsWith('/admin/')) {
    return 'admin';
  }
  const routeMap = {
    '/about': 'about',
    '/procedures': 'procedures',
    '/methods': 'methods',
    '/methods/uav-aeromagnetics': 'method-uav-mag',
    '/methods/complementary': 'method-lidar',
    '/methods/research': 'method-radiometrics',
    '/industries/mining-critical-minerals': 'client-mining',
    '/industries/defense-government': 'client-defense',
    '/industries/environmental-infrastructure': 'client-env',
    '/contact': 'contact',
    '/case-studies': 'case-studies',
  };
  if (path.startsWith('/case-studies/')) return 'case-studies';

  return routeMap[path] || 'home';
};

const getInitialCaseSlug = () => {
  const match = window.location.pathname.match(/^\/case-studies\/([^/]+)/i);
  return match ? decodeURIComponent(match[1]).toLowerCase() : '';
};

export const AppProvider = ({ children }) => {
  const [currentRoute,      setCurrentRoute]      = useState(getInitialRoute);
  const [mapCategoryFilter, setMapCategoryFilter] = useState('all');
  const [selectedMethod,    setSelectedMethod]    = useState('method-uav-mag');

  // The case study being read ('' = the case study grid).
  const [caseSlug, setCaseSlug] = useState(getInitialCaseSlug);
  // Sent by the admin preview: records as they would look once published, and a map pin to open.
  const [recordPreview, setRecordPreview] = useState(null);

  // ── Website content (and the admin's live preview) ───────────────────────
  // True only inside the admin console's preview frame. Visitors always see published content.
  const [isPreview] = useState(() => {
    try {
      return window.self !== window.top && new URLSearchParams(window.location.search).get('preview') === 'true';
    } catch { return false; }
  });

  const [liveSiteContent, setLiveSiteContent] = useState(() => {
    try {
      return fromStored(JSON.parse(window.localStorage.getItem(CONTENT_STORAGE_KEY) || '{}'));
    } catch { return fromStored({}); }
  });

  // Fetch what is published. Re-run on leaving the admin console so a fresh publish shows immediately.
  const inAdmin = currentRoute === 'admin';
  useEffect(() => {
    if (isPreview || inAdmin) return undefined; // the preview receives drafts from the editor instead
    let active = true;
    getSiteContent().then(dbContent => {
      if (active && dbContent) setLiveSiteContent(prev => mergeRemote(prev, dbContent));
    });
    return () => { active = false; };
  }, [isPreview, inAdmin]);

  const records = usePublicRecords(inAdmin);
  const publicProjects = recordPreview?.projects ?? records.projects.items;
  const publicCaseStudies = recordPreview?.caseStudies ?? records.caseStudies.items;
  const caseStudiesStatus = recordPreview?.caseStudies ? 'ok' : records.caseStudies.status;

  useEffect(() => {
    if (!isPreview) return undefined;
    let scrollTimer;
    // Scroll this frame only (scrollIntoView would also scroll the admin page around it). The section may still be
    // rendering after a route change, so retry briefly.
    // Content above the section (photos, the 3D viewer) can still change height, so the position is checked again.
    const scrollToSection = (id, attempt = 0, corrections = 0) => {
      clearTimeout(scrollTimer);
      scrollTimer = setTimeout(() => {
        const el = id === 'top' ? document.body : document.getElementById(id);
        if (!el) { if (attempt < 8) scrollToSection(id, attempt + 1); return; }
        const top = id === 'top' ? 0 : el.getBoundingClientRect().top + window.scrollY - 64;
        if (corrections === 0 || Math.abs(window.scrollY - top) > 4) window.scrollTo({ top, behavior: corrections ? 'auto' : 'smooth' });
        if (id !== 'top' && corrections < 3) scrollToSection(id, 0, corrections + 1);
      }, corrections ? 700 : 120);
    };

    // Scroll to the words or picture of the box being edited, and mark them briefly. The page may still be drawing after
    // a route change, so the item is looked for a few times.
    const plain = (s) => String(s || '').replace(/\*/g, '').replace(/\s+/g, ' ').trim().toLowerCase();
    const pathOf = (u) => { if (!u) return ''; if (u.startsWith('data:')) return u; try { return decodeURIComponent(new URL(u, window.location.origin).pathname); } catch { return u; } };
    const findItem = ({ kind, value, within }) => {
      const shown = (el) => { const r = el.getBoundingClientRect(); return r.width > 0 && r.height > 0; };
      // the same words can appear in several places (the menu button and the bottom banner): look in the part being edited first
      const part = within && within !== 'top' ? document.getElementById(within) : null;
      const all = [...(part || document.body).querySelectorAll('*')];
      if (part && !all.length) return null;
      if (kind === 'image') {
        const want = pathOf(value);
        return all.find((el) => shown(el) && ((el.tagName === 'IMG' && pathOf(el.currentSrc || el.src) === want) || (getComputedStyle(el).backgroundImage || '').includes(want)));
      }
      const want = plain(value);
      if (want.length < 2) return null;
      const smallest = (list) => list.sort((a, b) => a.textContent.length - b.textContent.length)[0];
      const same = all.filter((el) => shown(el) && plain(el.textContent) === want);
      if (same.length) return smallest(same);
      return smallest(all.filter((el) => shown(el) && el.textContent.length < 3000 && plain(el.textContent).includes(want)));
    };
    const revealItem = (request, attempt) => {
      const el = findItem(request) || (request.within ? findItem({ ...request, within: '' }) : null);
      if (!el) { if (attempt < 10) setTimeout(() => revealItem(request, attempt + 1), 200); return; }
      const r = el.getBoundingClientRect();
      if (r.top < 90 || r.bottom > window.innerHeight - 40) window.scrollTo({ top: Math.max(0, r.top + window.scrollY - window.innerHeight / 3), behavior: 'smooth' });
      const before = [el.style.outline, el.style.outlineOffset];
      el.style.outline = '2px solid #3B82F6';
      el.style.outlineOffset = '6px';
      setTimeout(() => { el.style.outline = before[0]; el.style.outlineOffset = before[1]; }, 1600);
    };

    const handleMessage = (e) => {
      if (e.origin !== window.location.origin) return; // only this site's own admin console may drive the preview
      if (e.data?.type === '3XMAG_CMS_PREVIEW_UPDATE') setLiveSiteContent(e.data.payload);
      if (e.data?.type === '3XMAG_CMS_RECORDS') setRecordPreview(e.data.records);
      if (e.data?.type === '3XMAG_CMS_REVEAL') revealItem(e.data, 0);
      if (e.data?.type === '3XMAG_CMS_NAVIGATE') {
        const { route, sectionId, slug } = e.data;
        if (route === 'case-studies') setCaseSlug(slug || '');
        if (route) {
          if (String(route).startsWith('method-')) setSelectedMethod(route);
          setCurrentRoute(route);
        }
        if (sectionId) scrollToSection(sectionId);
      }
    };

    // A click in the preview tells the editor what was clicked (its words, or its picture) so it can open that box.
    const handleClick = (e) => {
      if (e.target.closest?.('.navbar, .mobile-drawer')) return; // the top menu only moves around the site; it does not open a box
      const flat = (s) => String(s || '').replace(/\s+/g, ' ').trim();
      const texts = [];
      const images = [];
      let el = e.target;
      for (let depth = 0; el && el !== document.body && depth < 7; depth += 1, el = el.parentElement) {
        const words = flat(el.textContent);
        if (words && words.length <= 800) texts.push(words);
        if (el.tagName === 'IMG') images.push(el.currentSrc || el.src);
        const back = /url\(["']?(.*?)["']?\)/.exec(getComputedStyle(el).backgroundImage || '');
        if (back) images.push(back[1]);
      }
      window.parent.postMessage({ type: '3XMAG_PREVIEW_CLICK', texts, images, direct: e.target.tagName === 'IMG' }, window.location.origin);
    };
    window.addEventListener('message', handleMessage);
    document.addEventListener('click', handleClick, true);
    window.parent.postMessage({ type: '3XMAG_PREVIEW_READY' }, window.location.origin);
    return () => { clearTimeout(scrollTimer); window.removeEventListener('message', handleMessage); document.removeEventListener('click', handleClick, true); };
  }, [isPreview]);

  // ── Navigation ──────────────────────────────────────────────────────────
  const navigateTo = (route) => {
    if (['method-uav-mag', 'method-lidar', 'method-radiometrics'].includes(route)) {
      setSelectedMethod(route);
      route = 'methods';
    }
    if (route === 'case-studies') setCaseSlug('');
    setCurrentRoute(route);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const openCaseStudy = (slug) => {
    setCaseSlug(slug);
    setCurrentRoute('case-studies');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  // ── Add inquiry ─────────────────────────────────────────────────────────
  // 1. Upload the area-of-interest file (if any) to the public inquiry-files bucket under a random UUID name.
  // 2. Save the inquiry row, pointing at that file (path and permanent public link).
  // 3. That's all the browser does. A Supabase Database Webhook then calls the sync-hubspot function, which creates the
  //    HubSpot contact. A HubSpot outage can never lose a lead or fail the visitor's submission.
  const addInquiry = async (newInquiry, { onProgress } = {}) => {
    const { areaOfInterestFiles = [], marketingConsent, ...rest } = newInquiry;

    // The row id is a UUID made here: it is also the duplicate-submission guard (the same id can only be stored once).
    const id = newUuid();

    // The file goes up BEFORE the row is saved. If the upload fails we stop and say so: the visitor must never
    // believe a file arrived when it did not.
    let file = {};
    const chosen = areaOfInterestFiles[0];
    if (chosen) {
      if (onProgress) onProgress({ done: 0, total: 1 });
      const plan = planUpload(chosen);
      const uploaded = await uploadFile(
        STORAGE_BUCKETS.INQUIRY_FILES,
        plan.path,
        chosen,
        { contentType: plan.contentType, upsert: false },
      );
      if (!uploaded) {
        return {
          success: false,
          error: `We could not confirm receipt of your enquiry: "${plan.name}" did not upload. Please try again, remove the file, or email pablo@3xmag.ca.`,
        };
      }
      file = { kmzFilePath: uploaded.path, kmzPublicUrl: uploaded.publicUrl, kmzFileName: plan.name };
      if (onProgress) onProgress({ done: 1, total: 1 });
    }

    // Page / campaign context captured at submission time
    const params = new URLSearchParams(window.location.search);
    const utm = {
      source:   params.get('utm_source'),
      medium:   params.get('utm_medium'),
      campaign: params.get('utm_campaign'),
      term:     params.get('utm_term'),
      content:  params.get('utm_content'),
    };

    const entry = {
      ...rest,
      id,
      ...file,
      pagePath:  window.location.pathname,
      referrer:  document.referrer || null,
      utm,
      // Consent is evidence only: it is stored, never inferred from submitting the form.
      marketingConsent:  Boolean(marketingConsent),
      consentText:       newInquiry.consentText || null,
    };

    const result = await repoAddInquiry(entry);
    if (!result.success) return result;

    // A short reference the visitor can quote (the first part of the id).
    return { success: true, inquiry: { ...entry, reference: `INQ-${id.slice(0, 8).toUpperCase()}` } };
  };

  return (
    <AppContext.Provider value={{
      currentRoute,
      navigateTo,
      openCaseStudy,
      caseSlug,
      publicProjects,
      publicCaseStudies,
      caseStudiesStatus,
      focusProjectId: recordPreview?.focusProjectId || null,
      addInquiry,
      mapCategoryFilter,
      setMapCategoryFilter,
      selectedMethod,
      setSelectedMethod,
      liveSiteContent,
      isPreview,
      setLiveSiteContent,
    }}>
      {children}
    </AppContext.Provider>
  );
};
