import React, { useState, useRef } from 'react';
import { usePortalMockState } from '../../context/PortalMockStateContext';
import { 
  Inbox, 
  FolderKanban, 
  Clock, 
  Activity, 
  ArrowUpRight, 
  TrendingUp,
  MapPin,
  Calendar,
  DollarSign,
  Plus,
  UploadCloud,
  FileText,
  AlertCircle,
  AlertTriangle,
  Phone,
  ArrowRight,
  X,
  CheckCircle2,
  Layers,
  Send
} from 'lucide-react';
import { getPriorityScore } from '../../utils/prioritySort';
import '../portalStyles.css';

export default function AdminDashboard({ onSelectTab }) {
  const { 
    inquiries, 
    projects, 
    clientFiles, 
    auditLogs, 
    activeAdminRole,
    saveProject,
    toggleProjectMapVisibility,
    addClientFile,
    addInquiryNote
  } = usePortalMockState();

  const [toastMessage, setToastMessage] = useState('');

  // Modal states for Quick Action Launcher
  const [showNewProjectModal, setShowNewProjectModal] = useState(false);
  const [showAddToMapModal, setShowAddToMapModal] = useState(false);
  const [showUploadModal, setShowUploadModal] = useState(false);
  const [showLogNoteModal, setShowLogNoteModal] = useState(false);

  // Form states for modals
  const [newProjectData, setNewProjectData] = useState({
    title: '',
    organization: '',
    sector: 'mining',
    method: 'UAV Aeromagnetics',
    location: '',
    lat: 46.5,
    lng: -81.0,
    budget: '$50,000 – $100,000',
    timeline: '1-3 Months',
    public_summary: '',
  });

  const [selectedMapProjectId, setSelectedMapProjectId] = useState('');
  const dashFileInputRef = useRef(null);
  const [selectedDashFile, setSelectedDashFile] = useState(null);
  const [uploadData, setUploadData] = useState({
    projectId: projects[0]?.id || '',
    name: '',
    category: 'processed_grids',
    categoryLabel: 'Processed Grids & Magnetics',
    format: 'GRD',
    size: '24.5 MB',
  });

  const [noteData, setNoteData] = useState({
    targetType: 'inquiry', // 'inquiry' | 'project'
    targetId: inquiries[0]?.id || '',
    text: '',
  });

  const showToast = (msg) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(''), 3500);
  };

  const activeProjects = projects.filter(p => p.status === 'active');
  const newInquiries = inquiries.filter(i => i.status === 'New');
  const pendingFiles = clientFiles.filter(f => !f.isReady);
  const mappedProjects = projects.filter(p => p.show_on_map);
  const unmappedProjects = projects.filter(p => !p.show_on_map);

  // Top high priority items
  const prioritizedInquiries = [...inquiries]
    .map(i => ({ ...i, priority: getPriorityScore(i) }))
    .sort((a, b) => b.priority.score - a.priority.score)
    .slice(0, 4);

  // Handlers for Quick Action Launcher Modals
  const handleCreateProject = (e) => {
    e.preventDefault();
    if (!newProjectData.title.trim()) return;

    saveProject({
      ...newProjectData,
      status: 'active',
      stage: 'planning',
      start_date: new Date().toISOString().substring(0, 10),
      expected_delivery: new Date(Date.now() + 60 * 24 * 60 * 60 * 1000).toISOString().substring(0, 10),
      project_lead: activeAdminRole === 'super_admin' ? 'Pablo Arzate' : 'Marcus Vance',
      contact_email: 'operations@3xmag.ca',
      show_on_map: false,
      pin_color: newProjectData.sector === 'mining' ? '#eab308' : newProjectData.sector === 'defense' ? '#ef4444' : '#22c55e',
      client_ids: [],
    });

    setShowNewProjectModal(false);
    setNewProjectData({
      title: '',
      organization: '',
      sector: 'mining',
      method: 'UAV Aeromagnetics',
      location: '',
      lat: 46.5,
      lng: -81.0,
      budget: '$50,000 – $100,000',
      timeline: '1-3 Months',
      public_summary: '',
    });
    showToast('Project created successfully!');
  };

  const handleConfirmAddToMap = (e) => {
    e.preventDefault();
    if (!selectedMapProjectId) return;
    toggleProjectMapVisibility(selectedMapProjectId);
    setShowAddToMapModal(false);
    showToast('Project placed on flight operations map!');
  };

  const handleUploadDeliverable = (e) => {
    e.preventDefault();
    if (!uploadData.name.trim()) return;

    if (addClientFile) {
      addClientFile({
        projectId: uploadData.projectId,
        name: uploadData.name,
        category: uploadData.category,
        categoryLabel: uploadData.categoryLabel,
        format: uploadData.format,
        size: uploadData.size,
        version: 'v1.0',
      });
    }

    setShowUploadModal(false);
    setSelectedDashFile(null);
    if (dashFileInputRef.current) dashFileInputRef.current.value = '';
    setUploadData({
      projectId: projects[0]?.id || '',
      name: '',
      category: 'processed_grids',
      categoryLabel: 'Processed Grids & Magnetics',
      format: 'GRD',
      size: '24.5 MB',
    });
    showToast('Deliverable file uploaded successfully!');
  };

  const handleLogNote = (e) => {
    e.preventDefault();
    if (!noteData.text.trim()) return;

    if (noteData.targetType === 'inquiry') {
      addInquiryNote(noteData.targetId, noteData.text);
      showToast('Internal note logged to inquiry!');
    } else {
      const proj = projects.find(p => p.id === noteData.targetId);
      if (proj) {
        saveProject({
          ...proj,
          private_details: (proj.private_details ? proj.private_details + ' | ' : '') + `[${new Date().toISOString().substring(0, 10)}] ${noteData.text}`
        });
        showToast('Internal note logged to project!');
      }
    }

    setShowLogNoteModal(false);
    setNoteData(prev => ({ ...prev, text: '' }));
  };

  return (
    <div className="space-y-6">
      {/* Toast Notification */}
      {toastMessage && (
        <div style={{ background: '#ECFDF5', border: '1px solid #A7F3D0', color: '#047857', padding: '10px 16px', borderRadius: '8px', marginBottom: '14px', fontSize: '0.82rem', display: 'flex', alignItems: 'center', gap: '8px', boxShadow: '0 1px 2px rgba(0,0,0,0.03)' }}>
          <CheckCircle2 size={15} color="#059669" /> {toastMessage}
        </div>
      )}

      {/* Page Header with Quick Action Launcher in Top-Right or Toolbar */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-2">
        <div>
          <h1 style={{ fontSize: '1.45rem', fontWeight: 700, color: '#18181B' }}>Operations Dashboard</h1>
          <p style={{ fontSize: '0.82rem', color: '#71717A', marginTop: '2px' }}>
            Real-time overview of active surveys, incoming inquiries, and team deliverables
          </p>
        </div>

        {/* 1. Quick Action Launcher */}
        <div className="flex items-center gap-2.5 flex-wrap">
          {/* Primary Button (+ New Project) */}
          <button
            type="button"
            onClick={() => setShowNewProjectModal(true)}
            className="inline-flex items-center gap-2 px-3.5 py-2 text-sm font-medium rounded-lg bg-zinc-900 text-white hover:bg-zinc-800 shadow-xs transition-colors cursor-pointer"
          >
            <Plus size={16} />
            <span>+ New Project</span>
          </button>

          {/* Secondary Button: Add to Map */}
          <button
            type="button"
            onClick={() => {
              if (unmappedProjects.length > 0) {
                setSelectedMapProjectId(unmappedProjects[0].id);
              } else if (projects.length > 0) {
                setSelectedMapProjectId(projects[0].id);
              }
              setShowAddToMapModal(true);
            }}
            className="inline-flex items-center gap-2 px-3.5 py-2 text-sm font-medium rounded-lg bg-white border border-zinc-200 text-zinc-700 hover:bg-zinc-50 hover:border-zinc-300 shadow-xs transition-colors cursor-pointer"
          >
            <MapPin size={15} className="text-zinc-500" />
            <span>Add to Map</span>
          </button>

          {/* Secondary Button: Upload Deliverable */}
          <button
            type="button"
            onClick={() => setShowUploadModal(true)}
            className="inline-flex items-center gap-2 px-3.5 py-2 text-sm font-medium rounded-lg bg-white border border-zinc-200 text-zinc-700 hover:bg-zinc-50 hover:border-zinc-300 shadow-xs transition-colors cursor-pointer"
          >
            <UploadCloud size={15} className="text-zinc-500" />
            <span>Upload Deliverable</span>
          </button>

          {/* Secondary Button: Log Note */}
          <button
            type="button"
            onClick={() => setShowLogNoteModal(true)}
            className="inline-flex items-center gap-2 px-3.5 py-2 text-sm font-medium rounded-lg bg-white border border-zinc-200 text-zinc-700 hover:bg-zinc-50 hover:border-zinc-300 shadow-xs transition-colors cursor-pointer"
          >
            <FileText size={15} className="text-zinc-500" />
            <span>Log Note</span>
          </button>
        </div>
      </div>

      {/* 2. ACTION REQUIRED SECTION: 3-COLUMN CARD GRID */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 my-6">
        {/* Card 1: Unquoted Inquiries */}
        <div className="bg-white rounded-xl border border-amber-200/80 p-4 shadow-xs flex flex-col justify-between hover:border-amber-300 transition-all">
          <div>
            <div className="flex items-center justify-between mb-2">
              <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-xs font-medium bg-amber-50 text-amber-700 border border-amber-200/60">
                <span className="w-1.5 h-1.5 rounded-full bg-amber-500 animate-pulse"></span>
                Needs Response
              </span>
              <span className="text-xs text-zinc-400 font-mono">&gt; 24h</span>
            </div>
            <h4 className="text-sm font-semibold text-zinc-900 mb-1">2 Inquiries Awaiting Quote</h4>
            <p className="text-xs text-zinc-500 line-clamp-2">
              Aurora Critical Minerals and Laurentian Forestry scopes pending formal survey quotes.
            </p>
          </div>
          <div className="pt-3 border-t border-amber-100/80 mt-3">
            <button 
              type="button"
              onClick={() => onSelectTab('inquiries')} 
              className="text-xs font-semibold text-amber-800 hover:text-amber-900 bg-transparent p-0 flex items-center gap-1 transition-colors cursor-pointer border-none"
              style={{ background: 'transparent', border: 'none', padding: 0 }}
            >
              Review &amp; Quote &rarr;
            </button>
          </div>
        </div>

        {/* Card 2: Overdue Delivery */}
        <div className="bg-white rounded-xl border border-rose-200/80 p-4 shadow-xs flex flex-col justify-between hover:border-rose-300 transition-all">
          <div>
            <div className="flex items-center justify-between mb-2">
              <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-xs font-medium bg-rose-50 text-rose-700 border border-rose-200/60">
                <span className="w-1.5 h-1.5 rounded-full bg-rose-500"></span>
                Past Target Date
              </span>
              <span className="text-xs text-zinc-400 font-mono">Apr 15</span>
            </div>
            <h4 className="text-sm font-semibold text-zinc-900 mb-1">1 Survey Past Delivery</h4>
            <p className="text-xs text-zinc-500 line-clamp-2">
              Mer Bleue Ordnance Mapping target delivery was Apr 15. Final QA sign-off pending.
            </p>
          </div>
          <div className="pt-3 border-t border-rose-100/80 mt-3">
            <button 
              type="button"
              onClick={() => onSelectTab('projects')} 
              className="text-xs font-semibold text-rose-800 hover:text-rose-900 bg-transparent p-0 flex items-center gap-1 transition-colors cursor-pointer border-none"
              style={{ background: 'transparent', border: 'none', padding: 0 }}
            >
              View Timeline &rarr;
            </button>
          </div>
        </div>

        {/* Card 3: Call Request */}
        <div className="bg-white rounded-xl border border-blue-200/80 p-4 shadow-xs flex flex-col justify-between hover:border-blue-300 transition-all">
          <div>
            <div className="flex items-center justify-between mb-2">
              <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-xs font-medium bg-blue-50 text-blue-700 border border-blue-200/60">
                <span className="w-1.5 h-1.5 rounded-full bg-blue-500"></span>
                Consultation
              </span>
            </div>
            <h4 className="text-sm font-semibold text-zinc-900 mb-1">1 Call Requested</h4>
            <p className="text-xs text-zinc-500 line-clamp-2">
              Markus Tremblay requested video call regarding Algonquin LiDAR canopy penetration.
            </p>
          </div>
          <div className="pt-3 border-t border-blue-100/80 mt-3">
            <button 
              type="button"
              onClick={() => onSelectTab('inquiries')} 
              className="text-xs font-semibold text-blue-800 hover:text-blue-900 bg-transparent p-0 flex items-center gap-1 transition-colors cursor-pointer border-none"
              style={{ background: 'transparent', border: 'none', padding: 0 }}
            >
              Schedule Call &rarr;
            </button>
          </div>
        </div>
      </div>

      {/* Top Stat Cards */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '14px' }}>
        <div className="p-card" style={{ display: 'flex', alignItems: 'center', gap: '16px', padding: '18px 20px' }}>
          <div style={{ width: '42px', height: '42px', borderRadius: '10px', background: '#F4F4F5', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#27272A', flexShrink: 0 }}>
            <Inbox size={20} />
          </div>
          <div>
            <div style={{ fontSize: '0.75rem', color: '#71717A', fontWeight: 600, letterSpacing: '0.02em' }}>New Inquiries</div>
            <div style={{ fontSize: '1.65rem', fontWeight: 700, color: '#18181B', lineHeight: 1.2, marginTop: '2px' }}>{newInquiries.length}</div>
            <div style={{ fontSize: '0.75rem', color: '#71717A', display: 'flex', alignItems: 'center', gap: '4px', marginTop: '3px' }}>
              <TrendingUp size={12} className="text-zinc-500" /> {inquiries.length} total in pipeline
            </div>
          </div>
        </div>

        <div className="p-card" style={{ display: 'flex', alignItems: 'center', gap: '16px', padding: '18px 20px' }}>
          <div style={{ width: '42px', height: '42px', borderRadius: '10px', background: '#F4F4F5', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#27272A', flexShrink: 0 }}>
            <FolderKanban size={20} />
          </div>
          <div>
            <div style={{ fontSize: '0.75rem', color: '#71717A', fontWeight: 600, letterSpacing: '0.02em' }}>Active Projects</div>
            <div style={{ fontSize: '1.65rem', fontWeight: 700, color: '#18181B', lineHeight: 1.2, marginTop: '2px' }}>{activeProjects.length}</div>
            <div style={{ fontSize: '0.75rem', color: '#71717A', marginTop: '3px' }}>
              {mappedProjects.length} displayed on map
            </div>
          </div>
        </div>

        <div className="p-card" style={{ display: 'flex', alignItems: 'center', gap: '16px', padding: '18px 20px' }}>
          <div style={{ width: '42px', height: '42px', borderRadius: '10px', background: '#F4F4F5', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#27272A', flexShrink: 0 }}>
            <Clock size={20} />
          </div>
          <div>
            <div style={{ fontSize: '0.75rem', color: '#71717A', fontWeight: 600, letterSpacing: '0.02em' }}>Pending Processing</div>
            <div style={{ fontSize: '1.65rem', fontWeight: 700, color: '#18181B', lineHeight: 1.2, marginTop: '2px' }}>{pendingFiles.length}</div>
            <div style={{ fontSize: '0.75rem', color: '#71717A', marginTop: '3px' }}>
              {clientFiles.filter(f => f.isReady).length} deliverables ready
            </div>
          </div>
        </div>

        <div className="p-card" style={{ display: 'flex', alignItems: 'center', gap: '16px', padding: '18px 20px' }}>
          <div style={{ width: '42px', height: '42px', borderRadius: '10px', background: '#F4F4F5', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#27272A', flexShrink: 0 }}>
            <Activity size={20} />
          </div>
          <div>
            <div style={{ fontSize: '0.75rem', color: '#71717A', fontWeight: 600, letterSpacing: '0.02em' }}>Audit Logs</div>
            <div style={{ fontSize: '1.65rem', fontWeight: 700, color: '#18181B', lineHeight: 1.2, marginTop: '2px' }}>{auditLogs.length}</div>
            <div style={{ fontSize: '0.75rem', color: '#71717A', marginTop: '3px' }}>
              Append-only compliance log
            </div>
          </div>
        </div>
      </div>

      {/* Main Dashboard Two-Column Section */}
      <div style={{ display: 'grid', gridTemplateColumns: '2fr 1.2fr', gap: '18px' }}>
        
        {/* Left Column: Top Prioritized Intakes */}
        <div className="p-card" style={{ padding: '20px 22px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', paddingBottom: '14px', borderBottom: '1px solid #F4F4F5', marginBottom: '8px' }}>
            <div>
              <h3 style={{ fontSize: '0.96rem', fontWeight: 700, color: '#18181B', margin: 0 }}>Priority Inquiries</h3>
              <p style={{ fontSize: '0.78rem', color: '#71717A', margin: '3px 0 0' }}>Sorted by operational timeline duration first, then budget ceiling</p>
            </div>
            {activeAdminRole !== 'editor' && (
              <button 
                onClick={() => onSelectTab('inquiries')}
                className="p-btn p-btn-secondary p-btn-sm"
              >
                View all inquiries <ArrowUpRight size={13} />
              </button>
            )}
          </div>

          <div style={{ display: 'flex', flexDirection: 'column' }}>
            {prioritizedInquiries.map((inq, idx) => (
              <div 
                key={inq.id} 
                style={{ 
                  padding: '14px 4px', 
                  borderTop: idx > 0 ? '1px solid #F4F4F5' : 'none',
                  display: 'flex', 
                  alignItems: 'center', 
                  justifyContent: 'space-between',
                  gap: '14px'
                }}
              >
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                    <span style={{ fontWeight: 600, fontSize: '0.88rem', color: '#18181B' }}>{inq.name}</span>
                    <span style={{ fontSize: '0.78rem', color: '#71717A' }}>· {inq.organization || 'Independent'}</span>
                  </div>
                  <div style={{ fontSize: '0.8rem', color: '#52525B', marginTop: '2px' }}>
                    {inq.projectType}
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '14px', fontSize: '0.74rem', color: '#71717A', marginTop: '4px' }}>
                    <span style={{ display: 'flex', alignItems: 'center', gap: '3px' }}>
                      <MapPin size={11} style={{ color: '#94A3B8' }} /> {inq.location}
                    </span>
                    <span style={{ display: 'flex', alignItems: 'center', gap: '3px' }}>
                      <Calendar size={11} style={{ color: '#94A3B8' }} /> {inq.timeline}
                    </span>
                    <span style={{ display: 'flex', alignItems: 'center', gap: '3px' }}>
                      <DollarSign size={11} style={{ color: '#94A3B8' }} /> {inq.budget}
                    </span>
                  </div>
                </div>

                <div style={{ textAlign: 'right', display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: '6px', flexShrink: 0 }}>
                  <span className={`p-badge ${inq.priority.tierLabel === 'High Priority' ? 'p-badge-green' : 'p-badge-blue'}`}>
                    <span className="p-badge-dot" /> {inq.priority.tierLabel}
                  </span>
                  <span className={`p-badge ${inq.status === 'Won' ? 'p-badge-green' : inq.status === 'New' ? 'p-badge-blue' : inq.status === 'In Review' ? 'p-badge-amber' : 'p-badge-gray'}`}>
                    {inq.status}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Right Column: Recent Operational Activity */}
        <div className="p-card" style={{ padding: '20px 22px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', paddingBottom: '14px', borderBottom: '1px solid #F4F4F5', marginBottom: '12px' }}>
            <div>
              <h3 style={{ fontSize: '0.96rem', fontWeight: 700, color: '#18181B', margin: 0 }}>Recent Activity</h3>
              <p style={{ fontSize: '0.78rem', color: '#71717A', margin: '3px 0 0' }}>Audit trail of survey updates &amp; publications</p>
            </div>
            {activeAdminRole === 'super_admin' && (
              <button 
                onClick={() => onSelectTab('audit')} 
                className="p-btn p-btn-secondary p-btn-sm"
              >
                Full audit log
              </button>
            )}
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
            {auditLogs.slice(0, 5).map((log, idx) => (
              <div 
                key={log.id} 
                style={{ 
                  display: 'flex', 
                  gap: '12px', 
                  alignItems: 'flex-start', 
                  fontSize: '0.8rem', 
                  paddingBottom: idx < 4 ? '10px' : 0, 
                  borderBottom: idx < 4 ? '1px solid #F4F4F5' : 'none' 
                }}
              >
                <div style={{ 
                  width: '6px', 
                  height: '6px', 
                  borderRadius: '9999px',
                  background: '#71717A',
                  marginTop: '6px',
                  flexShrink: 0
                }} />
                <div>
                  <div style={{ color: '#18181B', fontWeight: 500, lineHeight: 1.4 }}>{log.diff}</div>
                  <div style={{ color: '#A1A1AA', fontSize: '0.72rem', marginTop: '2px' }}>
                    {log.actor.split(' ')[0]} · {log.section} · {log.timestamp.split(' ')[1]}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>

      </div>

      {/* Modal 1: New Project Creation Modal */}
      {showNewProjectModal && (
        <div className="fixed inset-0 flex items-center justify-center bg-black/40 backdrop-blur-xs z-50 p-4" onClick={() => setShowNewProjectModal(false)}>
          <div className="bg-white rounded-2xl border border-zinc-200 shadow-xl max-w-lg w-full max-h-[85vh] overflow-hidden flex flex-col" onClick={e => e.stopPropagation()}>
            <div className="px-6 py-4 border-b border-zinc-200 flex items-center justify-between bg-zinc-50/50">
              <h3 className="text-base font-bold text-zinc-900">Create New Project</h3>
              <button type="button" onClick={() => setShowNewProjectModal(false)} className="text-zinc-400 hover:text-zinc-700">
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleCreateProject} className="overflow-y-auto p-6 space-y-4 flex-1">
              <div>
                <label className="p-label text-xs font-semibold text-zinc-600">Project Title</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Abitibi Gold Horizon Survey"
                  value={newProjectData.title}
                  onChange={e => setNewProjectData({ ...newProjectData, title: e.target.value })}
                  className="p-input text-xs"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="p-label text-xs font-semibold text-zinc-600">Sector</label>
                  <select
                    value={newProjectData.sector}
                    onChange={e => setNewProjectData({ ...newProjectData, sector: e.target.value })}
                    className="p-select text-xs w-full"
                  >
                    <option value="mining">Mining &amp; Minerals</option>
                    <option value="defense">Defense &amp; Government</option>
                    <option value="env">Environmental</option>
                    <option value="collab">Collaboration</option>
                  </select>
                </div>

                <div>
                  <label className="p-label text-xs font-semibold text-zinc-600">Method</label>
                  <select
                    value={newProjectData.method}
                    onChange={e => setNewProjectData({ ...newProjectData, method: e.target.value })}
                    className="p-select text-xs w-full"
                  >
                    <option value="UAV Aeromagnetics">UAV Aeromagnetics</option>
                    <option value="LiDAR Analytics">LiDAR Analytics</option>
                    <option value="Radiometrics & Thermal">Radiometrics &amp; Thermal</option>
                    <option value="Research & Calibration">Research &amp; Calibration</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="p-label text-xs font-semibold text-zinc-600">Location</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Timmins, ON, Canada"
                  value={newProjectData.location}
                  onChange={e => setNewProjectData({ ...newProjectData, location: e.target.value })}
                  className="p-input text-xs"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="p-label text-xs font-semibold text-zinc-600">Budget Range</label>
                  <select
                    value={newProjectData.budget}
                    onChange={e => setNewProjectData({ ...newProjectData, budget: e.target.value })}
                    className="p-select text-xs w-full"
                  >
                    <option value="Under $25,000">Under $25,000</option>
                    <option value="$25,000 – $50,000">$25,000 – $50,000</option>
                    <option value="$50,000 – $100,000">$50,000 – $100,000</option>
                    <option value="$100,000+">$100,000+</option>
                  </select>
                </div>

                <div>
                  <label className="p-label text-xs font-semibold text-zinc-600">Timeline</label>
                  <select
                    value={newProjectData.timeline}
                    onChange={e => setNewProjectData({ ...newProjectData, timeline: e.target.value })}
                    className="p-select text-xs w-full"
                  >
                    <option value="1-3 Months">1-3 Months</option>
                    <option value="3-6 Months">3-6 Months</option>
                    <option value="6-12 Months">6-12 Months</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="p-label text-xs font-semibold text-zinc-600">Public Summary Description</label>
                <textarea
                  rows={2}
                  placeholder="Brief high-level scope visible to authorized viewers..."
                  value={newProjectData.public_summary}
                  onChange={e => setNewProjectData({ ...newProjectData, public_summary: e.target.value })}
                  className="p-textarea text-xs"
                />
              </div>

              <div className="pt-3 border-t border-zinc-200 flex justify-end gap-2">
                <button type="button" onClick={() => setShowNewProjectModal(false)} className="p-btn p-btn-secondary p-btn-sm text-xs">
                  Cancel
                </button>
                <button type="submit" className="p-btn p-btn-primary p-btn-sm text-xs">
                  Create Project
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal 2: Add to Map Dialog */}
      {showAddToMapModal && (
        <div className="fixed inset-0 flex items-center justify-center bg-black/40 backdrop-blur-xs z-50 p-4" onClick={() => setShowAddToMapModal(false)}>
          <div className="bg-white rounded-2xl border border-zinc-200 shadow-xl max-w-md w-full overflow-hidden flex flex-col" onClick={e => e.stopPropagation()}>
            <div className="px-6 py-4 border-b border-zinc-200 flex items-center justify-between bg-zinc-50/50">
              <h3 className="text-base font-bold text-zinc-900">Add Project to Map</h3>
              <button type="button" onClick={() => setShowAddToMapModal(false)} className="text-zinc-400 hover:text-zinc-700">
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleConfirmAddToMap} className="p-6 space-y-4">
              <p className="text-xs text-zinc-600">
                Select an operational survey to activate on the live technical flight operations map:
              </p>

              <div>
                <label className="p-label text-xs font-semibold text-zinc-600">Select Project</label>
                <select
                  value={selectedMapProjectId}
                  onChange={e => setSelectedMapProjectId(e.target.value)}
                  className="p-select text-xs w-full"
                >
                  {projects.map(p => (
                    <option key={p.id} value={p.id}>
                      {p.title} ({p.location}) {p.show_on_map ? '[Currently Pinned]' : '[Hidden]'}
                    </option>
                  ))}
                </select>
              </div>

              <div className="pt-3 border-t border-zinc-200 flex items-center justify-between">
                <button
                  type="button"
                  onClick={() => {
                    setShowAddToMapModal(false);
                    onSelectTab('map');
                  }}
                  className="text-xs text-blue-600 hover:underline font-medium"
                >
                  Open Map Editor →
                </button>

                <div className="flex gap-2">
                  <button type="button" onClick={() => setShowAddToMapModal(false)} className="p-btn p-btn-secondary p-btn-sm text-xs">
                    Cancel
                  </button>
                  <button type="submit" className="p-btn p-btn-primary p-btn-sm text-xs">
                    Toggle Pin on Map
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal 3: Upload Deliverable Modal */}
      {showUploadModal && (
        <div className="fixed inset-0 flex items-center justify-center bg-black/40 backdrop-blur-xs z-50 p-4" onClick={() => setShowUploadModal(false)}>
          <div className="bg-white rounded-2xl border border-zinc-200 shadow-xl max-w-md w-full overflow-hidden flex flex-col" onClick={e => e.stopPropagation()}>
            <div className="px-6 py-4 border-b border-zinc-200 flex items-center justify-between bg-zinc-50/50">
              <h3 className="text-base font-bold text-zinc-900">Upload Survey Deliverable</h3>
              <button type="button" onClick={() => setShowUploadModal(false)} className="text-zinc-400 hover:text-zinc-700">
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleUploadDeliverable} className="p-6 space-y-4">
              <div>
                <label className="p-label text-xs font-semibold text-zinc-600">Target Project</label>
                <select
                  value={uploadData.projectId}
                  onChange={e => setUploadData({ ...uploadData, projectId: e.target.value })}
                  className="p-select text-xs w-full"
                >
                  {projects.map(p => (
                    <option key={p.id} value={p.id}>
                      {p.title}
                    </option>
                  ))}
                </select>
              </div>

              {/* Hidden Native File Input */}
              <input
                ref={dashFileInputRef}
                type="file"
                className="hidden"
                style={{ display: 'none' }}
                accept=".grd,.dat,.kmz,.kml,.tif,.tiff,.pdf,.csv,.txt,text/plain"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) {
                    setSelectedDashFile(file);
                    const ext = file.name.split('.').pop()?.toUpperCase() || 'GRD';
                    const sizeMB = (file.size / (1024 * 1024)).toFixed(2);
                    setUploadData({
                      ...uploadData,
                      name: file.name,
                      format: ext,
                      size: `${sizeMB} MB`,
                    });
                  }
                }}
              />

              {/* Real File Dropzone */}
              <div
                onClick={() => dashFileInputRef.current?.click()}
                onDragOver={(e) => { e.preventDefault(); }}
                onDrop={(e) => {
                  e.preventDefault();
                  const file = e.dataTransfer?.files?.[0];
                  if (file) {
                    setSelectedDashFile(file);
                    const ext = file.name.split('.').pop()?.toUpperCase() || 'GRD';
                    const sizeMB = (file.size / (1024 * 1024)).toFixed(2);
                    setUploadData({
                      ...uploadData,
                      name: file.name,
                      format: ext,
                      size: `${sizeMB} MB`,
                    });
                  }
                }}
                className="border-2 border-dashed border-zinc-200 rounded-xl p-4 text-center cursor-pointer hover:border-zinc-400 hover:bg-zinc-50/50 transition-all"
                style={{
                  border: '1.5px dashed #CBD5E1',
                  borderRadius: '10px',
                  background: '#F8FAFC',
                  padding: '16px',
                  textAlign: 'center',
                  cursor: 'pointer',
                }}
              >
                <UploadCloud size={24} style={{ color: '#94A3B8', margin: '0 auto 6px' }} />
                {selectedDashFile || uploadData.name ? (
                  <div>
                    <p style={{ fontSize: '0.8rem', fontWeight: 600, color: '#18181B', margin: 0 }}>
                      Selected: <span style={{ color: '#2563EB' }}>{uploadData.name}</span>
                    </p>
                    <p style={{ fontSize: '0.7rem', color: '#64748B', margin: '2px 0 0' }}>
                      Size: {uploadData.size} &bull; Click to change file
                    </p>
                  </div>
                ) : (
                  <div>
                    <p style={{ fontSize: '0.8rem', fontWeight: 600, color: '#334155', margin: 0 }}>
                      Click to browse or drag and drop your deliverable
                    </p>
                    <p style={{ fontSize: '0.7rem', color: '#94A3B8', margin: '2px 0 0' }}>
                      Supports GRD, DAT, KMZ, TIFF, PDF, CSV, TXT (up to 500 MB)
                    </p>
                  </div>
                )}
              </div>

              <div>
                <label className="p-label text-xs font-semibold text-zinc-600">File Name</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Sudbury_TMI_Grid_v2.grd"
                  value={uploadData.name}
                  onChange={e => setUploadData({ ...uploadData, name: e.target.value })}
                  className="p-input text-xs"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="p-label text-xs font-semibold text-zinc-600">Category</label>
                  <select
                    value={uploadData.category}
                    onChange={e => {
                      const val = e.target.value;
                      const label = val === 'raw_data' ? 'Raw Survey Data' : val === 'reports' ? 'Reports & QA/QC' : 'Processed Grids & Magnetics';
                      setUploadData({ ...uploadData, category: val, categoryLabel: label });
                    }}
                    className="p-select text-xs w-full"
                  >
                    <option value="processed_grids">Processed Grids</option>
                    <option value="raw_data">Raw Survey Data</option>
                    <option value="reports">QA/QC Reports</option>
                  </select>
                </div>

                <div>
                  <label className="p-label text-xs font-semibold text-zinc-600">Format &amp; Size</label>
                  <input
                    type="text"
                    value={uploadData.size}
                    onChange={e => setUploadData({ ...uploadData, size: e.target.value })}
                    className="p-input text-xs"
                    placeholder="e.g. 34.2 MB"
                  />
                </div>
              </div>

              <div className="pt-3 border-t border-zinc-200 flex justify-end gap-2">
                <button type="button" onClick={() => setShowUploadModal(false)} className="p-btn p-btn-secondary p-btn-sm text-xs">
                  Cancel
                </button>
                <button type="submit" className="p-btn p-btn-primary p-btn-sm text-xs">
                  Upload Deliverable
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal 4: Log Internal Note Modal */}
      {showLogNoteModal && (
        <div className="fixed inset-0 flex items-center justify-center bg-black/40 backdrop-blur-xs z-50 p-4" onClick={() => setShowLogNoteModal(false)}>
          <div className="bg-white rounded-2xl border border-zinc-200 shadow-xl max-w-md w-full overflow-hidden flex flex-col" onClick={e => e.stopPropagation()}>
            <div className="px-6 py-4 border-b border-zinc-200 flex items-center justify-between bg-zinc-50/50">
              <h3 className="text-base font-bold text-zinc-900">Log Internal Note</h3>
              <button type="button" onClick={() => setShowLogNoteModal(false)} className="text-zinc-400 hover:text-zinc-700">
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleLogNote} className="p-6 space-y-4">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="p-label text-xs font-semibold text-zinc-600">Record Type</label>
                  <select
                    value={noteData.targetType}
                    onChange={e => {
                      const type = e.target.value;
                      const defaultId = type === 'inquiry' ? inquiries[0]?.id : projects[0]?.id;
                      setNoteData({ ...noteData, targetType: type, targetId: defaultId });
                    }}
                    className="p-select text-xs w-full"
                  >
                    <option value="inquiry">Client Inquiry</option>
                    <option value="project">Active Project</option>
                  </select>
                </div>

                <div>
                  <label className="p-label text-xs font-semibold text-zinc-600">Target Record</label>
                  <select
                    value={noteData.targetId}
                    onChange={e => setNoteData({ ...noteData, targetId: e.target.value })}
                    className="p-select text-xs w-full"
                  >
                    {noteData.targetType === 'inquiry' ? (
                      inquiries.map(i => (
                        <option key={i.id} value={i.id}>
                          {i.name} ({i.organization || 'Independent'})
                        </option>
                      ))
                    ) : (
                      projects.map(p => (
                        <option key={p.id} value={p.id}>
                          {p.title}
                        </option>
                      ))
                    )}
                  </select>
                </div>
              </div>

              <div>
                <label className="p-label text-xs font-semibold text-zinc-600">Internal Note Content</label>
                <textarea
                  rows={3}
                  required
                  placeholder="Record confidential conversation notes, sensor constraints, or flight logistics..."
                  value={noteData.text}
                  onChange={e => setNoteData({ ...noteData, text: e.target.value })}
                  className="p-textarea text-xs"
                />
              </div>

              <div className="pt-3 border-t border-zinc-200 flex justify-end gap-2">
                <button type="button" onClick={() => setShowLogNoteModal(false)} className="p-btn p-btn-secondary p-btn-sm text-xs">
                  Cancel
                </button>
                <button type="submit" className="p-btn p-btn-primary p-btn-sm text-xs flex items-center gap-1.5">
                  <Send size={12} /> Post Note
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

    </div>
  );
}
