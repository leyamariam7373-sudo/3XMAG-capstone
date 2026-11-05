import React, { useState } from 'react';
import { usePortalMockState } from '../../context/PortalMockStateContext';
import { 
  Building2, 
  MapPin, 
  CheckCircle2, 
  Calendar, 
  Download, 
  FileText, 
  Layers, 
  Eye, 
  ChevronDown, 
  ChevronRight, 
  LogOut, 
  X, 
  ExternalLink, 
  Activity, 
  HardDriveDownload, 
  AlertTriangle,
  Search,
  Mail,
  User,
  Lock,
  UploadCloud,
  Trash2,
  ShieldCheck,
  Check,
  FileCheck2,
  FolderKanban,
  FilePlus,
  Clock
} from 'lucide-react';
import '../portalStyles.css';

// Fallback demo project so the client portal NEVER crashes on undefined state
const DEFAULT_DEMO_PROJECT = {
  id: 'p1',
  title: 'Sudbury Nickel-Copper Sweep',
  sector: 'mining',
  method: 'UAV Aeromagnetics',
  location: 'Sudbury, ON, Canada',
  lat: 46.49,
  lng: -80.99,
  show_on_map: true,
  pin_color: '#eab308',
  status: 'active',
  stage: 'processing',
  start_date: '2026-03-15',
  expected_delivery: '2026-05-30',
  project_lead: 'Pablo Arzate',
  contact_email: 'l3rmd.algonquin@gmail.com',
  timeline: '3-6 Months',
  budget: '$50,000 – $100,000',
  public_summary: 'Mapped a 1.2km anomaly zone identifying two drill-ready nickel-copper targets under 40m of glacial till.',
  private_details: 'Client confidential: drill assay targets #SN-04 and #SN-09 confirmed.',
  client_ids: ['c1'],
};

export default function ClientPortal({ onNavigateHome }) {
  const { 
    projects = [], 
    clients = [],
    clientFiles = [], 
    activeClientId = 'c1',
    setActiveClientId,
    activeClientProjectId = 'p1', 
    setActiveClientProjectId, 
    isClientLoggedIn = false, 
    setIsClientLoggedIn,
    updateClient,
    addClientFile,
    deleteClientFile
  } = usePortalMockState() || {};

  // Active Client Resolution
  const activeClient = (clients || []).find(c => c?.id === activeClientId) || (clients || [])[0] || {
    id: 'c1',
    name: 'Dr. Sarah Chen',
    email: 's.chen@auroraminerals.ca',
    phone: '+1 (705) 555-0144',
    jobTitle: 'VP Exploration & Resource Geology',
    organization: 'Aurora Critical Minerals Inc.',
    sector: 'Mining & Critical Minerals',
    address: '144 Exploration Way, Suite 400, Sudbury, ON P3E 2C6',
    assignedProjectIds: ['p1', 'p4'],
    status: 'active',
  };

  // Login form state
  const [emailInput, setEmailInput] = useState('s.chen@auroraminerals.ca');
  const [passwordInput, setPasswordInput] = useState('demo1234');
  const [loginError, setLoginError] = useState('');

  // Client Profile Modal State
  const [profileModalOpen, setProfileModalOpen] = useState(false);
  const [profilePhone, setProfilePhone] = useState(activeClient?.phone || '');
  const [profilePassword, setProfilePassword] = useState('');
  const [profileToast, setProfileToast] = useState('');

  // Supplementary Document Upload State
  const [uploadDocName, setUploadDocName] = useState('');
  const [uploadDocType, setUploadDocType] = useState('Property / Claim Boundary (KMZ/KML)');
  const [uploadDocNotes, setUploadDocNotes] = useState('');
  const [uploadDocFormat, setUploadDocFormat] = useState('KMZ');
  const [uploadDocSize, setUploadDocSize] = useState('3.8 MB');
  const [isDraggingDoc, setIsDraggingDoc] = useState(false);
  const [docToast, setDocToast] = useState('');
  const [deleteConfirmId, setDeleteConfirmId] = useState(null);

  // Interactive booking modal
  const [bookingModalOpen, setBookingModalOpen] = useState(false);
  const [selectedDate, setSelectedDate] = useState('2026-05-04');
  const [selectedTime, setSelectedTime] = useState('14:00 EST');
  const [bookingConfirmed, setBookingConfirmed] = useState(false);

  // File Preview Modal State
  const [previewFile, setPreviewFile] = useState(null);

  // ZIP Download simulation
  const [zipDownloading, setZipDownloading] = useState(false);
  const [zipProgress, setZipProgress] = useState(0);

  // Search filter inside preview table
  const [csvSearchTerm, setCsvSearchTerm] = useState('');

  // Categories collapsed state
  const [collapsedCategories, setCollapsedCategories] = useState({});

  const toggleCategory = (cat) => {
    setCollapsedCategories(prev => ({ ...prev, [cat]: !prev[cat] }));
  };

  // Find authorized projects for this client safely with fallback
  const assignedIds = activeClient?.assignedProjectIds || [];
  const authorizedProjects = (projects || []).filter(p => assignedIds.includes(p.id));
  const availableClientProjects = authorizedProjects.length > 0 ? authorizedProjects : (projects || []).filter(p => p?.status === 'active');
  const currentProject = availableClientProjects.find(p => p?.id === activeClientProjectId) || availableClientProjects[0] || DEFAULT_DEMO_PROJECT;

  // Files for this project: official vs supplementary client inputs
  const allProjectFiles = (Array.isArray(clientFiles) ? clientFiles : []).filter(f => f?.projectId === currentProject?.id);
  const officialFiles = allProjectFiles.filter(f => f?.category !== 'client_inputs');
  const clientSupplementaryFiles = allProjectFiles.filter(f => f?.category === 'client_inputs');

  // Handle Client Login with scoping & access verification
  const handleClientLogin = (overrideEmail) => {
    setLoginError('');
    const emailToUse = (overrideEmail || emailInput).trim().toLowerCase();
    const matched = (clients || []).find(c => c?.email?.toLowerCase() === emailToUse);
    
    if (matched) {
      if (matched.status === 'deactivated' || matched.status === 'disabled') {
        if (setIsClientLoggedIn) setIsClientLoggedIn(false);
        setLoginError('Your client portal access has expired or been deactivated. For inquiries or data retrieval, please contact l3rmd.algonquin@gmail.com.');
        return;
      }
      if (setActiveClientId) setActiveClientId(matched.id);
      if (matched.assignedProjectIds && matched.assignedProjectIds.length > 0) {
        if (setActiveClientProjectId) setActiveClientProjectId(matched.assignedProjectIds[0]);
      }
      if (setIsClientLoggedIn) setIsClientLoggedIn(true);
    } else {
      // Account deleted or doesn't exist
      if (setIsClientLoggedIn) setIsClientLoggedIn(false);
      setLoginError('Your client portal access has expired or been deactivated. For inquiries or data retrieval, please contact l3rmd.algonquin@gmail.com.');
    }
  };

  // Live session guard: if logged in client becomes deactivated or deleted, immediately terminate session
  React.useEffect(() => {
    if (isClientLoggedIn) {
      const current = (clients || []).find(c => c?.id === activeClientId);
      if (!current || current.status === 'deactivated' || current.status === 'disabled') {
        if (setIsClientLoggedIn) setIsClientLoggedIn(false);
        setLoginError('Your client portal access has expired or been deactivated. For inquiries or data retrieval, please contact l3rmd.algonquin@gmail.com.');
      }
    }
  }, [isClientLoggedIn, activeClientId, clients, setIsClientLoggedIn]);

  // Group official files by category
  const categories = [
    { id: 'raw_data', title: 'Raw Survey Data' },
    { id: 'processed_grids', title: 'Processed Grids & Magnetics' },
    { id: 'kmz_kml', title: 'KMZ / KML Boundaries & Flight Lines' },
    { id: 'reports', title: 'Survey Reports & QC Documentation' },
    { id: 'imagery', title: 'High-Resolution Imagery' },
  ];

  // Handle ZIP Download Simulation
  const triggerZipDownload = (categoryName = 'All Project Deliverables') => {
    setZipDownloading(true);
    setZipProgress(15);
    const interval = setInterval(() => {
      setZipProgress(prev => {
        if (prev >= 100) {
          clearInterval(interval);
          setTimeout(() => {
            setZipDownloading(false);
            setZipProgress(0);
            alert(`ZIP archive package for "${categoryName}" generated and downloaded successfully.`);
          }, 300);
          return 100;
        }
        return prev + 25;
      });
    }, 200);
  };

  // 4-Stage Operational Progress Tracker
  const stages = [
    { id: 'planning', num: 1, title: 'Planning & Permits', desc: 'Airspace waivers & flight plan approved', timestamp: 'Completed Apr 02, 2026' },
    { id: 'data_collection', num: 2, title: 'Data Collection', desc: 'Autonomous sensor sweeps complete', timestamp: 'Completed Apr 18, 2026' },
    { id: 'processing', num: 3, title: 'Processing & QC', desc: 'Noise filtering & grid alignment underway', timestamp: 'In Progress · 82% complete' },
    { id: 'delivery', num: 4, title: 'Delivery & Final Reporting', desc: 'Certified spatial datasets & QA sign-off', timestamp: 'Target: Late May 2026' },
  ];

  const currentStageIndex = Math.max(0, stages.findIndex(s => s.id === (currentProject?.stage || 'processing')));

  // 1. SIGN IN VIEW (If not logged in)
  if (!isClientLoggedIn) {
    return (
      <div className="portal-root" style={{ justifyContent: 'center', alignItems: 'center', padding: '24px', background: '#F8FAFC' }}>
        <div className="p-card" style={{ maxWidth: '420px', width: '100%', padding: '36px 30px' }}>
          <div style={{ textAlign: 'center', marginBottom: '22px' }}>
            <span className="portal-brand-badge" style={{ fontSize: '0.82rem' }}>3XMAG</span>
            <h1 style={{ fontSize: '1.35rem', fontWeight: 700, marginTop: '12px', color: '#18181B' }}>
              Client Portal Sign In
            </h1>
            <p style={{ fontSize: '0.82rem', color: '#71717A', marginTop: '4px', lineHeight: 1.5 }}>
              Secure access to survey deliverables, processing milestones, and sensor telemetry.
            </p>
          </div>

          {loginError && (
            <div style={{ 
              background: '#FEF2F2', 
              border: '1px solid #FECACA', 
              color: '#991B1B', 
              padding: '12px 14px', 
              borderRadius: '10px', 
              marginBottom: '18px', 
              fontSize: '0.82rem', 
              lineHeight: 1.45,
              display: 'flex', 
              alignItems: 'flex-start', 
              gap: '10px' 
            }}>
              <AlertTriangle size={17} style={{ color: '#DC2626', flexShrink: 0, marginTop: '2px' }} />
              <div>
                <div style={{ fontWeight: 600, marginBottom: '2px', color: '#991B1B' }}>Access Revoked or Expired</div>
                <div style={{ color: '#7F1D1D' }}>{loginError}</div>
              </div>
            </div>
          )}

          <form onSubmit={(e) => { 
            e.preventDefault(); 
            handleClientLogin();
          }}>
            <div style={{ marginBottom: '14px' }}>
              <label className="p-label">Client Email</label>
              <input
                type="email"
                required
                value={emailInput}
                onChange={(e) => setEmailInput(e.target.value)}
                className="p-input"
              />
            </div>

            <div style={{ marginBottom: '18px' }}>
              <label className="p-label">Access Token / Password</label>
              <input
                type="password"
                required
                value={passwordInput}
                onChange={(e) => setPasswordInput(e.target.value)}
                className="p-input"
              />
            </div>

            <button type="submit" className="p-btn p-btn-primary" style={{ width: '100%', padding: '9px' }}>
              Sign In to Project Portal
            </button>
          </form>

          <div style={{ textAlign: 'center', margin: '18px 0 14px', position: 'relative' }}>
            <hr style={{ border: 'none', borderTop: '1px solid #E4E4E7' }} />
            <span style={{ position: 'absolute', top: '-9px', left: '50%', transform: 'translateX(-50%)', background: '#FFFFFF', padding: '0 10px', fontSize: '0.72rem', color: '#71717A', fontFamily: 'monospace' }}>
              OR TEST INSTANTLY
            </span>
          </div>

          {/* Prominent View Demo Project Button */}
          <button
            type="button"
            onClick={() => handleClientLogin('s.chen@auroraminerals.ca')}
            className="p-btn p-btn-secondary"
            style={{ width: '100%', padding: '9px', fontWeight: 600, fontSize: '0.82rem' }}
          >
            View Demo Project (Dr. Sarah Chen · Sudbury Sweep)
          </button>

          <div style={{ textAlign: 'center', marginTop: '20px' }}>
            <button
              onClick={onNavigateHome}
              style={{ background: 'none', border: 'none', color: '#52525B', fontSize: '0.8rem', cursor: 'pointer', textDecoration: 'underline' }}
            >
              ← Back to 3XMAG Website
            </button>
          </div>
        </div>
      </div>
    );
  }

  // 2. LOGGED-IN CLIENT DASHBOARD VIEW
  return (
    <div className="portal-root">
      {/* Top Navigation Bar */}
      <header className="portal-topbar">
        <div style={{ display: 'flex', alignItems: 'center', gap: '14px' }}>
          <div className="portal-brand-block">
            <span className="portal-brand-badge">3XMAG</span>
            <span className="portal-brand-title">Client Deliverables Portal</span>
          </div>
        </div>

        <div className="portal-topbar-actions">
          {/* Project Switcher Dropdown (scoped to authorized client projects) */}
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <span style={{ fontSize: '0.76rem', color: '#71717A', fontWeight: 600, textTransform: 'uppercase', fontFamily: 'monospace' }}>Project:</span>
            <select
              value={activeClientProjectId}
              onChange={(e) => setActiveClientProjectId(e.target.value)}
              className="p-select"
              style={{ padding: '4px 8px', fontSize: '0.8rem', fontWeight: 600, maxWidth: '280px' }}
            >
              {availableClientProjects.map(p => (
                <option key={p.id} value={p.id}>
                  {p.title}
                </option>
              ))}
            </select>
          </div>

          {/* Client Profile Pill Button (Editable Phone/Password Only) */}
          <button
            onClick={() => {
              setProfilePhone(activeClient.phone || '');
              setProfilePassword('');
              setProfileToast('');
              setProfileModalOpen(true);
            }}
            className="p-btn p-btn-secondary p-btn-sm"
            style={{ display: 'inline-flex', alignItems: 'center', gap: '8px', cursor: 'pointer' }}
            title="View Profile & Account Settings"
          >
            <div style={{
              width: '20px',
              height: '20px',
              borderRadius: '9999px',
              background: '#18181B',
              color: '#FFFFFF',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              fontSize: '0.68rem',
              fontWeight: 700
            }}>
              {activeClient.name ? activeClient.name.charAt(0) : 'C'}
            </div>
            <span style={{ fontWeight: 600, fontSize: '0.8rem', color: '#18181B' }}>
              {activeClient.name}
            </span>
            <span style={{ fontSize: '0.72rem', color: '#71717A', borderLeft: '1px solid #E4E4E7', paddingLeft: '8px' }}>
              Account
            </span>
          </button>

          <button
            onClick={() => setIsClientLoggedIn(false)}
            className="p-btn p-btn-secondary p-btn-sm"
          >
            <LogOut size={13} /> Sign Out
          </button>

          <button
            onClick={onNavigateHome}
            className="p-btn p-btn-secondary p-btn-sm"
          >
            <ExternalLink size={13} /> Website
          </button>
        </div>
      </header>

      {/* Main Container */}
      <main style={{ maxWidth: '1140px', width: '100%', margin: '0 auto', padding: '24px 20px 60px' }}>
        
        {/* Project Header Banner */}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '14px', marginBottom: '20px' }}>
          <div>
            <div style={{ fontSize: '0.74rem', color: '#64748B', fontWeight: 500 }}>
              Authorized project deliverables · Ref <span style={{ fontFamily: 'monospace', fontWeight: 600 }}>#{String(currentProject?.id || 'p1').toUpperCase() === 'P1' ? 'DEMO-001' : String(currentProject?.id || 'DEMO-001').toUpperCase()}</span>
            </div>
            <h1 style={{ fontSize: '1.6rem', fontWeight: 700, color: '#18181B', margin: '4px 0' }}>
              {currentProject?.title || 'Sudbury Nickel-Copper Sweep'}
            </h1>
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px', fontSize: '0.82rem', color: '#64748B' }}>
              <span style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
                <MapPin size={13} style={{ color: '#94A3B8' }} /> {currentProject?.location || 'Sudbury, ON, Canada'}
              </span>
              <span>·</span>
              <span>{currentProject?.method || 'UAV Aeromagnetics'}</span>
            </div>
          </div>

          <div style={{ display: 'flex', gap: '10px', alignItems: 'center' }}>
            <span className="p-badge p-badge-green" style={{ fontSize: '0.74rem', padding: '5px 12px', textTransform: 'capitalize' }}>
              <span className="p-badge-dot" /> {String(currentProject?.stage || 'processing').replace('_', ' ')}
            </span>
            <button
              onClick={() => triggerZipDownload('All Ready Deliverables')}
              disabled={zipDownloading}
              className="p-btn p-btn-primary"
            >
              <HardDriveDownload size={14} />
              {zipDownloading ? `Zipping (${zipProgress}%)` : 'Download All Deliverables (ZIP)'}
            </button>
          </div>
        </div>

        {/* 4-Stage Operational Progress Tracker */}
        <div className="p-card" style={{ marginBottom: '22px', padding: '20px 22px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '14px' }}>
            <h3 style={{ fontSize: '0.94rem', fontWeight: 700, color: '#18181B', margin: 0 }}>
              Flight Operations &amp; Processing Milestones
            </h3>
            <span style={{ fontSize: '0.74rem', color: '#71717A', fontWeight: 600 }}>
              STAGE {currentStageIndex + 1} OF 4
            </span>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '12px' }}>
            {stages.map((st, index) => {
              const isDone = index < currentStageIndex;
              const isCurrent = index === currentStageIndex;
              return (
                <div
                  key={st.id}
                  style={{
                    padding: '16px',
                    borderRadius: '12px',
                    border: isCurrent 
                      ? '2px solid #18181B' 
                      : isDone 
                        ? '1px solid #E2E8F0' 
                        : '1px solid #F1F5F9',
                    background: isCurrent 
                      ? '#FFFFFF' 
                      : isDone 
                        ? '#FFFFFF' 
                        : '#FAFAFA',
                    color: '#18181B',
                    boxShadow: isCurrent ? '0 4px 12px rgba(0,0,0,0.06)' : '0 1px 2px rgba(0,0,0,0.02)',
                    position: 'relative'
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '8px' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                      {isDone ? (
                        <span style={{ 
                          display: 'inline-flex', 
                          alignItems: 'center', 
                          justifyContent: 'center',
                          width: '20px', 
                          height: '20px', 
                          borderRadius: '9999px',
                          background: '#ECFDF5', 
                          color: '#047857', 
                          border: '1px solid #A7F3D0',
                          fontSize: '0.72rem',
                          fontWeight: 700 
                        }}>
                          ✓
                        </span>
                      ) : isCurrent ? (
                        <span style={{ position: 'relative', display: 'flex', height: '10px', width: '10px', marginLeft: '4px', marginRight: '6px' }}>
                          <span style={{ position: 'absolute', display: 'inline-flex', height: '100%', width: '100%', borderRadius: '9999px', background: '#3B82F6', opacity: 0.75, animation: 'ping 1.5s cubic-bezier(0, 0, 0.2, 1) infinite' }}></span>
                          <span style={{ position: 'relative', display: 'inline-flex', borderRadius: '9999px', height: '10px', width: '10px', background: '#2563EB' }}></span>
                        </span>
                      ) : (
                        <span style={{ 
                          display: 'inline-flex', 
                          alignItems: 'center', 
                          justifyContent: 'center',
                          width: '20px', 
                          height: '20px', 
                          borderRadius: '9999px',
                          background: '#F1F5F9', 
                          color: '#94A3B8', 
                          fontSize: '0.72rem',
                          fontWeight: 600 
                        }}>
                          {st.num}
                        </span>
                      )}
                      <span style={{ 
                        fontWeight: isCurrent ? 700 : isDone ? 600 : 500, 
                        fontSize: '0.85rem', 
                        color: isCurrent ? '#18181B' : isDone ? '#334155' : '#94A3B8' 
                      }}>
                        {st.title}
                      </span>
                    </div>

                    {isDone && (
                      <span className="p-badge p-badge-green" style={{ fontSize: '0.68rem', padding: '2px 7px' }}>
                        Done
                      </span>
                    )}
                    {isCurrent && (
                      <span className="p-badge p-badge-blue" style={{ fontSize: '0.68rem', padding: '2px 7px' }}>
                        Active Stage
                      </span>
                    )}
                  </div>
                  <div style={{ fontSize: '0.78rem', color: isCurrent ? '#475569' : isDone ? '#64748B' : '#94A3B8', lineHeight: 1.45 }}>
                    {st.desc}
                  </div>
                  <div style={{ fontSize: '0.72rem', color: isCurrent ? '#2563EB' : isDone ? '#64748B' : '#CBD5E1', marginTop: '8px', fontWeight: 500 }}>
                    {st.timestamp}
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Two-Column Middle Section: Lead Contact / Booking + Project Parameters */}
        <div style={{ display: 'grid', gridTemplateColumns: '1.2fr 2fr', gap: '18px', marginBottom: '24px' }}>
          
          {/* Card: Project Lead & Book a Call */}
          <div className="p-card" style={{ padding: '20px 22px' }}>
            <h3 style={{ fontSize: '0.92rem', fontWeight: 700, color: '#18181B', marginBottom: '14px' }}>
              Flight Operations Lead
            </h3>

            <div style={{ display: 'flex', alignItems: 'center', gap: '14px', marginBottom: '16px' }}>
              <div style={{ width: '42px', height: '42px', borderRadius: '10px', background: '#F4F4F5', border: '1px solid #E4E4E7', color: '#18181B', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 700, fontSize: '0.95rem' }}>
                {currentProject?.project_lead?.charAt(0) || 'P'}
              </div>
              <div>
                <div style={{ fontWeight: 700, fontSize: '0.88rem', color: '#18181B' }}>
                  {currentProject?.project_lead || 'Pablo Arzate'}
                </div>
                <div style={{ fontSize: '0.76rem', color: '#71717A' }}>Chief Geophysicist &amp; Mission Lead</div>
                <div style={{ fontSize: '0.76rem', color: '#18181B', marginTop: '2px' }}>
                  <a href={`mailto:${currentProject?.contact_email || 'l3rmd.algonquin@gmail.com'}`} style={{ color: '#2563EB', textDecoration: 'none' }}>
                    {currentProject?.contact_email || 'l3rmd.algonquin@gmail.com'}
                  </a>
                </div>
              </div>
            </div>

            <a
              href="mailto:l3rmd.algonquin@gmail.com?subject=3XMAG%20Project%20Consultation%20-%20Project%20Lead"
              className="p-btn p-btn-primary"
              style={{ width: '100%', padding: '10px 14px', textDecoration: 'none', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '8px' }}
            >
              <Mail size={14} /> Book a Call with Project Lead
            </a>
            <button
              onClick={() => { setBookingConfirmed(false); setBookingModalOpen(true); }}
              className="p-btn p-btn-secondary"
              style={{ width: '100%', padding: '8px 12px', marginTop: '8px', fontSize: '0.78rem' }}
            >
              <Calendar size={13} /> Or schedule a calendar slot
            </button>
          </div>

          {/* Card: Project Parameters Grid — Clean label/value pairs, no harsh border cages */}
          <div className="p-card" style={{ padding: '20px 22px' }}>
            <h3 style={{ fontSize: '0.92rem', fontWeight: 700, color: '#18181B', marginBottom: '14px' }}>
              Survey Parameters &amp; Delivery Target
            </h3>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '16px 20px', padding: '4px 0' }}>
              <div>
                <div style={{ fontSize: '0.72rem', color: '#71717A', fontWeight: 500 }}>Sensor Payload</div>
                <div style={{ fontSize: '0.86rem', fontWeight: 600, color: '#18181B', marginTop: '3px' }}>{currentProject?.method || 'UAV Aeromagnetics'}</div>
              </div>

              <div>
                <div style={{ fontSize: '0.72rem', color: '#71717A', fontWeight: 500 }}>Estimated Delivery</div>
                <div style={{ fontSize: '0.86rem', fontWeight: 600, color: '#18181B', marginTop: '3px' }}>{currentProject?.expected_delivery || 'Late May 2026'}</div>
              </div>

              <div>
                <div style={{ fontSize: '0.72rem', color: '#71717A', fontWeight: 500 }}>Survey Area</div>
                <div style={{ fontSize: '0.86rem', fontWeight: 600, color: '#18181B', marginTop: '3px' }}>450 Line-km</div>
              </div>

              <div>
                <div style={{ fontSize: '0.72rem', color: '#71717A', fontWeight: 500 }}>Sensor Clearance</div>
                <div style={{ fontSize: '0.86rem', fontWeight: 600, color: '#18181B', marginTop: '3px' }}>25–30m AGL</div>
              </div>

              <div>
                <div style={{ fontSize: '0.72rem', color: '#71717A', fontWeight: 500 }}>Start Date</div>
                <div style={{ fontSize: '0.86rem', fontWeight: 600, color: '#18181B', marginTop: '3px' }}>{currentProject?.start_date || '2026-04-01'}</div>
              </div>

              <div>
                <div style={{ fontSize: '0.72rem', color: '#71717A', fontWeight: 500 }}>CRS Projection</div>
                <div style={{ fontSize: '0.86rem', fontWeight: 600, color: '#18181B', marginTop: '3px' }}>NAD83 / UTM 17N</div>
              </div>
            </div>
          </div>
        </div>

        {/* Categorized Deliverable Files Section (Official Deliverables - Read-Only) */}
        <div>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '12px' }}>
            <div>
              <h2 style={{ fontSize: '1.1rem', fontWeight: 700, color: '#000000', margin: 0 }}>
                Project Deliverables &amp; Data Files
              </h2>
              <p style={{ fontSize: '0.78rem', color: '#71717A', margin: '2px 0 0' }}>
                Official certified datasets, flight lines, and geophysical grids generated by 3XMAG.
              </p>
            </div>
            <span style={{ fontSize: '0.78rem', color: '#71717A', fontFamily: 'monospace' }}>
              {(officialFiles || []).filter(f => f?.isReady).length} OF {(officialFiles || []).length} FILES READY
            </span>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
            {categories.map((cat) => {
              const catFiles = (officialFiles || []).filter(f => f?.category === cat.id);
              const isCollapsed = collapsedCategories[cat.id];
              return (
                <div key={cat.id} className="p-card" style={{ padding: 0, overflow: 'hidden' }}>
                  {/* Category Header */}
                  <div
                    onClick={() => toggleCategory(cat.id)}
                    style={{
                      padding: '12px 16px',
                      background: '#FAFAFA',
                      borderBottom: isCollapsed ? 'none' : '1px solid #E4E4E7',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      cursor: 'pointer',
                      userSelect: 'none'
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                      {isCollapsed ? <ChevronRight size={15} color="#71717A" /> : <ChevronDown size={15} color="#71717A" />}
                      <span style={{ fontWeight: 700, fontSize: '0.86rem', color: '#000000' }}>
                        {cat.title}
                      </span>
                      <span className="p-badge p-badge-gray" style={{ fontSize: '0.66rem' }}>
                        {catFiles.length} files
                      </span>
                    </div>

                    {catFiles.length > 0 && (
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          triggerZipDownload(cat.title);
                        }}
                        className="p-btn p-btn-secondary p-btn-sm"
                        style={{ fontSize: '0.72rem' }}
                      >
                        <Download size={12} /> ZIP Category
                      </button>
                    )}
                  </div>

                  {/* Files List Under This Category */}
                  {!isCollapsed && (
                    <div>
                      {catFiles.length === 0 ? (
                        <div style={{ padding: '14px 18px', color: '#71717A', fontSize: '0.8rem' }}>
                          No files available in this category yet.
                        </div>
                      ) : (
                        catFiles.map((file) => (
                          <div
                            key={file?.id || Math.random()}
                            style={{
                              padding: '11px 16px',
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'space-between',
                              borderBottom: '1px solid #E4E4E7'
                            }}
                          >
                            <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                              <div style={{ background: '#FAFAFA', color: '#000000', padding: '6px', border: '1px solid #E4E4E7' }}>
                                <FileText size={15} />
                              </div>
                              <div>
                                <div style={{ fontWeight: 600, fontSize: '0.84rem', color: '#000000' }}>
                                  {file?.name || 'Dataset File'}
                                </div>
                                <div style={{ fontSize: '0.72rem', color: '#71717A', display: 'flex', gap: '8px', marginTop: '2px', fontFamily: 'monospace' }}>
                                  <span>{file?.version || 'v1.0'}</span>
                                  <span>·</span>
                                  <span>{file?.size || 'N/A'}</span>
                                  <span>·</span>
                                  <span>Uploaded {file?.date || 'Recent'}</span>
                                </div>
                              </div>
                            </div>

                            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                              {file?.isReady ? (
                                <>
                                  <span className="p-badge p-badge-green" style={{ fontSize: '0.68rem' }}>
                                    READY
                                  </span>
                                  <button
                                    onClick={() => setPreviewFile(file)}
                                    className="p-btn p-btn-secondary p-btn-sm"
                                  >
                                    <Eye size={12} /> Preview
                                  </button>
                                  <button
                                    onClick={() => alert(`Simulated download of ${file?.name}`)}
                                    className="p-btn p-btn-primary p-btn-sm"
                                  >
                                    <Download size={12} /> Download
                                  </button>
                                </>
                              ) : (
                                <span className="p-badge p-badge-amber" style={{ fontSize: '0.68rem' }}>
                                  QC PENDING
                                </span>
                              )}
                            </div>
                          </div>
                        ))
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        {/* Section: Supplementary Project Documents & Client Uploads */}
        <div style={{ marginTop: '36px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '10px', marginBottom: '14px' }}>
            <div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <h2 style={{ fontSize: '1.1rem', fontWeight: 700, color: '#000000', margin: 0 }}>
                  Upload Supplementary Project Documents
                </h2>
                <span className="p-badge p-badge-blue" style={{ fontSize: '0.68rem' }}>
                  Client Inputs
                </span>
              </div>
              <p style={{ fontSize: '0.8rem', color: '#64748B', margin: '4px 0 0' }}>
                Transmit updated claim boundary polygons (.kmz/.kml), land access permits, exploration licenses, or surface collar tables for 3XMAG flight engineering review.
              </p>
            </div>
            <span style={{ fontSize: '0.78rem', color: '#71717A', fontFamily: 'monospace' }}>
              {(clientSupplementaryFiles || []).length} CLIENT DOCUMENTS
            </span>
          </div>

          {/* Toast Notice */}
          {docToast && (
            <div style={{ background: '#ECFDF5', border: '1px solid #A7F3D0', color: '#047857', padding: '10px 14px', borderRadius: '8px', fontSize: '0.8rem', display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '14px' }}>
              <CheckCircle2 size={16} /> {docToast}
            </div>
          )}

          {/* Upload Dropzone & Form Card */}
          <div className="p-card" style={{ padding: '20px 22px', marginBottom: '20px' }}>
            <form onSubmit={(e) => {
              e.preventDefault();
              if (!uploadDocName.trim()) {
                alert('Please enter a document title or select a file to upload.');
                return;
              }
              if (addClientFile) {
                addClientFile({
                  projectId: currentProject?.id || 'p1',
                  name: uploadDocName.trim(),
                  category: 'client_inputs',
                  categoryLabel: uploadDocType,
                  version: 'v1.0',
                  format: uploadDocFormat.toUpperCase(),
                  size: uploadDocSize || '3.5 MB',
                  isReady: true,
                  notes: uploadDocNotes.trim(),
                  uploadedBy: `Client (${activeClient.name})`,
                });
              }
              setUploadDocName('');
              setUploadDocNotes('');
              setDocToast(`Document "${uploadDocName.trim()}" successfully transmitted to 3XMAG Operations.`);
              setTimeout(() => setDocToast(''), 4500);
            }}>
              <div style={{ display: 'grid', gridTemplateColumns: '1.2fr 2fr', gap: '20px', alignItems: 'stretch' }}>
                {/* Drag and Drop Zone */}
                <div
                  onDragOver={(e) => { e.preventDefault(); setIsDraggingDoc(true); }}
                  onDragLeave={() => setIsDraggingDoc(false)}
                  onDrop={(e) => {
                    e.preventDefault();
                    setIsDraggingDoc(false);
                    const files = e.dataTransfer?.files;
                    if (files && files[0]) {
                      const f = files[0];
                      setUploadDocName(f.name);
                      const ext = f.name.split('.').pop()?.toUpperCase() || 'KMZ';
                      setUploadDocFormat(ext);
                      const sizeMB = (f.size / (1024 * 1024)).toFixed(1);
                      setUploadDocSize(`${sizeMB} MB`);
                    }
                  }}
                  style={{
                    border: isDraggingDoc ? '2px dashed #18181B' : '2px dashed #E2E8F0',
                    background: isDraggingDoc ? '#F4F4F5' : '#FAFAFA',
                    borderRadius: '10px',
                    padding: '24px 16px',
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    justifyContent: 'center',
                    textAlign: 'center',
                    cursor: 'pointer',
                    transition: 'all 0.15s ease'
                  }}
                  onClick={() => {
                    const input = document.createElement('input');
                    input.type = 'file';
                    input.accept = '.kmz,.kml,.pdf,.csv,.geojson,.tif,.tiff,.zip';
                    input.onchange = (e) => {
                      const file = e.target.files?.[0];
                      if (file) {
                        setUploadDocName(file.name);
                        const ext = file.name.split('.').pop()?.toUpperCase() || 'KMZ';
                        setUploadDocFormat(ext);
                        const sizeMB = (file.size / (1024 * 1024)).toFixed(1);
                        setUploadDocSize(`${sizeMB > 0 ? sizeMB : 1.2} MB`);
                      }
                    };
                    input.click();
                  }}
                >
                  <div style={{ width: '42px', height: '42px', borderRadius: '10px', background: '#FFFFFF', border: '1px solid #E2E8F0', display: 'flex', alignItems: 'center', justifyContent: 'center', marginBottom: '10px', color: '#18181B' }}>
                    <UploadCloud size={20} />
                  </div>
                  <div style={{ fontWeight: 600, fontSize: '0.84rem', color: '#18181B' }}>
                    {uploadDocName ? uploadDocName : 'Drag & drop spatial file or permit'}
                  </div>
                  <div style={{ fontSize: '0.74rem', color: '#71717A', marginTop: '3px' }}>
                    Click to browse (.kmz, .kml, .pdf, .csv, .geojson)
                  </div>
                  {uploadDocName && (
                    <div style={{ marginTop: '8px', fontSize: '0.7rem', color: '#059669', fontWeight: 600, background: '#ECFDF5', padding: '2px 8px', borderRadius: '4px' }}>
                      Selected ({uploadDocFormat} · {uploadDocSize})
                    </div>
                  )}
                </div>

                {/* Metadata Fields */}
                <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                  <div style={{ display: 'grid', gridTemplateColumns: '1.4fr 1.6fr', gap: '10px' }}>
                    <div>
                      <label className="p-label">Document Title / File Name</label>
                      <input
                        type="text"
                        required
                        placeholder="e.g. Revised_Boundary_Claim_2026.kmz"
                        value={uploadDocName}
                        onChange={(e) => setUploadDocName(e.target.value)}
                        className="p-input"
                      />
                    </div>
                    <div>
                      <label className="p-label">Classification / Document Type</label>
                      <select
                        value={uploadDocType}
                        onChange={(e) => setUploadDocType(e.target.value)}
                        className="p-select"
                      >
                        <option value="Property / Claim Boundary (KMZ/KML)">Property / Claim Boundary (KMZ/KML)</option>
                        <option value="Land Access & Mineral Rights Permit">Land Access &amp; Mineral Rights Permit</option>
                        <option value="Drill Collar / Assay Coordinates">Drill Collar / Assay Coordinates</option>
                        <option value="Environmental & Wildlife Waiver">Environmental &amp; Wildlife Waiver</option>
                        <option value="Other Supplementary Reference">Other Supplementary Reference</option>
                      </select>
                    </div>
                  </div>

                  <div>
                    <label className="p-label">Operational Notes for 3XMAG Flight Operations (Optional)</label>
                    <input
                      type="text"
                      placeholder="e.g. Updated east claim perimeter; covers mining concession valid through Nov 2026."
                      value={uploadDocNotes}
                      onChange={(e) => setUploadDocNotes(e.target.value)}
                      className="p-input"
                    />
                  </div>

                  <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: '4px' }}>
                    <button type="submit" className="p-btn p-btn-primary">
                      <UploadCloud size={14} /> Submit Document to 3XMAG
                    </button>
                  </div>
                </div>
              </div>
            </form>
          </div>

          {/* List of Client-Uploaded Documents */}
          <div className="p-card" style={{ padding: 0, overflow: 'hidden' }}>
            <div style={{ padding: '12px 18px', background: '#FAFAFA', borderBottom: '1px solid #E4E4E7', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <FolderKanban size={15} color="#52525B" />
                <span style={{ fontWeight: 700, fontSize: '0.86rem', color: '#18181B' }}>
                  Submitted Supplementary Documents
                </span>
                <span className="p-badge p-badge-gray" style={{ fontSize: '0.68rem' }}>
                  {clientSupplementaryFiles.length} uploaded
                </span>
              </div>
              <span style={{ fontSize: '0.72rem', color: '#71717A' }}>
                Clients may delete their own uploaded documents prior to survey sign-off
              </span>
            </div>

            {clientSupplementaryFiles.length === 0 ? (
              <div style={{ padding: '24px 20px', textAlign: 'center', color: '#71717A', fontSize: '0.82rem' }}>
                No supplementary documents submitted yet for <strong>{currentProject?.title}</strong>. Use the form above to upload boundary KMZs or land access permits for 3XMAG.
              </div>
            ) : (
              <div>
                {clientSupplementaryFiles.map((file) => (
                  <div
                    key={file.id}
                    style={{
                      padding: '12px 18px',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      borderBottom: '1px solid #E4E4E7',
                      gap: '14px',
                      flexWrap: 'wrap'
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: '12px', flex: 1, minWidth: '260px' }}>
                      <div style={{ background: '#F4F4F5', color: '#18181B', padding: '8px', borderRadius: '8px', border: '1px solid #E4E4E7' }}>
                        <FileCheck2 size={16} />
                      </div>
                      <div>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                          <span style={{ fontWeight: 600, fontSize: '0.86rem', color: '#18181B' }}>
                            {file.name}
                          </span>
                          <span className="p-badge p-badge-blue" style={{ fontSize: '0.66rem' }}>
                            {file.categoryLabel || 'Client Document'}
                          </span>
                        </div>
                        <div style={{ fontSize: '0.74rem', color: '#71717A', marginTop: '3px', display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                          <span>{file.format || 'FILE'}</span>
                          <span>·</span>
                          <span>{file.size || 'N/A'}</span>
                          <span>·</span>
                          <span>Uploaded {file.date || 'Recent'}</span>
                          {file.notes && (
                            <>
                              <span>·</span>
                              <span style={{ color: '#475569', fontStyle: 'italic' }}>"{file.notes}"</span>
                            </>
                          )}
                        </div>
                      </div>
                    </div>

                    <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                      <span className="p-badge p-badge-green" style={{ fontSize: '0.68rem', display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                        <Check size={11} /> Received by 3XMAG
                      </span>

                      <button
                        onClick={() => alert(`Simulated download of client file: ${file.name}`)}
                        className="p-btn p-btn-secondary p-btn-sm"
                      >
                        <Download size={12} /> Download
                      </button>

                      {deleteConfirmId === file.id ? (
                        <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                          <button
                            onClick={() => {
                              if (deleteClientFile) deleteClientFile(file.id);
                              setDeleteConfirmId(null);
                              setDocToast(`Removed supplementary file "${file.name}".`);
                              setTimeout(() => setDocToast(''), 3000);
                            }}
                            className="p-btn p-btn-primary p-btn-sm"
                            style={{ background: '#DC2626', borderColor: '#DC2626', color: '#FFFFFF', fontSize: '0.72rem' }}
                          >
                            Confirm Delete
                          </button>
                          <button
                            onClick={() => setDeleteConfirmId(null)}
                            className="p-btn p-btn-secondary p-btn-sm"
                            style={{ fontSize: '0.72rem' }}
                          >
                            Cancel
                          </button>
                        </div>
                      ) : (
                        <button
                          onClick={() => setDeleteConfirmId(file.id)}
                          className="p-btn p-btn-secondary p-btn-sm"
                          style={{ color: '#DC2626' }}
                          title="Delete this uploaded document"
                        >
                          <Trash2 size={12} /> Delete
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

      </main>

      {/* Book a Call Modal */}
      {bookingModalOpen && (
        <div className="p-modal-backdrop" onClick={() => setBookingModalOpen(false)}>
          <div className="p-modal" style={{ maxWidth: '460px' }} onClick={(e) => e.stopPropagation()}>
            <div className="p-modal-header">
              <h3 style={{ fontSize: '0.98rem', fontWeight: 700 }}>Schedule Mission Debrief</h3>
              <button onClick={() => setBookingModalOpen(false)} className="p-btn p-btn-secondary p-btn-sm">
                <X size={13} />
              </button>
            </div>

            <div className="p-modal-body">
              {/* Direct Mailto Priority Action */}
              <div style={{ background: '#F8FAFC', border: '1px solid #E2E8F0', borderRadius: '12px', padding: '14px 16px', marginBottom: '18px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '14px', flexWrap: 'wrap' }}>
                <div>
                  <div style={{ fontSize: '0.74rem', color: '#64748B', fontWeight: 500 }}>Direct Consultation Email</div>
                  <div style={{ fontSize: '0.86rem', fontWeight: 600, color: '#18181B', marginTop: '2px', wordBreak: 'break-all' }}>
                    l3rmd.algonquin@gmail.com
                  </div>
                </div>
                <a
                  href="mailto:l3rmd.algonquin@gmail.com?subject=3XMAG%20Project%20Consultation%20-%20Project%20Lead"
                  className="p-btn p-btn-primary p-btn-sm"
                  style={{ textDecoration: 'none', display: 'inline-flex', alignItems: 'center', gap: '6px' }}
                >
                  <Mail size={13} /> Compose Email
                </a>
              </div>

              {bookingConfirmed ? (
                <div style={{ textAlign: 'center', padding: '16px 10px' }}>
                  <CheckCircle2 size={36} color="#059669" style={{ margin: '0 auto 10px' }} />
                  <h4 style={{ fontSize: '0.98rem', fontWeight: 700, color: '#18181B' }}>Meeting Requested</h4>
                  <p style={{ fontSize: '0.82rem', color: '#64748B', marginTop: '6px' }}>
                    A calendar invitation has been prepared for <strong>{selectedDate} at {selectedTime}</strong>. Our team will verify airspace telemetry notes and follow up at <strong>l3rmd.algonquin@gmail.com</strong>.
                  </p>
                  <button onClick={() => setBookingModalOpen(false)} className="p-btn p-btn-primary" style={{ marginTop: '14px' }}>
                    Done
                  </button>
                </div>
              ) : (
                <>
                  <p style={{ fontSize: '0.82rem', color: '#64748B', marginBottom: '14px', lineHeight: 1.45 }}>
                    Or select an available time window to review interim aeromagnetic anomaly grids and target coordinates with <strong>{currentProject?.project_lead || 'Pablo Arzate'}</strong>:
                  </p>

                  <div style={{ marginBottom: '12px' }}>
                    <label className="p-label">Select Date</label>
                    <input
                      type="date"
                      value={selectedDate}
                      onChange={(e) => setSelectedDate(e.target.value)}
                      className="p-input"
                    />
                  </div>

                  <div>
                    <label className="p-label">Available Time Window</label>
                    <select
                      value={selectedTime}
                      onChange={(e) => setSelectedTime(e.target.value)}
                      className="p-select"
                    >
                      <option value="10:00 EST">10:00 AM EST (Morning Telemetry Review)</option>
                      <option value="14:00 EST">02:00 PM EST (Technical Processing QA)</option>
                      <option value="16:30 EST">04:30 PM EST (Deliverable Sign-off)</option>
                    </select>
                  </div>
                </>
              )}
            </div>

            {!bookingConfirmed && (
              <div className="p-modal-footer">
                <button onClick={() => setBookingModalOpen(false)} className="p-btn p-btn-secondary">
                  Cancel
                </button>
                <button onClick={() => setBookingConfirmed(true)} className="p-btn p-btn-primary">
                  Confirm Booking
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* In-Browser Data Preview Modal */}
      {previewFile && (
        <div className="p-modal-backdrop" onClick={() => setPreviewFile(null)}>
          <div className="p-modal" style={{ maxWidth: '820px', height: '600px' }} onClick={(e) => e.stopPropagation()}>
            <div className="p-modal-header">
              <div>
                <h3 style={{ fontSize: '0.96rem', fontWeight: 700 }}>In-Browser Data Inspector</h3>
                <p style={{ fontSize: '0.74rem', color: '#71717A', fontFamily: 'monospace' }}>{previewFile.name} · {previewFile.format}</p>
              </div>
              <button onClick={() => setPreviewFile(null)} className="p-btn p-btn-secondary p-btn-sm">
                <X size={13} />
              </button>
            </div>

            <div className="p-modal-body" style={{ flex: 1, padding: '16px', display: 'flex', flexDirection: 'column' }}>
              {/* PDF Documents Preview */}
              {previewFile.format === 'PDF' && (
                <div style={{ flex: 1, background: '#FAFAFA', border: '1px solid #E4E4E7', padding: '24px', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center' }}>
                  <FileText size={44} color="#000000" style={{ marginBottom: '12px' }} />
                  <h4 style={{ fontWeight: 700, fontSize: '1rem', color: '#000000' }}>Technical Survey Report</h4>
                  <p style={{ color: '#52525B', fontSize: '0.82rem', maxWidth: '440px', textAlign: 'center', marginTop: '6px' }}>
                    Document certified by 3XMAG Technologies Inc. Contains sensor calibration curves, diurnal magnetic baseline logs, and drill target coordinates.
                  </p>
                  <div style={{ display: 'flex', gap: '10px', marginTop: '16px' }}>
                    <button onClick={() => alert('Simulated page navigation')} className="p-btn p-btn-secondary p-btn-sm">Page 1 of 18</button>
                    <button onClick={() => alert('Simulated download')} className="p-btn p-btn-primary p-btn-sm"><Download size={13} /> Save PDF</button>
                  </div>
                </div>
              )}

              {/* CSV / Tabular Preview */}
              {previewFile.format === 'CSV' && (
                <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: '8px' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <span style={{ fontSize: '0.76rem', color: '#71717A', fontFamily: 'monospace' }}>Showing survey records · 450 total rows</span>
                    <div style={{ position: 'relative', width: '200px' }}>
                      <Search size={13} style={{ position: 'absolute', left: '8px', top: '7px', color: '#71717A' }} />
                      <input
                        type="text"
                        placeholder="Filter rows..."
                        value={csvSearchTerm}
                        onChange={(e) => setCsvSearchTerm(e.target.value)}
                        className="p-input"
                        style={{ padding: '3px 8px 3px 26px', fontSize: '0.74rem' }}
                      />
                    </div>
                  </div>
                  <div style={{ flex: 1, overflow: 'auto', border: '1px solid #E4E4E7' }}>
                    <table className="p-table" style={{ fontSize: '0.75rem' }}>
                      <thead>
                        <tr>
                          <th>Line ID</th>
                          <th>Easting UTM</th>
                          <th>Northing UTM</th>
                          <th>Mag Residual (nT)</th>
                          <th>Altitude AGL (m)</th>
                          <th>QC Flag</th>
                        </tr>
                      </thead>
                      <tbody>
                        {[
                          { line: 'L1001.01', east: '488310.2', north: '5148920.4', mag: '54210.82', alt: '30.2', flag: 'PASS' },
                          { line: 'L1001.02', east: '488320.5', north: '5148920.8', mag: '54212.14', alt: '29.8', flag: 'PASS' },
                          { line: 'L1001.03', east: '488330.8', north: '5148921.1', mag: '54228.60', alt: '30.1', flag: 'TARGET' },
                          { line: 'L1001.04', east: '488341.0', north: '5148921.5', mag: '54284.95', alt: '30.4', flag: 'ANOMALY_HIGH' },
                          { line: 'L1001.05', east: '488351.4', north: '5148921.9', mag: '54219.40', alt: '29.9', flag: 'PASS' },
                        ].filter(r => !csvSearchTerm || r.line.toLowerCase().includes(csvSearchTerm.toLowerCase()) || r.flag.toLowerCase().includes(csvSearchTerm.toLowerCase())).map((row, i) => (
                          <tr key={i}>
                            <td><strong>{row.line}</strong></td>
                            <td>{row.east}</td>
                            <td>{row.north}</td>
                            <td>{row.mag}</td>
                            <td>{row.alt}</td>
                            <td>
                              <span className={`p-badge ${row.flag === 'PASS' ? 'p-badge-green' : 'p-badge-amber'}`} style={{ fontSize: '0.66rem' }}>
                                {row.flag}
                              </span>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {/* KMZ Preview */}
              {previewFile.format === 'KMZ' && (
                <div style={{ flex: 1, background: '#F8FAFC', padding: '24px', borderRadius: '12px', border: '1px solid #E2E8F0', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', color: '#18181B' }}>
                  <div style={{ width: '48px', height: '48px', borderRadius: '12px', background: '#FFFFFF', border: '1px solid #E2E8F0', display: 'flex', alignItems: 'center', justifyContent: 'center', marginBottom: '12px', color: '#2563EB' }}>
                    <Layers size={24} />
                  </div>
                  <h4 style={{ fontWeight: 600, fontSize: '0.98rem', color: '#18181B' }}>KMZ Flight Line Geometry</h4>
                  <p style={{ color: '#64748B', fontSize: '0.8rem', maxWidth: '420px', textAlign: 'center', marginTop: '6px', lineHeight: 1.45 }}>
                    Flight survey boundary: 450 line-km at 50m line spacing. Geotagged trajectory points aligned with regional WGS84 ellipsoid.
                  </p>
                  <button onClick={() => alert('Simulated KMZ export to Google Earth')} className="p-btn p-btn-secondary p-btn-sm" style={{ marginTop: '14px' }}>
                    Export to GIS / Google Earth
                  </button>
                </div>
              )}

              {/* GRD / GeoTIFF Preview */}
              {(previewFile.format === 'GRD' || previewFile.format === 'TIFF') && (
                <div style={{ flex: 1, background: '#F8FAFC', padding: '20px', borderRadius: '12px', border: '1px solid #E2E8F0', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', color: '#18181B' }}>
                  <div style={{ width: '48px', height: '48px', borderRadius: '12px', background: '#FFFFFF', border: '1px solid #E2E8F0', display: 'flex', alignItems: 'center', justifyContent: 'center', marginBottom: '12px', color: '#059669' }}>
                    <Activity size={24} />
                  </div>
                  <h4 style={{ fontWeight: 600, fontSize: '0.98rem', color: '#18181B' }}>Geophysical Grid Heatmap Inspector</h4>
                  <div style={{ width: '320px', height: '100px', borderRadius: '10px', background: 'linear-gradient(90deg, #0284C7, #0D9488, #EAB308, #EF4444)', margin: '14px 0', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 700, fontSize: '0.78rem', letterSpacing: '0.04em', color: '#FFFFFF', textShadow: '0 1px 2px rgba(0,0,0,0.4)', border: '1px solid rgba(0,0,0,0.1)' }}>
                    TOTAL FIELD RESIDUAL (nT)
                  </div>
                  <span style={{ fontSize: '0.72rem', color: '#64748B' }}>Grid Dimensions: 1200 x 850 cells · Cell Size: 2.5m</span>
                </div>
              )}

              {/* Fallback */}
              {!['PDF', 'CSV', 'KMZ', 'GRD', 'TIFF'].includes(previewFile.format) && (
                <div style={{ flex: 1, background: '#FAFAFA', border: '1px solid #E4E4E7', padding: '24px', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center' }}>
                  <AlertTriangle size={36} color="#000000" style={{ marginBottom: '10px' }} />
                  <h4 style={{ fontSize: '0.94rem', fontWeight: 700 }}>Binary Telemetry Stream</h4>
                  <p style={{ color: '#52525B', fontSize: '0.82rem', maxWidth: '400px', textAlign: 'center', marginTop: '4px' }}>
                    In-browser preview is not supported for raw .{previewFile.format.toLowerCase()} files. Download the archive to inspect with your GIS workstation.
                  </p>
                  <button onClick={() => alert(`Simulated download of ${previewFile.name}`)} className="p-btn p-btn-primary p-btn-sm" style={{ marginTop: '12px' }}>
                    <Download size={12} /> Download Raw File ({previewFile.size})
                  </button>
                </div>
              )}
            </div>

            <div className="p-modal-footer">
              <button onClick={() => setPreviewFile(null)} className="p-btn p-btn-secondary">
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Client Account Profile Modal */}
      {profileModalOpen && (
        <div className="p-modal-backdrop" onClick={() => setProfileModalOpen(false)}>
          <div className="p-modal" style={{ maxWidth: '580px' }} onClick={(e) => e.stopPropagation()}>
            <div className="p-modal-header" style={{ padding: '16px 20px', borderBottom: '1px solid #E4E4E7' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                <div style={{ width: '32px', height: '32px', borderRadius: '8px', background: '#18181B', color: '#FFFFFF', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 700, fontSize: '0.86rem' }}>
                  {activeClient?.name?.charAt(0) || 'C'}
                </div>
                <div>
                  <h3 style={{ fontSize: '0.98rem', fontWeight: 700, color: '#18181B', margin: 0 }}>
                    Client Account Profile
                  </h3>
                  <p style={{ fontSize: '0.74rem', color: '#71717A', margin: '2px 0 0' }}>
                    Authenticated Corporate Portal Session
                  </p>
                </div>
              </div>
              <button 
                onClick={() => setProfileModalOpen(false)} 
                className="p-btn p-btn-secondary p-btn-sm"
              >
                <X size={13} />
              </button>
            </div>

            <div className="p-modal-body" style={{ padding: '20px', maxHeight: '78vh', overflowY: 'auto' }}>
              {/* Notice Banner explaining company and permissions read-only policy */}
              <div style={{ background: '#F8FAFC', border: '1px solid #E2E8F0', borderRadius: '10px', padding: '12px 14px', marginBottom: '18px', display: 'flex', alignItems: 'flex-start', gap: '10px' }}>
                <ShieldCheck size={18} color="#0284C7" style={{ flexShrink: 0, marginTop: '2px' }} />
                <div style={{ fontSize: '0.76rem', color: '#475569', lineHeight: 1.45 }}>
                  Organization affiliation and authorized survey scopes are managed under your master exploration agreement with 3XMAG Technologies Inc. Contact <strong style={{ color: '#18181B' }}>operations@3xmag.ca</strong> to update company records or expand project clearances.
                </div>
              </div>

              {/* Success Toast */}
              {profileToast && (
                <div style={{ background: '#ECFDF5', border: '1px solid #A7F3D0', color: '#047857', padding: '10px 14px', borderRadius: '8px', fontSize: '0.8rem', display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '16px' }}>
                  <CheckCircle2 size={16} /> {profileToast}
                </div>
              )}

              {/* Section 1: Read-Only Corporate Credentials */}
              <div style={{ marginBottom: '20px' }}>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '10px' }}>
                  <span style={{ fontSize: '0.76rem', fontWeight: 700, color: '#71717A', textTransform: 'uppercase', letterSpacing: '0.04em' }}>
                    Corporate Credentials (Read-Only)
                  </span>
                  <span className="p-badge p-badge-gray" style={{ fontSize: '0.66rem', display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                    <Lock size={10} /> Admin Managed
                  </span>
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
                  <div>
                    <label className="p-label" style={{ fontSize: '0.72rem' }}>Full Name</label>
                    <input
                      type="text"
                      disabled
                      value={activeClient?.name || ''}
                      className="p-input"
                      style={{ background: '#F4F4F5', color: '#71717A', cursor: 'not-allowed' }}
                    />
                  </div>
                  <div>
                    <label className="p-label" style={{ fontSize: '0.72rem' }}>Corporate Email</label>
                    <input
                      type="text"
                      disabled
                      value={activeClient?.email || ''}
                      className="p-input"
                      style={{ background: '#F4F4F5', color: '#71717A', cursor: 'not-allowed' }}
                    />
                  </div>
                  <div>
                    <label className="p-label" style={{ fontSize: '0.72rem' }}>Organization / Company</label>
                    <input
                      type="text"
                      disabled
                      value={activeClient?.organization || ''}
                      className="p-input"
                      style={{ background: '#F4F4F5', color: '#71717A', cursor: 'not-allowed' }}
                    />
                  </div>
                  <div>
                    <label className="p-label" style={{ fontSize: '0.72rem' }}>Industry / Sector</label>
                    <input
                      type="text"
                      disabled
                      value={activeClient?.sector || ''}
                      className="p-input"
                      style={{ background: '#F4F4F5', color: '#71717A', cursor: 'not-allowed' }}
                    />
                  </div>
                </div>

                <div style={{ marginTop: '12px' }}>
                  <label className="p-label" style={{ fontSize: '0.72rem' }}>Authorized Project Scopes</label>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px', marginTop: '4px', background: '#F4F4F5', padding: '10px 12px', borderRadius: '8px', border: '1px solid #E4E4E7' }}>
                    {(activeClient?.assignedProjectIds || []).length === 0 ? (
                      <span style={{ fontSize: '0.74rem', color: '#71717A' }}>Default demo scope (Sudbury Sweep)</span>
                    ) : (
                      (activeClient?.assignedProjectIds || []).map(pid => {
                        const proj = projects.find(p => p.id === pid);
                        return (
                          <span key={pid} className="p-badge p-badge-blue" style={{ fontSize: '0.72rem', padding: '3px 8px' }}>
                            {proj?.title || pid}
                          </span>
                        );
                      })
                    )}
                  </div>
                </div>
              </div>

              {/* Section 2: Editable Personal Details (Phone & Password) */}
              <div style={{ background: '#FFFFFF', border: '1px solid #E2E8F0', borderRadius: '10px', padding: '16px' }}>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '12px' }}>
                  <span style={{ fontSize: '0.76rem', fontWeight: 700, color: '#18181B', textTransform: 'uppercase', letterSpacing: '0.04em' }}>
                    Editable Contact &amp; Security Settings
                  </span>
                  <span className="p-badge p-badge-green" style={{ fontSize: '0.66rem' }}>
                    Client Editable
                  </span>
                </div>

                <div style={{ marginBottom: '14px' }}>
                  <label className="p-label">Direct Contact Phone Number</label>
                  <input
                    type="tel"
                    value={profilePhone}
                    onChange={(e) => setProfilePhone(e.target.value)}
                    placeholder="+1 (555) 000-0000"
                    className="p-input"
                  />
                  <span style={{ fontSize: '0.7rem', color: '#71717A', marginTop: '3px', display: 'block' }}>
                    Used by the 3XMAG Flight Operations team for urgent mission alerts and debrief calls.
                  </span>
                </div>

                <div>
                  <label className="p-label">Change Portal Password / Access Token</label>
                  <input
                    type="password"
                    value={profilePassword}
                    onChange={(e) => setProfilePassword(e.target.value)}
                    placeholder="Enter new password (leave blank to keep current)"
                    className="p-input"
                  />
                  <span style={{ fontSize: '0.7rem', color: '#71717A', marginTop: '3px', display: 'block' }}>
                    Must be at least 6 characters. Leave blank if you do not wish to change your password.
                  </span>
                </div>
              </div>
            </div>

            <div className="p-modal-footer" style={{ padding: '14px 20px', borderTop: '1px solid #E4E4E7', display: 'flex', justifyContent: 'flex-end', gap: '8px' }}>
              <button
                type="button"
                onClick={() => setProfileModalOpen(false)}
                className="p-btn p-btn-secondary"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  if (updateClient) {
                    updateClient(activeClient.id, {
                      phone: profilePhone.trim(),
                      ...(profilePassword.trim() ? { password: profilePassword.trim() } : {})
                    });
                  }
                  setProfileToast('Contact phone and security preferences saved successfully.');
                  setTimeout(() => {
                    setProfileToast('');
                    setProfileModalOpen(false);
                  }, 1200);
                }}
                className="p-btn p-btn-primary"
              >
                Save Profile Changes
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
