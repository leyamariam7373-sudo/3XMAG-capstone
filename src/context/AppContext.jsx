import React, { createContext, useState, useEffect, useCallback } from 'react';
import {
  getInquiries,
  addInquiry          as repoAddInquiry,
  updateInquiryStatus as repoUpdateStatus,
} from '../lib/inquiryRepository';
import { fetchSiteContentFromSupabase } from '../lib/supabaseService';
import { isSupabaseConfigured } from '../lib/supabase';

export const AppContext = createContext();

// ─── Provider ────────────────────────────────────────────────────────────────

const getInitialRoute = () => {
  const path = window.location.pathname.toLowerCase();
  // Legacy CRM redirect: gracefully redirect to new React portals
  if (path === '/crm' || path.startsWith('/crm/')) {
    const targetRoute = path.includes('admin') ? 'admin' : 'portal';
    window.history.replaceState(null, '', `/${targetRoute}`);
    return targetRoute;
  }
  if (path === '/admin' || path.startsWith('/admin/')) {
    return 'admin';
  }
  if (path === '/portal' || path.startsWith('/portal/')) {
    return 'portal';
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
    '/admin/inquiries': 'admin',
  };

  return routeMap[path] || 'home';
};

export const AppProvider = ({ children }) => {
  const [currentRoute,      setCurrentRoute]      = useState(getInitialRoute);
  const [inquiries,         setInquiries]         = useState([]);
  const [inquiriesLoading,  setInquiriesLoading]  = useState(true);
  const [inquiriesError,    setInquiriesError]    = useState(null);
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

  // ── Load inquiries on mount ─────────────────────────────────────────────
  const loadInquiries = useCallback(async () => {
    setInquiriesLoading(true);
    setInquiriesError(null);
    try {
      const data = await getInquiries();
      setInquiries(data);
    } catch (err) {
      console.error('Failed to load inquiries:', err);
      setInquiriesError('Could not connect to the database. Check that Supabase is configured in .env.');
      setInquiries([]);
    } finally {
      setInquiriesLoading(false);
    }
  }, []);

  useEffect(() => { loadInquiries(); }, [loadInquiries]);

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
  const addInquiry = async (newInquiry) => {
    // Duplicate check (business logic — stays in context)
    const isDuplicate = inquiries.some(
      (inq) =>
        inq.email.toLowerCase()                                           === newInquiry.email.toLowerCase() &&
        inq.name.toLowerCase()                                            === newInquiry.name.toLowerCase() &&
        (inq.project_location || inq.projectLocation || '').toLowerCase() === newInquiry.projectLocation.toLowerCase()
    );
    if (isDuplicate) {
      return {
        success: false,
        error: 'A matching inquiry for this project location has already been submitted by this contact.',
      };
    }

    const { areaOfInterestFile, ...rest } = newInquiry;
    const entry = {
      ...rest,
      areaOfInterestFileName: areaOfInterestFile ? areaOfInterestFile.name : null,
      id:             `INQ-${new Date().getFullYear()}-${String(inquiries.length + 1).padStart(3, '0')}`,
      submissionDate: new Date().toISOString(),
      status:         'New',
    };

    const result = await repoAddInquiry(entry);
    if (!result.success) return result;

    // Refresh from DB so the admin view is always in sync
    await loadInquiries();

    return { success: true, inquiry: entry };
  };

  // ── Update inquiry status ───────────────────────────────────────────────
  const updateInquiryStatus = async (id, newStatus) => {
    await repoUpdateStatus(id, newStatus);

    // Optimistic local update for instant UI feedback
    setInquiries((prev) =>
      prev.map((inq) => (inq.id === id ? { ...inq, status: newStatus } : inq))
    );
  };

  return (
    <AppContext.Provider value={{
      currentRoute,
      navigateTo,
      inquiries,
      inquiriesLoading,
      inquiriesError,
      isSupabaseConfigured,
      addInquiry,
      updateInquiryStatus,
      loadInquiries,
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
