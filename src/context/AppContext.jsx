import React, { createContext, useState, useEffect } from 'react';
import { addInquiry as repoAddInquiry } from '../lib/inquiryRepository';
import { fetchSiteContentFromSupabase, uploadStorageFile, STORAGE_BUCKETS } from '../lib/supabaseService';
import { requestInquirySync } from '../lib/hubspotSync';

export const AppContext = createContext();

// ─── Provider ────────────────────────────────────────────────────────────────

const getInitialRoute = () => {
  const path = window.location.pathname.toLowerCase();
  // Legacy CRM / client-portal URLs: the client portal no longer exists.
  // Send admin-looking legacy URLs to /admin and everything else to the home page.
  if (path === '/crm' || path.startsWith('/crm/')) {
    const targetRoute = path.includes('admin') ? 'admin' : 'home';
    window.history.replaceState(null, '', targetRoute === 'admin' ? '/admin' : '/');
    return targetRoute;
  }
  if (path === '/portal' || path.startsWith('/portal/')) {
    window.history.replaceState(null, '', '/');
    return 'home';
  }
  if (path === '/admin' || path.startsWith('/admin/')) {
    return 'admin';
  }
  const routeMap = {
    '/about': 'about',
    '/procedures': 'procedures',
    '/methods': 'methods',
    '/methods/uav-aeromagnetics': 'method-uav-mag',
    '/methods/lidar': 'method-lidar',
    '/methods/radiometrics': 'method-radiometrics',
    '/industries/mining-critical-minerals': 'client-mining',
    '/industries/defense-government': 'client-defense',
    '/industries/environmental-infrastructure': 'client-env',
    '/industries/research-collaboration': 'client-collab',
    '/contact': 'contact',
  };

  return routeMap[path] || 'home';
};

export const AppProvider = ({ children }) => {
  const [currentRoute,      setCurrentRoute]      = useState(getInitialRoute);
  const [mapCategoryFilter, setMapCategoryFilter] = useState('all');
  const [selectedMethod,    setSelectedMethod]    = useState('method-uav-mag');

  // ── Real-Time Live Website Content for CMS Preview ───────────────────────
  const [liveSiteContent, setLiveSiteContent] = useState(() => {
    try {
      const saved = localStorage.getItem('3xmag_site_content_drafts');
      if (saved) return JSON.parse(saved);
    } catch (e) {}
    return null;
  });

  useEffect(() => {
    let active = true;
    fetchSiteContentFromSupabase().then(dbContent => {
      if (active && dbContent && Object.keys(dbContent).length > 0) {
        setLiveSiteContent(prev => ({ ...(prev || {}), ...dbContent }));
      }
    });
    return () => { active = false; };
  }, []);

  useEffect(() => {
    const handleMessage = (e) => {
      if (e.data?.type === '3XMAG_CMS_PREVIEW_UPDATE') {
        setLiveSiteContent(e.data.payload);
      }
      if (e.data?.type === '3XMAG_CMS_NAVIGATE') {
        if (e.data.route) {
          setCurrentRoute(e.data.route);
        }
        if (e.data.sectionId) {
          setTimeout(() => {
            const el = document.getElementById(e.data.sectionId);
            if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
          }, 100);
        }
      }
      if (e.data?.type === '3XMAG_CMS_SCROLL_TO') {
        const targetId = e.data.sectionId;
        const el = document.getElementById(targetId);
        if (el) {
          el.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }
      }
    };

    window.addEventListener('message', handleMessage);

    // If loaded inside an iframe (like CMS preview), signal ready to parent CMS
    try {
      if (window.self !== window.top) {
        window.parent.postMessage({ type: '3XMAG_PREVIEW_READY' }, '*');
      }
    } catch (err) {}

    return () => window.removeEventListener('message', handleMessage);
  }, []);

  // ── Navigation ──────────────────────────────────────────────────────────
  const navigateTo = (route) => {
    if (['method-uav-mag', 'method-lidar', 'method-radiometrics'].includes(route)) {
      setSelectedMethod(route);
      route = 'methods';
    }
    setCurrentRoute(route);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  // ── Add inquiry ─────────────────────────────────────────────────────────
  // 1. Validate/save the inquiry in Supabase FIRST (with a unique submission id).
  // 2. Only then ask the server to sync it to HubSpot. A CRM outage never loses a lead
  //    or fails the visitor's submission; the server retries failed syncs.
  const addInquiry = async (newInquiry) => {
    const { areaOfInterestFile, marketingConsent, ...rest } = newInquiry;

    const submissionId = (typeof crypto !== 'undefined' && crypto.randomUUID)
      ? crypto.randomUUID()
      : `${Date.now().toString(16)}-${Math.random().toString(16).slice(2)}`;
    const id = `INQ-${new Date().getFullYear()}-${submissionId.replace(/-/g, '').slice(0, 8).toUpperCase()}`;

    // Upload the boundary file (.kmz / .kml / .pdf / ...) alongside the inquiry.
    let attachments = [];
    if (areaOfInterestFile) {
      const safeName = areaOfInterestFile.name.replace(/[^A-Za-z0-9._-]+/g, '_');
      const uploaded = await uploadStorageFile(
        STORAGE_BUCKETS.INQUIRY_ATTACHMENTS,
        `${id}/${safeName}`,
        areaOfInterestFile,
        { contentType: areaOfInterestFile.type || undefined },
      );
      attachments = [{
        name: areaOfInterestFile.name,
        size: areaOfInterestFile.size,
        path: uploaded?.path ?? null,
        url:  uploaded?.publicUrl ?? null,
      }];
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
    const submittedAt = new Date().toISOString();

    const entry = {
      ...rest,
      id,
      submissionId,
      attachments,
      areaOfInterestFileName: areaOfInterestFile ? areaOfInterestFile.name : null,
      pagePath:  window.location.pathname,
      referrer:  document.referrer || null,
      utm,
      // Consent is evidence only: it is stored, never inferred from submitting the form.
      marketingConsent:  Boolean(marketingConsent),
      consentText:       newInquiry.consentText || null,
      consentTimestamp:  submittedAt,
      submissionDate:    submittedAt,
    };

    const result = await repoAddInquiry(entry);
    if (!result.success) return result;

    requestInquirySync(entry.id); // intentionally not awaited

    return { success: true, inquiry: entry };
  };

  return (
    <AppContext.Provider value={{
      currentRoute,
      navigateTo,
      addInquiry,
      mapCategoryFilter,
      setMapCategoryFilter,
      selectedMethod,
      setSelectedMethod,
      liveSiteContent,
      setLiveSiteContent,
    }}>
      {children}
    </AppContext.Provider>
  );
};
