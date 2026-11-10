import React, { useState } from 'react';
import { usePortalMockState } from '../../context/PortalMockStateContext';
import { 
  Search, 
  Briefcase, 
  X, 
  Send, 
  Lock,
  CheckCircle2,
  MapPin,
  Paperclip,
  Mail,
  Phone,
  Globe,
  ExternalLink,
  UserCheck,
  Download,
  Compass,
  User,
  Clock,
  FileText
} from 'lucide-react';
import { getPriorityScore } from '../../utils/prioritySort';
import '../portalStyles.css';

export default function InquiriesView({ 
  onConvertSuccess, 
  onNavigateToProject, 
  initialInquiryIdForNotes, 
  onClearInitialInquiry 
}) {
  const { 
    inquiries, 
    updateInquiryStatus, 
    updateInquiryAssignee, 
    addInquiryNote, 
    convertInquiryToProject 
  } = usePortalMockState();

  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [sortBy, setSortBy] = useState('priority'); // 'priority' | 'newest' | 'status'
  
  const [selectedInquiryId, setSelectedInquiryId] = useState(null);
  const [newNoteText, setNewNoteText] = useState('');
  const [convertingInquiry, setConvertingInquiry] = useState(null);
  const [convertTitle, setConvertTitle] = useState('');
  const [toastMessage, setToastMessage] = useState('');
  const [wonPromptInquiry, setWonPromptInquiry] = useState(null);

  // Automatically open modal if navigated from linked project
  React.useEffect(() => {
    if (initialInquiryIdForNotes && inquiries.length > 0) {
      const target = inquiries.find(i => i.id === initialInquiryIdForNotes);
      if (target) {
        setSelectedInquiryId(target.id);
      }
      if (onClearInitialInquiry) onClearInitialInquiry();
    }
  }, [initialInquiryIdForNotes, inquiries, onClearInitialInquiry]);

  // Lock body scroll when modal is open
  React.useEffect(() => {
    if (selectedInquiryId) {
      document.body.style.overflow = 'hidden';
    } else {
      document.body.style.overflow = 'unset';
    }
    return () => {
      document.body.style.overflow = 'unset';
    };
  }, [selectedInquiryId]);

  const showToast = (msg) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(''), 3500);
  };

  const selectedInquiry = inquiries.find(i => i.id === selectedInquiryId) || null;
  const selectedPriority = selectedInquiry ? getPriorityScore(selectedInquiry) : null;

  const processed = inquiries.map(inq => ({
    ...inq,
    priority: getPriorityScore(inq),
  }));

  const filtered = processed.filter(inq => {
    const term = searchTerm.toLowerCase();
    const matchesSearch = 
      inq.name.toLowerCase().includes(term) ||
      inq.organization.toLowerCase().includes(term) ||
      inq.location.toLowerCase().includes(term) ||
      inq.projectType.toLowerCase().includes(term);
    const matchesStatus = statusFilter === 'all' || inq.status.toLowerCase() === statusFilter.toLowerCase();
    return matchesSearch && matchesStatus;
  });

  filtered.sort((a, b) => {
    if (sortBy === 'priority') {
      return b.priority.score - a.priority.score;
    } else if (sortBy === 'newest') {
      return new Date(b.submissionDate) - new Date(a.submissionDate);
    } else if (sortBy === 'status') {
      return a.status.localeCompare(b.status);
    }
    return 0;
  });

  const handleAddNote = (e) => {
    e.preventDefault();
    if (!newNoteText.trim() || !selectedInquiry) return;
    addInquiryNote(selectedInquiry.id, newNoteText);
    setNewNoteText('');
    showToast('Internal note saved successfully');
  };

  const handleAssigneeChange = (inqId, newAssignee) => {
    if (updateInquiryAssignee) {
      updateInquiryAssignee(inqId, newAssignee);
    }
    showToast(`Assigned lead updated to ${newAssignee}`);
  };

  const handleStatusChange = (inqId, newStatus) => {
    updateInquiryStatus(inqId, newStatus);
    const targetInq = inquiries.find(i => i.id === inqId);
    if (newStatus === 'Won' && targetInq && !targetInq.projectId) {
      setWonPromptInquiry(targetInq);
    } else if (newStatus !== 'Won' && wonPromptInquiry?.id === inqId) {
      setWonPromptInquiry(null);
    }
    showToast(`Status updated to "${newStatus}"`);
  };

  const handleConfirmConvert = (e) => {
    e.preventDefault();
    if (!convertingInquiry) return;
    const newProj = convertInquiryToProject(convertingInquiry, { title: convertTitle });
    setConvertingInquiry(null);
    showToast(`Inquiry converted to project "${newProj.title}"`);
    if (onConvertSuccess) onConvertSuccess(newProj);
  };

  const handleDownloadFile = (fileName) => {
    showToast(`Downloading survey package: ${fileName}`);
  };

  const formatDate = (isoStr) => {
    if (!isoStr) return '';
    try {
      const d = new Date(isoStr);
      return d.toLocaleDateString('en-US', { 
        month: 'short', 
        day: 'numeric', 
        year: 'numeric', 
        hour: 'numeric', 
        minute: '2-digit' 
      });
    } catch {
      return isoStr;
    }
  };

  const getStatusBadge = (status) => {
    switch (status) {
      case 'Won': return 'p-badge-won';
      case 'Lost': return 'p-badge-lost';
      default: return 'p-badge-quoted';
    }
  };

  return (
    <div>
      {/* Page Header */}
      <div className="portal-page-header">
        <div>
          <h1>Inquiries &amp; Project Intake</h1>
          <p className="portal-page-subtitle">
            Manage incoming survey requests, sort by operational priority, review detailed specifications, log internal notes, and convert leads into active projects
          </p>
        </div>
      </div>

      {toastMessage && (
        <div style={{ background: '#ECFDF5', border: '1px solid #A7F3D0', color: '#047857', padding: '10px 16px', borderRadius: '8px', marginBottom: '16px', fontSize: '0.82rem', display: 'flex', alignItems: 'center', gap: '8px', boxShadow: '0 1px 2px rgba(0,0,0,0.03)' }}>
          <CheckCircle2 size={15} color="#059669" /> {toastMessage}
        </div>
      )}

      {/* Won Status Prompt Banner */}
      {wonPromptInquiry && (
        <div style={{ 
          background: '#ECFDF5', 
          border: '1px solid #6EE7B7', 
          borderRadius: '12px', 
          padding: '12px 18px', 
          marginBottom: '16px', 
          display: 'flex', 
          alignItems: 'center', 
          justifyContent: 'space-between', 
          gap: '14px', 
          boxShadow: '0 1px 3px rgba(0,0,0,0.03)' 
        }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <div style={{ width: '32px', height: '32px', borderRadius: '8px', background: '#D1FAE5', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#059669', flexShrink: 0 }}>
              <CheckCircle2 size={18} />
            </div>
            <div>
              <div style={{ fontWeight: 600, fontSize: '0.86rem', color: '#065F46' }}>
                Deal won for {wonPromptInquiry.organization || wonPromptInquiry.name}!
              </div>
              <div style={{ fontSize: '0.76rem', color: '#047857' }}>
                Would you like to create an active project now?
              </div>
            </div>
          </div>
          <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
            <button
              type="button"
              onClick={() => setWonPromptInquiry(null)}
              className="p-btn p-btn-secondary p-btn-sm"
              style={{ fontSize: '0.74rem' }}
            >
              Dismiss
            </button>
            <button
              type="button"
              onClick={() => {
                const inq = wonPromptInquiry;
                setWonPromptInquiry(null);
                setConvertingInquiry(inq);
                setConvertTitle(`${inq.organization || inq.name} Survey`);
              }}
              className="p-btn p-btn-primary p-btn-sm"
              style={{ fontSize: '0.74rem', background: '#059669', borderColor: '#059669', display: 'inline-flex', alignItems: 'center', gap: '5px' }}
            >
              <Briefcase size={12} /> Create Project
            </button>
          </div>
        </div>
      )}

      {/* Control & Filter Bar */}
      <div className="p-card" style={{ marginBottom: '14px', padding: '12px 14px' }}>
        <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between' }}>
          <div style={{ display: 'flex', gap: '8px', flex: 1, minWidth: '300px' }}>
            <div style={{ position: 'relative', flex: 1 }}>
              <Search size={14} style={{ position: 'absolute', left: '10px', top: '10px', color: '#71717A' }} />
              <input
                type="text"
                placeholder="Search by contact name, organization, location, or objective..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="p-input"
                style={{ paddingLeft: '32px' }}
              />
            </div>

            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="p-select"
              style={{ width: '140px' }}
            >
              <option value="all">All statuses</option>
              <option value="new">New</option>
              <option value="in review">In Review</option>
              <option value="quoted">Quoted</option>
              <option value="won">Won</option>
              <option value="lost">Lost</option>
            </select>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <span style={{ fontSize: '0.78rem', color: '#64748B', fontWeight: 500 }}>
              Sort by:
            </span>
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value)}
              className="p-select"
              style={{ width: '200px', fontWeight: 600 }}
            >
              <option value="priority">Priority (Timeline &amp; Budget)</option>
              <option value="newest">Newest Submissions</option>
              <option value="status">Status</option>
            </select>
          </div>
        </div>
      </div>

      {/* Inquiries Table */}
      <div className="p-table-wrap">
        <table className="p-table">
          <thead>
            <tr>
              <th>Contact &amp; Organization</th>
              <th>Project Objective &amp; Location</th>
              <th>Budget &amp; Timeline</th>
              <th>Priority</th>
              <th>Status</th>
              <th style={{ textAlign: 'right' }}>Actions</th>
            </tr>
          </thead>
          <tbody>
            {filtered.length === 0 ? (
              <tr>
                <td colSpan="6" style={{ textAlign: 'center', padding: '36px 16px', color: '#71717A' }}>
                  No inquiries found matching this search or status filter.
                </td>
              </tr>
            ) : (
              filtered.map((inq) => (
                <tr key={inq.id} className="portal-inquiry-row">
                  <td>
                    <div style={{ fontWeight: 600, color: '#18181B', fontSize: '0.86rem' }}>{inq.name}</div>
                    <div style={{ fontSize: '0.78rem', color: '#64748B' }}>{inq.organization || 'Independent'}</div>
                    <div style={{ fontSize: '0.74rem', color: '#94A3B8', marginTop: '1px' }}>{inq.email}</div>
                  </td>

                  <td style={{ maxWidth: '280px' }}>
                    <div style={{ fontWeight: 600, color: '#18181B', fontSize: '0.82rem' }}>{inq.projectType}</div>
                    <div style={{ fontSize: '0.74rem', color: '#64748B', marginTop: '2px', display: 'flex', alignItems: 'center', gap: '3px' }}>
                      <MapPin size={11} style={{ color: '#94A3B8' }} /> {inq.location}
                    </div>
                    {inq.file && (
                      <span style={{ background: '#F8FAFC', padding: '2px 8px', borderRadius: '6px', border: '1px solid #E2E8F0', color: '#475569', display: 'inline-flex', alignItems: 'center', gap: '4px', marginTop: '4px', fontSize: '0.72rem' }}>
                        <Paperclip size={11} style={{ color: '#94A3B8' }} /> {inq.file}
                      </span>
                    )}
                  </td>

                  <td>
                    <div style={{ fontWeight: 600, color: '#18181B', fontSize: '0.82rem' }}>
                      {inq.budget}
                    </div>
                    <div style={{ fontSize: '0.74rem', color: '#64748B', marginTop: '2px', display: 'flex', alignItems: 'center', gap: '4px' }}>
                      <Clock size={11} style={{ color: '#94A3B8' }} /> {inq.timeline}
                    </div>
                  </td>

                  <td>
                    <span className={`p-badge ${inq.priority.tierLabel === 'High Priority' ? 'p-badge-green' : 'p-badge-blue'}`}>
                      <span className="p-badge-dot" /> {inq.priority.tierLabel}
                    </span>
                    <div style={{ color: '#64748B', fontSize: '0.72rem', marginTop: '3px' }}>
                      {inq.priority.timelineMonths} mo · ${(inq.priority.budgetMax / 1000).toFixed(0)}k cap
                    </div>
                  </td>

                  <td>
                    <select
                      value={inq.status}
                      onChange={(e) => handleStatusChange(inq.id, e.target.value)}
                      className={`p-badge ${getStatusBadge(inq.status)}`}
                      style={{ cursor: 'pointer', outline: 'none', padding: '3px 6px', fontWeight: 600 }}
                    >
                      <option value="New">New</option>
                      <option value="In Review">In Review</option>
                      <option value="Quoted">Quoted</option>
                      <option value="Won">Won</option>
                      <option value="Lost">Lost</option>
                    </select>
                  </td>

                  <td style={{ textAlign: 'right' }}>
                    <div className="flex items-center gap-2 justify-end">
                      {/* View Button */}
                      <button
                        type="button"
                        onClick={() => setSelectedInquiryId(inq.id)}
                        className="px-3 py-1.5 text-xs font-medium text-zinc-700 bg-white border border-zinc-200 hover:bg-zinc-50 hover:border-zinc-300 rounded-lg shadow-xs transition-colors cursor-pointer"
                        title="View Full Inquiry Details"
                      >
                        View
                      </button>

                      {inq.projectId ? (
                        <button
                          type="button"
                          onClick={() => {
                            if (onNavigateToProject) onNavigateToProject(inq.projectId);
                          }}
                          className="px-3 py-1.5 text-xs font-medium text-emerald-800 bg-emerald-50 border border-emerald-300 hover:bg-emerald-100 rounded-lg shadow-xs transition-colors cursor-pointer inline-flex items-center gap-1"
                          title="View linked project in Projects Directory"
                        >
                          <span>View Project &rarr;</span>
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => {
                            setConvertingInquiry(inq);
                            setConvertTitle(`${inq.organization || inq.name} Survey`);
                          }}
                          className="px-3 py-1.5 text-xs font-medium text-white bg-zinc-900 hover:bg-zinc-800 rounded-lg shadow-xs transition-colors cursor-pointer"
                          title="Convert to Active Project"
                        >
                          Convert
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* Centered Modal: Inquiry Detail View */}
      {selectedInquiry && (
        <div 
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-xs p-4" 
          style={{ position: 'fixed', inset: 0, zIndex: 9999, display: 'flex', alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(0, 0, 0, 0.4)', backdropFilter: 'blur(4px)', padding: '1rem' }}
          onClick={() => setSelectedInquiryId(null)}
        >
          <div 
            className="bg-white rounded-2xl border border-zinc-200 shadow-2xl max-w-2xl w-full max-h-[88vh] flex flex-col overflow-hidden animate-in fade-in zoom-in-95 duration-150"
            style={{ backgroundColor: '#ffffff', borderRadius: '1rem', border: '1px solid #e4e4e7', boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.25)', maxWidth: '42rem', width: '100%', maxHeight: '88vh', display: 'flex', flexDirection: 'column', overflow: 'hidden' }}
            onClick={(e) => e.stopPropagation()}
          >
            {/* Modal Header */}
            <div className="px-6 py-4 border-b border-zinc-100 flex items-center justify-between">
              <div className="flex items-center gap-3">
                <h3 className="text-base font-semibold text-zinc-900">Inquiry Details</h3>
                <span className="text-xs font-mono text-zinc-400">#{selectedInquiry.id}</span>
                <span className={`p-badge ${getStatusBadge(selectedInquiry.status)}`} style={{ fontSize: '0.7rem', padding: '2px 7px' }}>
                  {selectedInquiry.status}
                </span>
              </div>
              <button 
                type="button" 
                onClick={() => setSelectedInquiryId(null)} 
                className="p-1.5 text-zinc-400 hover:text-zinc-700 rounded-lg hover:bg-zinc-100 transition-colors cursor-pointer text-xl leading-none bg-transparent border-none"
              >
                &times;
              </button>
            </div>

            {/* Modal Scrollable Body */}
            <div className="p-6 overflow-y-auto space-y-6" style={{ overflowY: 'auto', padding: '1.5rem', flex: 1 }}>
              
              {/* 1. Client & Contact Details */}
              <div className="space-y-3">
                <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-zinc-600 border-b border-zinc-100 pb-2">
                  <UserCheck size={14} className="text-blue-600" />
                  <span>Client &amp; Contact Details</span>
                </div>
                
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
                  <div>
                    <div className="text-xs font-semibold text-zinc-400 uppercase tracking-wider">Contact Name</div>
                    <div className="font-semibold text-zinc-900 mt-0.5">{selectedInquiry.name}</div>
                  </div>

                  <div>
                    <div className="text-xs font-semibold text-zinc-400 uppercase tracking-wider">Preferred Contact</div>
                    <div className="mt-0.5">
                      <span className="inline-flex items-center px-2 py-0.5 rounded text-xs font-medium bg-zinc-100 text-zinc-800">
                        {selectedInquiry.preferredContact || 'Email'}
                      </span>
                    </div>
                  </div>

                  <div>
                    <div className="text-xs font-semibold text-zinc-400 uppercase tracking-wider">Work Email</div>
                    <a 
                      href={`mailto:${selectedInquiry.email}?subject=3XMAG%20Survey%20Inquiry%20-%20${encodeURIComponent(selectedInquiry.id)}`}
                      className="text-blue-600 hover:underline flex items-center gap-1.5 mt-0.5"
                    >
                      <Mail size={13} /> {selectedInquiry.email}
                    </a>
                  </div>

                  <div>
                    <div className="text-xs font-semibold text-zinc-400 uppercase tracking-wider">Phone Number</div>
                    <a 
                      href={`tel:${selectedInquiry.phone?.replace(/[^0-9+]/g, '')}`}
                      className="text-zinc-800 hover:text-blue-600 flex items-center gap-1.5 mt-0.5"
                    >
                      <Phone size={13} className="text-zinc-400" /> {selectedInquiry.phone}
                    </a>
                  </div>

                  <div>
                    <div className="text-xs font-semibold text-zinc-400 uppercase tracking-wider">Organization / Company</div>
                    <div className="font-semibold text-zinc-900 mt-0.5">
                      {selectedInquiry.organization || 'Independent Operator'}
                    </div>
                  </div>

                  <div>
                    <div className="text-xs font-semibold text-zinc-400 uppercase tracking-wider">Industry Sector</div>
                    <div className="text-zinc-800 mt-0.5">{selectedInquiry.industry || 'Not specified'}</div>
                  </div>

                  <div className="sm:col-span-2">
                    <div className="text-xs font-semibold text-zinc-400 uppercase tracking-wider">Website URL</div>
                    {selectedInquiry.website ? (
                      <a 
                        href={selectedInquiry.website} 
                        target="_blank" 
                        rel="noopener noreferrer"
                        className="text-blue-600 hover:underline flex items-center gap-1.5 mt-0.5"
                      >
                        <ExternalLink size={13} /> {selectedInquiry.website}
                      </a>
                    ) : (
                      <div className="text-zinc-400 italic text-xs mt-0.5">None provided</div>
                    )}
                  </div>
                </div>
              </div>

              {/* 2. Survey Scope & Specifications */}
              <div className="space-y-3">
                <div className="flex items-center justify-between border-b border-zinc-100 pb-2">
                  <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-zinc-600">
                    <Compass size={14} className="text-amber-600" />
                    <span>Survey Scope &amp; Specifications</span>
                  </div>
                  {selectedPriority && (
                    <span className={`p-badge ${selectedPriority.badgeClass}`} style={{ fontSize: '0.68rem', padding: '2px 7px' }}>
                      <span className="p-badge-dot" /> {selectedPriority.tierLabel}
                    </span>
                  )}
                </div>

                <div className="space-y-3 text-sm">
                  <div>
                    <div className="text-xs font-semibold text-zinc-400 uppercase tracking-wider">Project Objective</div>
                    <div className="font-medium text-zinc-900 mt-0.5">{selectedInquiry.projectType}</div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <div className="text-xs font-semibold text-zinc-400 uppercase tracking-wider">Target Location</div>
                      <div className="text-zinc-800 flex items-center gap-1 mt-0.5">
                        <MapPin size={13} className="text-zinc-400" /> {selectedInquiry.location}
                      </div>
                      <div className="text-xs text-zinc-500 ml-4">
                        ({selectedInquiry.lat?.toFixed(4)}° N, {Math.abs(selectedInquiry.lng || 0).toFixed(4)}° W)
                      </div>
                    </div>

                    <div>
                      <div className="text-xs font-semibold text-zinc-400 uppercase tracking-wider">Survey Scope / Area Size</div>
                      <div className="text-zinc-800 mt-0.5">
                        {selectedInquiry.surveySize || '450 Line-km (approx. 22.5 km²)'}
                      </div>
                    </div>

                    <div>
                      <div className="text-xs font-semibold text-zinc-400 uppercase tracking-wider">Estimated Budget Range</div>
                      <div className="font-semibold text-zinc-900 mt-0.5">{selectedInquiry.budget}</div>
                    </div>

                    <div>
                      <div className="text-xs font-semibold text-zinc-400 uppercase tracking-wider">Requested Timeline</div>
                      <div className="text-zinc-800 mt-0.5 flex items-center gap-1">
                        <Clock size={12} className="text-zinc-400" /> {selectedInquiry.timeline}
                      </div>
                    </div>
                  </div>

                  {selectedInquiry.services && selectedInquiry.services.length > 0 && (
                    <div>
                      <div className="text-xs font-semibold text-zinc-400 uppercase tracking-wider mb-1.5">Requested Geophysical Method &amp; Sensors</div>
                      <div className="flex flex-wrap gap-1.5">
                        {selectedInquiry.services.map((srv, idx) => (
                          <span 
                            key={idx}
                            className="bg-zinc-100 border border-zinc-200 text-zinc-800 text-xs font-medium px-2.5 py-1 rounded-md"
                          >
                            {srv}
                          </span>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              </div>

              {/* 3. Submitted Attachments & Notes */}
              <div className="space-y-3">
                <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-zinc-600 border-b border-zinc-100 pb-2">
                  <Paperclip size={14} className="text-purple-600" />
                  <span>Submitted Attachments &amp; Notes</span>
                </div>

                <div className="space-y-3 text-sm">
                  <div>
                    <div className="text-xs font-semibold text-zinc-400 uppercase tracking-wider mb-1.5">Attached Boundary Files</div>
                    {selectedInquiry.file ? (
                      <div className="p-3 rounded-xl border border-zinc-200 bg-zinc-50 flex items-center justify-between gap-3">
                        <div className="flex items-center gap-2.5">
                          <div className="w-8 h-8 rounded-lg bg-purple-100 text-purple-700 flex items-center justify-center shrink-0">
                            <Paperclip size={15} />
                          </div>
                          <div>
                            <div className="text-xs font-semibold text-zinc-900">{selectedInquiry.file}</div>
                            <div className="text-xs text-zinc-500">{selectedInquiry.fileSize || '2.4 MB'} · Spatial Boundary Grid</div>
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => handleDownloadFile(selectedInquiry.file)}
                          className="px-3 py-1.5 text-xs font-medium rounded-lg border border-zinc-200 bg-white hover:bg-zinc-100 text-zinc-800 flex items-center gap-1.5 transition-colors shadow-xs"
                          title="Download client boundary package"
                        >
                          <Download size={13} /> Download
                        </button>
                      </div>
                    ) : (
                      <div className="text-xs text-zinc-400 italic">No boundary files attached with initial submission.</div>
                    )}
                  </div>

                  {selectedInquiry.existingDatasets && (
                    <div>
                      <div className="text-xs font-semibold text-zinc-400 uppercase tracking-wider mb-1">Existing Datasets / Reference Data</div>
                      <div className="text-xs text-zinc-700 bg-zinc-50 border border-zinc-200 rounded-lg p-2.5 leading-relaxed">
                        {selectedInquiry.existingDatasets}
                      </div>
                    </div>
                  )}

                  {selectedInquiry.comments && (
                    <div>
                      <div className="text-xs font-semibold text-zinc-400 uppercase tracking-wider mb-1">Client Comments &amp; Project Description</div>
                      <div className="text-xs text-zinc-700 bg-zinc-50 border border-zinc-200 rounded-lg p-3 leading-relaxed">
                        "{selectedInquiry.comments}"
                      </div>
                    </div>
                  )}
                </div>
              </div>

              {/* 4. Internal Operations & Notes (Team Only) */}
              <div className="space-y-3">
                <div className="flex items-center justify-between border-b border-zinc-100 pb-2">
                  <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-zinc-700">
                    <Lock size={14} className="text-zinc-800" />
                    <span>Internal Operations &amp; Notes (Team Only)</span>
                  </div>
                  <span className="text-xs text-zinc-500 font-medium">
                    {selectedInquiry.notes?.length || 0} internal note{selectedInquiry.notes?.length === 1 ? '' : 's'}
                  </span>
                </div>

                {/* Operations Control Bar (Status + Assignee + Convert Action) */}
                <div className="p-3.5 rounded-xl border border-zinc-200 bg-zinc-50 space-y-3">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="text-xs font-semibold text-zinc-500 block mb-1">Inquiry Status</label>
                      <select
                        value={selectedInquiry.status}
                        onChange={(e) => handleStatusChange(selectedInquiry.id, e.target.value)}
                        className="p-select w-full text-xs font-medium"
                      >
                        <option value="New">New</option>
                        <option value="In Review">In Review</option>
                        <option value="Quoted">Quoted</option>
                        <option value="Won">Won</option>
                        <option value="Lost">Lost</option>
                      </select>
                    </div>

                    <div>
                      <label className="text-xs font-semibold text-zinc-500 block mb-1">Assignee Lead</label>
                      <select
                        value={selectedInquiry.assignee || 'Unassigned'}
                        onChange={(e) => handleAssigneeChange(selectedInquiry.id, e.target.value)}
                        className="p-select w-full text-xs font-medium"
                      >
                        <option value="Pablo Arzate">Pablo Arzate (Project Lead)</option>
                        <option value="Elena Rostova">Elena Rostova (Geophysicist)</option>
                        <option value="Dr. Marcus Vance">Dr. Marcus Vance (Research)</option>
                        <option value="Claire Beauchamp">Claire Beauchamp (Operations)</option>
                        <option value="Unassigned">Unassigned</option>
                      </select>
                    </div>
                  </div>

                  <div className="pt-2 border-t border-zinc-200 flex items-center justify-between">
                    <span className="text-xs text-zinc-500">
                      {selectedInquiry.projectId ? 'Project initialized for this inquiry.' : 'Ready to create active scope?'}
                    </span>

                    {selectedInquiry.projectId ? (
                      <button
                        type="button"
                        onClick={() => {
                          const pId = selectedInquiry.projectId;
                          setSelectedInquiryId(null);
                          if (onNavigateToProject) onNavigateToProject(pId);
                        }}
                        className="px-3.5 py-1.5 text-xs font-semibold rounded-lg bg-emerald-50 text-emerald-800 border border-emerald-300 hover:bg-emerald-100 flex items-center gap-1.5 transition-colors"
                      >
                        <CheckCircle2 size={13} className="text-emerald-600" /> View Project →
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => {
                          setConvertingInquiry(selectedInquiry);
                          setConvertTitle(`${selectedInquiry.organization || selectedInquiry.name} Survey`);
                        }}
                        className="p-btn p-btn-primary p-btn-sm"
                        style={{ fontSize: '0.76rem', display: 'inline-flex', alignItems: 'center', gap: '4px' }}
                      >
                        <Briefcase size={13} /> Convert to Project
                      </button>
                    )}
                  </div>
                </div>

                {/* Internal Team Notes Thread */}
                <div className="space-y-2">
                  <div className="text-xs font-semibold text-zinc-500">Internal Team Notes</div>
                  <div className="space-y-2 max-h-48 overflow-y-auto">
                    {(!selectedInquiry.notes || selectedInquiry.notes.length === 0) ? (
                      <div className="text-center text-xs text-zinc-400 py-4 bg-zinc-50 rounded-lg border border-dashed border-zinc-200">
                        No internal notes recorded yet. Add the first note below.
                      </div>
                    ) : (
                      selectedInquiry.notes.map((n) => (
                        <div key={n.id} className="p-2.5 rounded-lg border border-zinc-200 bg-white text-xs">
                          <div className="flex justify-between items-center mb-1">
                            <span className="font-semibold text-zinc-900">
                              {n.author} <span className="font-normal text-zinc-500 text-[11px]">({n.role})</span>
                            </span>
                            <span className="text-[11px] text-zinc-400">{n.date}</span>
                          </div>
                          <div className="text-zinc-700 leading-relaxed">
                            {n.text}
                          </div>
                        </div>
                      ))
                    )}
                  </div>

                  {/* Add Note Input Form */}
                  <form onSubmit={handleAddNote} className="space-y-2 pt-1">
                    <textarea
                      rows={2}
                      value={newNoteText}
                      onChange={(e) => setNewNoteText(e.target.value)}
                      placeholder="Add an internal note or update for the team..."
                      className="p-textarea text-xs"
                      style={{ resize: 'vertical' }}
                    />
                    <div className="flex justify-end">
                      <button 
                        type="submit" 
                        disabled={!newNoteText.trim()}
                        className="p-btn p-btn-primary p-btn-sm text-xs flex items-center gap-1.5"
                      >
                        <Send size={12} /> Post Note
                      </button>
                    </div>
                  </form>
                </div>
              </div>

            </div>
          </div>
        </div>
      )}

      {/* Convert to Project Modal */}
      {convertingInquiry && (
        <div className="p-modal-backdrop" onClick={() => setConvertingInquiry(null)}>
          <div className="p-modal" style={{ maxWidth: '480px' }} onClick={(e) => e.stopPropagation()}>
            <div className="p-modal-header">
              <h3 style={{ fontSize: '1rem', fontWeight: 700 }}>Convert Inquiry to Active Project</h3>
              <button onClick={() => setConvertingInquiry(null)} className="p-btn p-btn-secondary p-btn-sm">
                <X size={14} />
              </button>
            </div>

            <form onSubmit={handleConfirmConvert}>
              <div className="p-modal-body" style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                <p style={{ fontSize: '0.82rem', color: '#52525B', margin: 0 }}>
                  This will create an active operational project scope pre-populated with lead coordinates, client organization details, and service payload.
                </p>

                <div>
                  <label className="p-label">Project Title</label>
                  <input
                    type="text"
                    required
                    value={convertTitle}
                    onChange={(e) => setConvertTitle(e.target.value)}
                    className="p-input"
                  />
                </div>

                <div style={{ padding: '12px 14px', borderRadius: '8px', background: '#F8FAFC', border: '1px solid rgba(226, 232, 240, 0.85)', fontSize: '0.8rem', color: '#475569' }}>
                  <div><strong style={{ color: '#18181B' }}>Lead Client:</strong> {convertingInquiry.name} ({convertingInquiry.organization})</div>
                  <div style={{ marginTop: '3px' }}><strong style={{ color: '#18181B' }}>Location:</strong> {convertingInquiry.location}</div>
                  <div style={{ marginTop: '3px' }}><strong style={{ color: '#18181B' }}>Budget:</strong> {convertingInquiry.budget}</div>
                </div>
              </div>

              <div className="p-modal-footer">
                <button type="button" onClick={() => setConvertingInquiry(null)} className="p-btn p-btn-secondary">
                  Cancel
                </button>
                <button type="submit" className="p-btn p-btn-primary">
                  Confirm Project Setup
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
