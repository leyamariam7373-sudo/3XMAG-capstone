import React, { useState, useEffect, useRef } from 'react';
import FilePreviewModal from '../FilePreviewModal';
import { 
  X, 
  User, 
  Building, 
  Mail, 
  Phone, 
  Briefcase, 
  MapPin, 
  Layers, 
  UploadCloud, 
  FileText, 
  Download, 
  Trash2, 
  Eye, 
  CheckCircle2, 
  AlertCircle, 
  AlertTriangle,
  Key,
  Copy,
  Check,
  ShieldCheck,
  FolderKanban,
  Tag
} from 'lucide-react';

const FILE_CATEGORIES = [
  { id: 'raw_data', label: 'Raw Survey Data' },
  { id: 'processed_grids', label: 'Processed Grids & Magnetics' },
  { id: 'kmz_kml', label: 'KMZ / Flight Lines' },
  { id: 'reports', label: 'Survey Reports' },
  { id: 'imagery', label: 'Imagery' },
  { id: 'client_inputs', label: 'Client Uploads & Permits' },
];

export default function ClientManagementDrawer({
  isOpen,
  onClose,
  client,
  projects = [],
  clientFiles = [],
  onUpdateClient,
  onRemoveClient,
  onAddClientFile,
  onUpdateClientFile,
  onDeleteClientFile,
  onShowToast
}) {
  const [activeTab, setActiveTab] = useState('profile'); // 'profile' | 'files'

  // Editable Profile Form State
  const [profileForm, setProfileForm] = useState({
    name: '',
    email: '',
    phone: '',
    jobTitle: '',
    organization: '',
    sector: '',
    address: '',
    status: 'active',
    assignedProjectIds: []
  });

  // Upload Deliverable State
  const fileInputRef = useRef(null);
  const [selectedFile, setSelectedFile] = useState(null);
  const [uploadProjectId, setUploadProjectId] = useState('');
  const [uploadCategory, setUploadCategory] = useState('processed_grids');
  const [uploadVersion, setUploadVersion] = useState('v1.0');
  const [uploadIsReady, setUploadIsReady] = useState(true);
  const [uploadFileName, setUploadFileName] = useState('');
  const [uploadFileSize, setUploadFileSize] = useState('24.5 MB');
  const [uploadFormat, setUploadFormat] = useState('GRD');
  const [isDragging, setIsDragging] = useState(false);

  // File Deletion Confirm State
  const [fileToDelete, setFileToDelete] = useState(null);
  const [previewFile, setPreviewFile] = useState(null);

  // Permanent Delete Client Account State & Link Copy State
  const [confirmDeleteAccountModal, setConfirmDeleteAccountModal] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);

  const handleCopyInviteLink = async () => {
    const magicLink = `${window.location.origin}/portal?email=${encodeURIComponent(client?.email || profileForm.email || '')}`;
    try {
      if (navigator?.clipboard?.writeText) {
        await navigator.clipboard.writeText(magicLink);
      }
      setCopiedLink(true);
      if (onShowToast) onShowToast(`Invite / login link copied for ${client?.name || profileForm.name}`);
      setTimeout(() => setCopiedLink(false), 3000);
    } catch (err) {
      if (onShowToast) onShowToast(`Login link: ${magicLink}`);
    }
  };

  // Initialize form when client prop changes
  useEffect(() => {
    if (client) {
      setProfileForm({
        name: client.name || '',
        email: client.email || '',
        phone: client.phone || '+1 (705) 555-0144',
        jobTitle: client.jobTitle || 'Project Lead',
        organization: client.organization || '',
        sector: client.sector || 'Mining & Minerals',
        address: client.address || 'Ontario, Canada',
        status: client.status || 'active',
        assignedProjectIds: client.assignedProjectIds || []
      });

      const firstProjId = client.assignedProjectIds?.[0] || projects[0]?.id || 'p1';
      setUploadProjectId(firstProjId);
    }
  }, [client, projects]);

  if (!isOpen || !client) return null;

  // Filter files that belong to this client's assigned projects
  const clientProjectIds = profileForm.assignedProjectIds;
  const filteredClientFiles = clientFiles.filter(f => clientProjectIds.includes(f.projectId));

  // Toggle Project Link/Unlink
  const toggleProjectLink = (projectId) => {
    setProfileForm(prev => {
      const exists = prev.assignedProjectIds.includes(projectId);
      const updated = exists 
        ? prev.assignedProjectIds.filter(id => id !== projectId)
        : [...prev.assignedProjectIds, projectId];
      return { ...prev, assignedProjectIds: updated };
    });
  };

  const handleSaveProfile = (e) => {
    e.preventDefault();
    onUpdateClient(client.id, profileForm);
    if (onShowToast) onShowToast(`Profile updated for ${profileForm.name}`);
  };

  const handleFileSelect = (file) => {
    if (!file) return;
    setSelectedFile(file);
    setUploadFileName(file.name);
    const ext = file.name.split('.').pop()?.toUpperCase() || 'DAT';
    setUploadFormat(ext);
    const sizeMB = (file.size / (1024 * 1024)).toFixed(2);
    setUploadFileSize(`${sizeMB} MB`);
  };

  const handleUploadSubmit = (e) => {
    e.preventDefault();
    if (!uploadFileName.trim()) {
      alert('Please select or drop a file to upload.');
      return;
    }

    const catObj = FILE_CATEGORIES.find(c => c.id === uploadCategory) || FILE_CATEGORIES[0];
    const newFile = {
      projectId: uploadProjectId || projects[0]?.id || 'p1',
      name: uploadFileName.trim(),
      category: uploadCategory,
      categoryLabel: catObj.label,
      version: uploadVersion.trim() || 'v1.0',
      format: uploadFormat.toUpperCase(),
      size: uploadFileSize || '12.4 MB',
      isReady: uploadIsReady,
      fileObject: selectedFile,
    };

    onAddClientFile(newFile);
    setUploadFileName('');
    setSelectedFile(null);
    if (fileInputRef.current) fileInputRef.current.value = '';
    if (onShowToast) {
      onShowToast(`Uploaded "${newFile.name}" (${uploadIsReady ? 'Ready for Client' : 'Draft / Processing'})`);
    }
  };

  const handleSimulatedDrop = (e) => {
    e.preventDefault();
    setIsDragging(false);
    const files = e.dataTransfer?.files;
    if (files && files[0]) {
      handleFileSelect(files[0]);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-xs p-4"
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 9999,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: 'rgba(0, 0, 0, 0.45)',
        backdropFilter: 'blur(4px)',
        padding: '1rem',
      }}
      onClick={onClose}
    >
      <div
        className="bg-white rounded-2xl border border-zinc-200 shadow-2xl max-w-3xl w-full max-h-[90vh] flex flex-col overflow-hidden animate-in fade-in zoom-in-95 duration-150"
        style={{
          backgroundColor: '#FFFFFF',
          borderRadius: '16px',
          border: '1px solid #E4E4E7',
          maxWidth: '780px',
          width: '100%',
          maxHeight: '90vh',
          display: 'flex',
          flexDirection: 'column',
          overflow: 'hidden',
          boxShadow: '0 20px 25px -5px rgba(0, 0, 0, 0.15), 0 8px 10px -6px rgba(0, 0, 0, 0.1)',
        }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Drawer Header */}
        <div style={{ padding: '16px 22px', borderBottom: '1px solid #F1F5F9', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <div style={{ width: '36px', height: '36px', borderRadius: '10px', background: '#F4F4F5', border: '1px solid #E4E4E7', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 700, color: '#18181B' }}>
              {client.name?.charAt(0) || 'C'}
            </div>
            <div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <h3 style={{ fontSize: '1rem', fontWeight: 600, color: '#18181B', margin: 0 }}>
                  {profileForm.name || client.name}
                </h3>
                <span className={`p-badge ${profileForm.status === 'active' ? 'p-badge-green' : 'p-badge-gray'}`} style={{ fontSize: '0.64rem' }}>
                  {profileForm.status === 'active' ? 'ACTIVE' : 'DISABLED'}
                </span>
              </div>
              <p style={{ fontSize: '0.72rem', color: '#71717A', margin: '2px 0 0', display: 'flex', alignItems: 'center', gap: '4px' }}>
                <Building size={11} /> {profileForm.organization || client.organization} · Ref #{client.id.toUpperCase()}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="p-1.5 text-zinc-400 hover:text-zinc-700 rounded-lg hover:bg-zinc-100 transition-colors bg-transparent border-none cursor-pointer"
          >
            <X size={16} />
          </button>
        </div>

        {/* Tab Navigation */}
        <div style={{ display: 'flex', borderBottom: '1px solid #F1F5F9', padding: '0 22px', background: '#FAFAFA' }}>
          <button
            type="button"
            onClick={() => setActiveTab('profile')}
            style={{
              padding: '11px 16px',
              fontSize: '0.8rem',
              fontWeight: activeTab === 'profile' ? 600 : 500,
              color: activeTab === 'profile' ? '#18181B' : '#71717A',
              borderBottom: activeTab === 'profile' ? '2px solid #18181B' : '2px solid transparent',
              background: 'transparent',
              borderTop: 'none',
              borderLeft: 'none',
              borderRight: 'none',
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              gap: '6px'
            }}
          >
            <User size={14} /> Profile &amp; Access Controls
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('files')}
            style={{
              padding: '11px 16px',
              fontSize: '0.8rem',
              fontWeight: activeTab === 'files' ? 600 : 500,
              color: activeTab === 'files' ? '#18181B' : '#71717A',
              borderBottom: activeTab === 'files' ? '2px solid #18181B' : '2px solid transparent',
              background: 'transparent',
              borderTop: 'none',
              borderLeft: 'none',
              borderRight: 'none',
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              gap: '6px'
            }}
          >
            <Layers size={14} /> Files &amp; Deliverables ({filteredClientFiles.length})
          </button>
        </div>

        {/* Modal Scrollable Body */}
        <div style={{ padding: '20px 22px', overflowY: 'auto', flex: 1 }}>
          {/* TAB 1: CLIENT PROFILE & ACCOUNT CONTROLS */}
          {activeTab === 'profile' && (
            <form onSubmit={handleSaveProfile} style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
              
              {/* Contact Details */}
              <div style={{ background: '#F8FAFC', border: '1px solid #E2E8F0', borderRadius: '12px', padding: '14px 16px' }}>
                <span style={{ fontSize: '0.74rem', fontWeight: 600, color: '#334155', textTransform: 'uppercase', letterSpacing: '0.04em', display: 'block', marginBottom: '10px' }}>
                  Contact Information
                </span>

                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
                  <div>
                    <label className="p-label" style={{ fontSize: '0.72rem' }}>Full Name</label>
                    <input
                      type="text"
                      required
                      value={profileForm.name}
                      onChange={(e) => setProfileForm({ ...profileForm, name: e.target.value })}
                      className="p-input text-xs"
                    />
                  </div>

                  <div>
                    <label className="p-label" style={{ fontSize: '0.72rem' }}>Work Email</label>
                    <input
                      type="email"
                      required
                      value={profileForm.email}
                      onChange={(e) => setProfileForm({ ...profileForm, email: e.target.value })}
                      className="p-input text-xs"
                    />
                  </div>

                  <div>
                    <label className="p-label" style={{ fontSize: '0.72rem' }}>Phone Number</label>
                    <input
                      type="text"
                      value={profileForm.phone}
                      onChange={(e) => setProfileForm({ ...profileForm, phone: e.target.value })}
                      className="p-input text-xs"
                      placeholder="+1 (613) 555-0100"
                    />
                  </div>

                  <div>
                    <label className="p-label" style={{ fontSize: '0.72rem' }}>Job Title</label>
                    <input
                      type="text"
                      value={profileForm.jobTitle}
                      onChange={(e) => setProfileForm({ ...profileForm, jobTitle: e.target.value })}
                      className="p-input text-xs"
                      placeholder="e.g. Director of Exploration"
                    />
                  </div>
                </div>
              </div>

              {/* Organization & Billing */}
              <div style={{ background: '#F8FAFC', border: '1px solid #E2E8F0', borderRadius: '12px', padding: '14px 16px' }}>
                <span style={{ fontSize: '0.74rem', fontWeight: 600, color: '#334155', textTransform: 'uppercase', letterSpacing: '0.04em', display: 'block', marginBottom: '10px' }}>
                  Organization &amp; Address
                </span>

                <div style={{ display: 'grid', gridTemplateColumns: '1.2fr 1fr', gap: '10px', marginBottom: '10px' }}>
                  <div>
                    <label className="p-label" style={{ fontSize: '0.72rem' }}>Company / Firm Name</label>
                    <input
                      type="text"
                      required
                      value={profileForm.organization}
                      onChange={(e) => setProfileForm({ ...profileForm, organization: e.target.value })}
                      className="p-input text-xs"
                    />
                  </div>

                  <div>
                    <label className="p-label" style={{ fontSize: '0.72rem' }}>Industry / Sector</label>
                    <input
                      type="text"
                      value={profileForm.sector}
                      onChange={(e) => setProfileForm({ ...profileForm, sector: e.target.value })}
                      className="p-input text-xs"
                      placeholder="Mining & Critical Minerals"
                    />
                  </div>
                </div>

                <div>
                  <label className="p-label" style={{ fontSize: '0.72rem' }}>Billing / Mailing Address</label>
                  <input
                    type="text"
                    value={profileForm.address}
                    onChange={(e) => setProfileForm({ ...profileForm, address: e.target.value })}
                    className="p-input text-xs"
                    placeholder="Suite, Street, City, Province, Postal Code"
                  />
                </div>
              </div>

              {/* Account Controls & Linked Projects */}
              <div style={{ background: '#F8FAFC', border: '1px solid #E2E8F0', borderRadius: '12px', padding: '14px 16px' }}>
                <span style={{ fontSize: '0.74rem', fontWeight: 600, color: '#334155', textTransform: 'uppercase', letterSpacing: '0.04em', display: 'block', marginBottom: '10px' }}>
                  Account Status &amp; Linked Project Scopes
                </span>

                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '10px 14px', background: '#FFFFFF', borderRadius: '8px', border: '1px solid #E2E8F0', marginBottom: '12px' }}>
                  <div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                      <span style={{ fontSize: '0.82rem', fontWeight: 600, color: '#18181B' }}>Account Status</span>
                      <span className={`p-badge ${(profileForm.status === 'active') ? 'p-badge-green' : 'p-badge-gray'}`} style={{ fontSize: '0.68rem' }}>
                        {(profileForm.status === 'active') ? 'ACTIVE' : 'DEACTIVATED'}
                      </span>
                    </div>
                    <div style={{ fontSize: '0.72rem', color: '#71717A', marginTop: '2px' }}>
                      {profileForm.status === 'active'
                        ? 'Client can access the deliverables portal with verified login credentials'
                        : 'Access is suspended. Client cannot log into the deliverables portal'}
                    </div>
                  </div>

                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <button
                      type="button"
                      onClick={() => {
                        const nextStatus = profileForm.status === 'active' ? 'deactivated' : 'active';
                        setProfileForm({ ...profileForm, status: nextStatus });
                        onUpdateClient(client.id, { status: nextStatus });
                        if (onShowToast) {
                          onShowToast(nextStatus === 'deactivated' ? `Deactivated access for ${client.name}` : `Reactivated access for ${client.name}`);
                        }
                      }}
                      className="p-btn p-btn-secondary p-btn-sm"
                      style={{ 
                        fontSize: '0.72rem', 
                        padding: '4px 10px',
                        color: profileForm.status === 'active' ? '#B91C1C' : '#047857',
                        borderColor: profileForm.status === 'active' ? '#FECACA' : '#A7F3D0',
                        backgroundColor: profileForm.status === 'active' ? '#FEF2F2' : '#ECFDF5'
                      }}
                    >
                      {profileForm.status === 'active' ? 'Deactivate Access' : 'Reactivate Access'}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        if (onShowToast) onShowToast(`Password reset link sent to ${profileForm.email}`);
                      }}
                      className="p-btn p-btn-secondary p-btn-sm"
                      style={{ fontSize: '0.72rem', padding: '4px 10px' }}
                    >
                      <Key size={12} /> Resend Invite
                    </button>
                  </div>
                </div>

                <div>
                  <label className="p-label" style={{ fontSize: '0.72rem', marginBottom: '6px' }}>
                    Authorized Linked Projects (Check all this client may access):
                  </label>
                  
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '6px', maxHeight: '160px', overflowY: 'auto', background: '#FFFFFF', border: '1px solid #E2E8F0', borderRadius: '8px', padding: '8px 10px' }}>
                    {projects.map((p) => {
                      const isLinked = profileForm.assignedProjectIds.includes(p.id);
                      return (
                        <label
                          key={p.id}
                          style={{
                            display: 'flex',
                            alignItems: 'center',
                            gap: '8px',
                            padding: '4px 6px',
                            borderRadius: '6px',
                            cursor: 'pointer',
                            fontSize: '0.78rem',
                            color: isLinked ? '#18181B' : '#64748B',
                            fontWeight: isLinked ? 600 : 400,
                            background: isLinked ? '#F4F4F5' : 'transparent',
                          }}
                        >
                          <input
                            type="checkbox"
                            checked={isLinked}
                            onChange={() => toggleProjectLink(p.id)}
                            style={{ cursor: 'pointer' }}
                          />
                          <span style={{ flex: 1 }}>{p.title}</span>
                          <span style={{ fontSize: '0.68rem', color: '#94A3B8' }}>{p.location}</span>
                        </label>
                      );
                    })}
                  </div>
                </div>
              </div>

              {/* Form Action Buttons */}
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'flex-end', paddingTop: '10px', borderTop: '1px solid #E2E8F0', marginTop: '10px' }}>
                <button type="submit" className="p-btn p-btn-primary" style={{ padding: '7px 18px', fontSize: '0.78rem' }}>
                  Save Profile Changes
                </button>
              </div>
            </form>
          )}

          {/* TAB 2: CLIENT FILES & DELIVERABLES MANAGER */}
          {activeTab === 'files' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '18px' }}>
              
              {/* 1. Upload Deliverable Area */}
              <form
                onSubmit={handleUploadSubmit}
                style={{
                  background: '#F8FAFC',
                  border: '1px solid #E2E8F0',
                  borderRadius: '12px',
                  padding: '14px 16px',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '12px',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                  <span style={{ fontSize: '0.74rem', fontWeight: 600, color: '#334155', textTransform: 'uppercase', letterSpacing: '0.04em' }}>
                    Upload New Deliverable File
                  </span>
                  <span style={{ fontSize: '0.7rem', color: '#64748B' }}>
                    Files will be available in the client's deliverables portal
                  </span>
                </div>

                {/* Hidden Native File Input */}
                <input
                  ref={fileInputRef}
                  type="file"
                  className="hidden"
                  style={{ display: 'none' }}
                  accept=".grd,.dat,.kmz,.kml,.tif,.tiff,.pdf,.csv,.txt,text/plain"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (file) {
                      handleFileSelect(file);
                    }
                  }}
                />

                {/* Dropzone Area Connected to Native File Explorer */}
                <div
                  onClick={() => fileInputRef.current?.click()}
                  onDragOver={(e) => { e.preventDefault(); setIsDragging(true); }}
                  onDragLeave={() => setIsDragging(false)}
                  onDrop={handleSimulatedDrop}
                  className="border-2 border-dashed border-zinc-200 rounded-xl p-8 text-center cursor-pointer hover:border-zinc-400 hover:bg-zinc-50/50 transition-all"
                  style={{
                    border: isDragging ? '2px dashed #2563EB' : '2px dashed #CBD5E1',
                    borderRadius: '12px',
                    background: isDragging ? '#EFF6FF' : '#FAFAFA',
                    padding: '24px 16px',
                    textAlign: 'center',
                    cursor: 'pointer',
                    transition: 'all 0.15s ease',
                  }}
                >
                  <div className="flex flex-col items-center justify-center" style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center' }}>
                    <UploadCloud className="w-8 h-8 text-zinc-400 mb-2" size={32} style={{ color: '#94A3B8', marginBottom: '8px' }} />

                    {selectedFile ? (
                      <div className="space-y-1" style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                        <p className="text-sm font-medium text-zinc-900" style={{ fontSize: '0.88rem', fontWeight: 600, color: '#18181B', margin: 0 }}>
                          Selected: <span className="text-blue-600 font-semibold" style={{ color: '#2563EB' }}>{selectedFile.name}</span>
                        </p>
                        <p className="text-xs text-zinc-500" style={{ fontSize: '0.74rem', color: '#64748B', margin: 0 }}>
                          Size: {(selectedFile.size / (1024 * 1024)).toFixed(2)} MB &bull; Click to change file
                        </p>
                      </div>
                    ) : uploadFileName ? (
                      <div className="space-y-1" style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                        <p className="text-sm font-medium text-zinc-900" style={{ fontSize: '0.88rem', fontWeight: 600, color: '#18181B', margin: 0 }}>
                          Selected: <span className="text-blue-600 font-semibold" style={{ color: '#2563EB' }}>{uploadFileName}</span>
                        </p>
                        <p className="text-xs text-zinc-500" style={{ fontSize: '0.74rem', color: '#64748B', margin: 0 }}>
                          Size: {uploadFileSize} &bull; Click to change file
                        </p>
                      </div>
                    ) : (
                      <div className="space-y-1" style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                        <p className="text-sm font-medium text-zinc-700" style={{ fontSize: '0.88rem', fontWeight: 600, color: '#334155', margin: 0 }}>
                          Click to browse or drag and drop your deliverable
                        </p>
                        <p className="text-xs text-zinc-400" style={{ fontSize: '0.74rem', color: '#94A3B8', margin: 0 }}>
                          Supports GRD, DAT, KMZ, TIFF, PDF, CSV, TXT (up to 500 MB)
                        </p>
                      </div>
                    )}
                  </div>
                </div>

                {/* Metadata Inputs Grid */}
                <div style={{ display: 'grid', gridTemplateColumns: '1.2fr 1fr 80px', gap: '10px' }}>
                  <div>
                    <label className="p-label" style={{ fontSize: '0.7rem' }}>Project Scope</label>
                    <select
                      value={uploadProjectId}
                      onChange={(e) => setUploadProjectId(e.target.value)}
                      className="p-select text-xs w-full"
                    >
                      {projects
                        .filter(p => profileForm.assignedProjectIds.includes(p.id))
                        .map((p) => (
                          <option key={p.id} value={p.id}>
                            {p.title}
                          </option>
                        ))}
                    </select>
                  </div>

                  <div>
                    <label className="p-label" style={{ fontSize: '0.7rem' }}>Category</label>
                    <select
                      value={uploadCategory}
                      onChange={(e) => setUploadCategory(e.target.value)}
                      className="p-select text-xs w-full"
                    >
                      {FILE_CATEGORIES.map((cat) => (
                        <option key={cat.id} value={cat.id}>
                          {cat.label}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="p-label" style={{ fontSize: '0.7rem' }}>Version</label>
                    <input
                      type="text"
                      value={uploadVersion}
                      onChange={(e) => setUploadVersion(e.target.value)}
                      className="p-input text-xs"
                      placeholder="v1.0"
                    />
                  </div>
                </div>

                {/* Visibility Status Toggle & Upload Button */}
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', paddingTop: '4px' }}>
                  <label style={{ display: 'flex', alignItems: 'center', gap: '8px', cursor: 'pointer', fontSize: '0.76rem', color: '#334155' }}>
                    <input
                      type="checkbox"
                      checked={uploadIsReady}
                      onChange={(e) => setUploadIsReady(e.target.checked)}
                      style={{ cursor: 'pointer' }}
                    />
                    <span>
                      <strong>Ready for Client</strong> (Uncheck to keep as internal draft / QC pending)
                    </span>
                  </label>

                  <button
                    type="submit"
                    className="p-btn p-btn-primary"
                    style={{ fontSize: '0.76rem', padding: '6px 14px', display: 'flex', alignItems: 'center', gap: '6px' }}
                  >
                    <UploadCloud size={13} /> Upload Deliverable
                  </button>
                </div>
              </form>

              {/* 2. Existing Files Table */}
              <div>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '8px' }}>
                  <span style={{ fontSize: '0.76rem', fontWeight: 600, color: '#18181B' }}>
                    Authorized Deliverables for this Client ({filteredClientFiles.length})
                  </span>
                  <span style={{ fontSize: '0.7rem', color: '#64748B' }}>
                    {filteredClientFiles.filter(f => f.isReady).length} Ready · {filteredClientFiles.filter(f => !f.isReady).length} Draft
                  </span>
                </div>

                <div className="p-table-wrap" style={{ border: '1px solid #E2E8F0', borderRadius: '10px' }}>
                  <table className="p-table" style={{ fontSize: '0.75rem' }}>
                    <thead>
                      <tr>
                        <th>File Name &amp; Version</th>
                        <th>Project</th>
                        <th>Category</th>
                        <th>Size</th>
                        <th>Status</th>
                        <th style={{ textAlign: 'right' }}>Actions</th>
                      </tr>
                    </thead>
                    <tbody>
                      {filteredClientFiles.length === 0 ? (
                        <tr>
                          <td colSpan="6" style={{ textAlign: 'center', padding: '24px 16px', color: '#71717A' }}>
                            No files associated with this client's assigned projects yet.
                          </td>
                        </tr>
                      ) : (
                        filteredClientFiles.map((file) => {
                          const project = projects.find(p => p.id === file.projectId);
                          return (
                            <tr key={file.id}>
                              <td>
                                <div style={{ fontWeight: 600, color: '#18181B', display: 'flex', alignItems: 'center', gap: '6px' }}>
                                  <FileText size={13} className="text-zinc-500" />
                                  <span>{file.name}</span>
                                </div>
                                <div style={{ fontSize: '0.68rem', color: '#71717A', fontFamily: 'monospace', marginTop: '1px' }}>
                                  {file.version || 'v1.0'} · Uploaded {file.date}
                                </div>
                              </td>

                              <td style={{ color: '#475569' }}>
                                {project?.title || file.projectId}
                              </td>

                              <td>
                                <span className="p-badge p-badge-gray" style={{ fontSize: '0.65rem' }}>
                                  {file.categoryLabel || file.category}
                                </span>
                              </td>

                              <td style={{ fontFamily: 'monospace', color: '#64748B' }}>
                                {file.size || 'N/A'}
                              </td>

                              <td>
                                <button
                                  type="button"
                                  onClick={() => {
                                    onUpdateClientFile(file.id, { isReady: !file.isReady });
                                    if (onShowToast) {
                                      onShowToast(`File status toggled: ${!file.isReady ? 'Ready for Client' : 'Draft'}`);
                                    }
                                  }}
                                  className={`p-badge ${file.isReady ? 'p-badge-green' : 'p-badge-amber'}`}
                                  style={{ cursor: 'pointer', border: 'none', fontSize: '0.66rem' }}
                                  title="Click to toggle Ready vs. Draft"
                                >
                                  {file.isReady ? 'READY' : 'DRAFT (QC)'}
                                </button>
                              </td>

                              <td style={{ textAlign: 'right' }}>
                                <div style={{ display: 'inline-flex', gap: '4px' }}>
                                  <button
                                    type="button"
                                    onClick={() => setPreviewFile(file)}
                                    className="p-btn p-btn-secondary p-btn-sm"
                                    style={{ padding: '2px 6px', fontSize: '0.68rem' }}
                                    title="Preview Deliverable"
                                  >
                                    <Eye size={11} />
                                  </button>

                                  <button
                                    type="button"
                                    onClick={() => alert(`Simulated download of ${file.name}`)}
                                    className="p-btn p-btn-secondary p-btn-sm"
                                    style={{ padding: '2px 6px', fontSize: '0.68rem' }}
                                    title="Download File"
                                  >
                                    <Download size={11} />
                                  </button>

                                  <button
                                    type="button"
                                    onClick={() => setFileToDelete(file)}
                                    className="p-btn p-btn-secondary p-btn-sm"
                                    style={{ padding: '2px 6px', fontSize: '0.68rem', color: '#DC2626' }}
                                    title="Delete Deliverable"
                                  >
                                    <Trash2 size={11} />
                                  </button>
                                </div>
                              </td>
                            </tr>
                          );
                        })
                      )}
                    </tbody>
                  </table>
                </div>
              </div>

            </div>
          )}
        </div>

        {/* Drawer Footer */}
        <div style={{ padding: '12px 22px', borderTop: '1px solid #E2E8F0', background: '#FAFAFA', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '12px', flexWrap: 'wrap' }}>
          <button
            type="button"
            onClick={() => setConfirmDeleteAccountModal(true)}
            className="text-xs font-medium text-red-600 hover:text-red-700 hover:underline transition-colors flex items-center gap-1.5 cursor-pointer"
            style={{ background: 'none', border: 'none', padding: '4px 0' }}
          >
            <Trash2 size={13} className="text-red-500" />
            <span>Permanently delete client account</span>
          </button>

          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <button
              type="button"
              onClick={handleCopyInviteLink}
              className="p-btn p-btn-secondary p-btn-sm"
              style={{ fontSize: '0.74rem', padding: '6px 12px', display: 'flex', alignItems: 'center', gap: '6px' }}
              title="Copy personalized portal login link to clipboard"
            >
              {copiedLink ? <Check size={13} color="#059669" /> : <Copy size={13} className="text-zinc-500" />}
              <span>{copiedLink ? 'Link Copied!' : 'Copy Invite / Reset Link'}</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              className="p-btn p-btn-primary p-btn-sm"
              style={{ fontSize: '0.74rem', padding: '6px 16px' }}
            >
              Done
            </button>
          </div>
        </div>
      </div>

      {/* Delete Client Permanently Confirmation Dialog */}
      {confirmDeleteAccountModal && (
        <div 
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs"
          style={{ position: 'fixed', inset: 0, zIndex: 100000, display: 'flex', alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(0,0,0,0.5)', backdropFilter: 'blur(2px)' }}
          onClick={() => setConfirmDeleteAccountModal(false)}
        >
          <div 
            className="bg-white rounded-2xl border border-zinc-200 p-6 shadow-2xl max-w-md w-full"
            style={{ backgroundColor: '#FFFFFF', borderRadius: '14px', padding: '22px', maxWidth: '460px', width: '100%', border: '1px solid #E4E4E7' }}
            onClick={(e) => e.stopPropagation()}
          >
            <div style={{ display: 'flex', alignItems: 'flex-start', gap: '12px', marginBottom: '14px' }}>
              <div style={{ width: '38px', height: '38px', borderRadius: '10px', background: '#FEE2E2', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                <AlertTriangle size={20} color="#DC2626" />
              </div>
              <div style={{ flex: 1 }}>
                <h3 style={{ fontSize: '1.05rem', fontWeight: 700, color: '#18181B', margin: '0 0 4px' }}>
                  Permanently Delete Client Account?
                </h3>
                <p style={{ fontSize: '0.82rem', color: '#71717A', margin: 0 }}>
                  Client: <strong style={{ color: '#18181B' }}>{client?.name}</strong> ({client?.organization})
                </p>
              </div>
            </div>

            <div style={{ 
              background: '#EFF6FF', 
              border: '1px solid #BFDBFE', 
              borderRadius: '10px', 
              padding: '12px 14px', 
              marginBottom: '16px',
              fontSize: '0.8rem',
              color: '#1E40AF',
              lineHeight: 1.45
            }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontWeight: 600, marginBottom: '4px' }}>
                <ShieldCheck size={14} color="#2563EB" />
                <span>Associated Projects Remain Safe</span>
              </div>
              <div>
                All associated projects will <strong>REMAIN SAFE</strong> in your Projects Directory and on the Map as portfolio examples. This action only revokes portal sign-in credentials and removes this client profile record.
              </div>
            </div>

            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px', paddingTop: '4px' }}>
              <button
                type="button"
                onClick={() => setConfirmDeleteAccountModal(false)}
                className="p-btn p-btn-secondary p-btn-sm"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  setConfirmDeleteAccountModal(false);
                  onClose();
                  if (onRemoveClient) {
                    onRemoveClient(client.id);
                  }
                  if (onShowToast) {
                    onShowToast(`Permanently deleted client account for ${client.name}. Associated projects preserved.`);
                  }
                }}
                className="p-btn p-btn-primary p-btn-sm"
                style={{ backgroundColor: '#DC2626', borderColor: '#DC2626', display: 'flex', alignItems: 'center', gap: '6px' }}
              >
                <Trash2 size={12} /> Permanently Delete Account
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Delete Confirmation Dialog */}
      {fileToDelete && (
        <div 
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
          style={{ position: 'fixed', inset: 0, zIndex: 100000, display: 'flex', alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(0,0,0,0.5)' }}
          onClick={() => setFileToDelete(null)}
        >
          <div 
            className="bg-white rounded-xl border border-zinc-200 p-5 shadow-xl max-w-sm w-full"
            style={{ backgroundColor: '#FFFFFF', borderRadius: '12px', padding: '18px', maxWidth: '380px', width: '100%' }}
            onClick={(e) => e.stopPropagation()}
          >
            <h4 style={{ fontSize: '0.94rem', fontWeight: 600, color: '#18181B', margin: '0 0 6px' }}>
              Confirm File Deletion
            </h4>
            <p style={{ fontSize: '0.78rem', color: '#64748B', margin: '0 0 14px', lineHeight: 1.4 }}>
              Are you sure you want to delete <strong>{fileToDelete.name}</strong>? Clients will no longer be able to download this file.
            </p>
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px' }}>
              <button
                type="button"
                onClick={() => setFileToDelete(null)}
                className="p-btn p-btn-secondary p-btn-sm"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  onDeleteClientFile(fileToDelete.id);
                  setFileToDelete(null);
                  if (onShowToast) onShowToast(`Deleted file ${fileToDelete.name}`);
                }}
                className="p-btn p-btn-primary p-btn-sm"
                style={{ backgroundColor: '#DC2626', borderColor: '#DC2626' }}
              >
                Delete File
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Deliverable File Preview Modal */}
      {previewFile && (
        <FilePreviewModal
          file={previewFile}
          onClose={() => setPreviewFile(null)}
        />
      )}
    </div>
  );
}
