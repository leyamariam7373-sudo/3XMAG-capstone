import React, { createContext, useState, useEffect, useCallback } from 'react';
import {
  getInquiries,
  addInquiry          as repoAddInquiry,
  updateInquiryStatus as repoUpdateStatus,
} from '../lib/inquiryRepository';

export const AppContext = createContext();

// ─── Provider ────────────────────────────────────────────────────────────────

const getInitialRoute = () => {
  const path = window.location.pathname.toLowerCase();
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
    '/admin/inquiries': 'admin-inquiries',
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
      addInquiry,
      updateInquiryStatus,
      loadInquiries,
      mapCategoryFilter,
      setMapCategoryFilter,
      selectedMethod,
      setSelectedMethod,
    }}>
      {children}
    </AppContext.Provider>
  );
};
