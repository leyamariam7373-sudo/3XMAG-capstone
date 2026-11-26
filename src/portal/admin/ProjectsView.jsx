import React, { useState, useEffect } from 'react';
import { usePortalMockState } from '../../context/PortalMockStateContext';
import { useCategories } from '../../context/CategoryContext';
import { 
  Search, 
  Plus, 
  Edit3, 
  Trash2, 
  MapPin, 
  CheckCircle2, 
  X, 
  Compass,
  Calendar,
  Loader2,
  Settings,
  User,
  FolderOpen
} from 'lucide-react';
import PinPlacementModal from './PinPlacementModal';
import CategoryManagerModal from './CategoryManagerModal';
import ProjectFileManager from '../ProjectFileManager';

export default function ProjectsView({ 
  onNavigateToMap, 
  initialEditingProjectId, 
  onClearInitialEditingProject, 
  onNavigateToInquiry 
}) {
  const { projects, clients = [], saveProject, deleteProject, toggleProjectMapVisibility } = usePortalMockState();
  const { categories, getCategoryById, getCategoryColor, getCategoryName } = useCategories();

  const [searchTerm, setSearchTerm] = useState('');
  const [methodFilter, setMethodFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('active');
  const [sortBy, setSortBy] = useState('deadline');

  const [editingProject, setEditingProject] = useState(null);
  const [isDeletingId, setIsDeletingId] = useState(null);
  const [isPinModalOpen, setIsPinModalOpen] = useState(false);
  const [isCategoryModalOpen, setIsCategoryModalOpen] = useState(false);
  const [toastMessage, setToastMessage] = useState('');
  const [filesProject, setFilesProject] = useState(null);

  // Geocoding & Autocomplete states
  const [isGeocoding, setIsGeocoding] = useState(false);
  const [isReverseGeocoding, setIsReverseGeocoding] = useState(false);
  const [suggestions, setSuggestions] = useState([]);
  const [isSearchingSuggestions, setIsSearchingSuggestions] = useState(false);
  const [debounceTimeout, setDebounceTimeout] = useState(null);

  // Automatically open edit modal if navigated with initialEditingProjectId
  useEffect(() => {
    if (initialEditingProjectId && projects.length > 0) {
      const target = projects.find(p => p.id === initialEditingProjectId);
      if (target) {
        handleOpenEdit(target);
      }
      if (onClearInitialEditingProject) onClearInitialEditingProject();
    }
  }, [initialEditingProjectId, projects]);

  // 2.3 Body Scroll Lock when Project Edit modal is open
  useEffect(() => {
    if (editingProject) {
      document.body.style.overflow = 'hidden';
    } else {
      document.body.style.overflow = 'unset';
    }
    return () => {
      document.body.style.overflow = 'unset';
    };
  }, [editingProject]);

  const showToast = (msg) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(''), 3500);
  };

  const [formData, setFormData] = useState({
    title: '',
    sector: 'mining',
    method: 'UAV Aeromagnetics',
    status: 'active',
    location: '',
    lat: 45.42,
    lng: -75.70,
    start_date: '',
    expected_delivery: '',
    stage: 'planning',
    project_lead: 'Pablo Arzate',
    contact_email: 'pablo@3xmag.ca',
    public_summary: '',
    private_details: '',
    client_ids: [],
    timeline: '3-6 Months',
    budget: '$50,000 – $100,000'
  });

  const stageOrder = {
    'planning': 1,
    'planning & permits': 1,
    '1. planning & permits': 1,
    'data_collection': 2,
    'data collection': 2,
    '2. data collection': 2,
    'processing': 3,
    'processing & qc': 3,
    '3. processing & qc': 3,
    'delivery': 4,
    'delivery & reporting': 4,
    '4. delivery & reporting': 4,
  };

  const filtered = projects.filter(p => {
    const term = searchTerm.toLowerCase();
    const matchesSearch = 
      p.title.toLowerCase().includes(term) ||
      p.location.toLowerCase().includes(term) ||
      (p.method && p.method.toLowerCase().includes(term));
    const matchesMethod = methodFilter === 'all' || p.method === methodFilter;
    const matchesStatus = statusFilter === 'all' || p.status === statusFilter;
    return matchesSearch && matchesMethod && matchesStatus;
  });

  filtered.sort((a, b) => {
    if (sortBy === 'deadline' || sortBy === 'default') {
      // 1. Primary: Soonest Delivery Date
      const dateValA = a.expected_delivery || a.expectedDelivery || a.deliveryDate;
      const dateValB = b.expected_delivery || b.expectedDelivery || b.deliveryDate;
      const timeA = dateValA ? new Date(dateValA).getTime() : Infinity;
      const timeB = dateValB ? new Date(dateValB).getTime() : Infinity;

      if (timeA !== timeB) {
        return timeA - timeB;
      }

      // 2. Secondary: Operational Stage
      const rankA = stageOrder[a.stage?.toLowerCase()] || 99;
      const rankB = stageOrder[b.stage?.toLowerCase()] || 99;
      return rankA - rankB;
    } else if (sortBy === 'stage') {
      const rankA = stageOrder[a.stage?.toLowerCase()] || 99;
      const rankB = stageOrder[b.stage?.toLowerCase()] || 99;
      if (rankA !== rankB) {
        return rankA - rankB;
      }
      const dateValA = a.expected_delivery || a.expectedDelivery || a.deliveryDate;
      const dateValB = b.expected_delivery || b.expectedDelivery || b.deliveryDate;
      const timeA = dateValA ? new Date(dateValA).getTime() : Infinity;
      const timeB = dateValB ? new Date(dateValB).getTime() : Infinity;
      return timeA - timeB;
    } else if (sortBy === 'title') {
      return a.title.localeCompare(b.title);
    }
    return 0;
  });

  // Clean up debounce on unmount
  useEffect(() => {
    return () => {
      if (debounceTimeout) clearTimeout(debounceTimeout);
    };
  }, [debounceTimeout]);

  // Handle live location autocomplete
  const fetchAutocompleteSuggestions = async (query) => {
    if (!query || query.trim().length < 3) {
      setSuggestions([]);
      setIsSearchingSuggestions(false);
      return;
    }
    setIsSearchingSuggestions(true);
    try {
      const res = await fetch(
        `https://nominatim.openstreetmap.org/search?format=json&q=${encodeURIComponent(query)}&limit=5`
      );
      const data = await res.json();
      if (Array.isArray(data)) {
        setSuggestions(data);
      } else {
        setSuggestions([]);
      }
    } catch (err) {
      console.error('Nominatim autocomplete error:', err);
      setSuggestions([]);
    } finally {
      setIsSearchingSuggestions(false);
    }
  };

  const handleLocationChange = (val) => {
    setFormData(prev => ({ ...prev, location: val }));
    if (debounceTimeout) clearTimeout(debounceTimeout);

    if (!val || val.trim().length < 3) {
      setSuggestions([]);
      return;
    }

    const timer = setTimeout(() => {
      fetchAutocompleteSuggestions(val);
    }, 300);
    setDebounceTimeout(timer);
  };

  const handleSelectSuggestion = (item) => {
    const lat = parseFloat(parseFloat(item.lat).toFixed(4));
    const lng = parseFloat(parseFloat(item.lon).toFixed(4));
    const parts = (item.display_name || '').split(',');
    const cleanLoc = parts.slice(0, 3).map(s => s.trim()).join(', ');

    setFormData(prev => ({
      ...prev,
      location: cleanLoc || item.display_name,
      lat,
      lng
    }));
    setSuggestions([]);
    showToast(`Location set: ${cleanLoc} (${lat}°, ${lng}°)`);
  };

  // 2.4 Two-Way Synced Location & Coordinates (Auto-Geocoding)
  const fetchCoords = async (query) => {
    if (!query || query.trim().length < 2) return;
    setIsGeocoding(true);
    try {
      const res = await fetch(`https://nominatim.openstreetmap.org/search?format=json&q=${encodeURIComponent(query)}&limit=1`);
      const data = await res.json();
      if (data && data[0]) {
        const newLat = parseFloat(parseFloat(data[0].lat).toFixed(4));
        const newLng = parseFloat(parseFloat(data[0].lon).toFixed(4));
        setFormData(prev => ({
          ...prev,
          lat: newLat,
          lng: newLng,
        }));
        showToast(`Auto-filled coordinates for ${query}: ${newLat}°, ${newLng}°`);
      }
    } catch (err) {
      console.error('Geocoding error:', err);
    } finally {
      setIsGeocoding(false);
    }
  };

  const fetchReverseLocation = async (lat, lon) => {
    if (lat === undefined || lon === undefined || isNaN(lat) || isNaN(lon)) return;
    setIsReverseGeocoding(true);
    try {
      const res = await fetch(`https://nominatim.openstreetmap.org/reverse?format=json&lat=${lat}&lon=${lon}`);
      const data = await res.json();
      if (data && data.display_name) {
        const cityOrRegion = data.address?.city || data.address?.town || data.address?.municipality || data.address?.county || data.address?.state || data.display_name.split(',')[0];
        const stateOrProv = data.address?.state || data.address?.province || '';
        const country = data.address?.country || '';
        const formatted = [cityOrRegion, stateOrProv, country].filter(Boolean).join(', ');
        const finalLoc = formatted || data.display_name.split(',').slice(0, 3).join(',');
        setFormData(prev => ({ ...prev, location: finalLoc }));
        showToast(`Auto-resolved location: ${finalLoc}`);
      }
    } catch (err) {
      console.error('Reverse geocoding error:', err);
    } finally {
      setIsReverseGeocoding(false);
    }
  };

  const handleOpenEdit = (p) => {
    setSuggestions([]);
    setEditingProject(p || { id: null });
    if (p && p.id) {
      setFormData({
        title: p.title || '',
        inquiryId: p.inquiryId || null,
        sector: p.categoryId || p.sector || 'cat_mining',
        categoryId: p.categoryId || p.sector || 'cat_mining',
        method: p.method || '',
        status: p.status || 'active',
        location: p.location || '',
        lat: p.lat ?? 45.42,
        lng: p.lng ?? -75.70,
        start_date: p.start_date || '',
        expected_delivery: p.expected_delivery || '',
        stage: p.stage || 'planning',
        project_lead: p.project_lead || '',
        contact_email: p.contact_email || '',
        public_summary: p.public_summary || '',
        private_details: p.private_details || '',
        client_ids: p.client_ids || [],
        timeline: p.timeline || '3-6 Months',
        budget: p.budget || '$50,000 – $100,000'
      });
    } else {
      setFormData({
        title: '',
        inquiryId: null,
        sector: categories[0]?.id || 'cat_mining',
        categoryId: categories[0]?.id || 'cat_mining',
        method: 'UAV Aeromagnetics',
        status: 'active',
        location: 'Timmins, ON, Canada',
        lat: 48.47,
        lng: -81.33,
        start_date: '2026-05-01',
        expected_delivery: '2026-07-30',
        stage: 'planning',
        project_lead: 'Pablo Arzate',
        contact_email: 'pablo@3xmag.ca',
        public_summary: 'High-resolution aeromagnetic survey grid.',
        private_details: 'Confidential client assay parameters.',
        client_ids: ['c1'],
        timeline: '3-6 Months',
        budget: '$50,000 – $100,000'
      });
    }
  };

  const handleSaveSubmit = (e) => {
    e.preventDefault();
    const resolvedCat = formData.categoryId || formData.sector;
    const resolvedColor = getCategoryColor(resolvedCat);
    saveProject({
      ...formData,
      id: editingProject.id,
      inquiryId: editingProject.inquiryId || formData.inquiryId || null,
      sector: resolvedCat,
      categoryId: resolvedCat,
      pin_color: resolvedColor
    });
    setEditingProject(null);
    showToast(editingProject.id ? 'Project updated successfully' : 'New project created successfully');
  };

  const stageLabels = {
    planning: '1. Planning & Permits',
    data_collection: '2. Data Collection',
    processing: '3. Processing & QC',
    delivery: '4. Delivery & Reporting',
  };

  return (
    <div>
      <div className="portal-page-header">
        <div>
          <h1>Projects Directory</h1>
          <p className="portal-page-subtitle">
            Manage active UAV survey missions, flight schedules, milestones, and confidential client details
          </p>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          <button
            type="button"
            onClick={() => setIsCategoryModalOpen(true)}
            className="p-btn p-btn-secondary"
            style={{ fontSize: '0.8rem', padding: '6px 14px', display: 'flex', alignItems: 'center', gap: '6px' }}
            title="Configure project categories and map pin colors"
          >
            <Settings size={14} /> Manage Categories
          </button>
          <button onClick={() => handleOpenEdit(null)} className="p-btn p-btn-primary">
            <Plus size={14} /> New Project
          </button>
        </div>
      </div>

      {toastMessage && (
        <div style={{ background: '#ECFDF5', border: '1px solid #A7F3D0', color: '#047857', padding: '10px 16px', borderRadius: '8px', marginBottom: '14px', fontSize: '0.82rem', display: 'flex', alignItems: 'center', gap: '8px', boxShadow: '0 1px 2px rgba(0,0,0,0.03)' }}>
          <CheckCircle2 size={15} color="#059669" /> {toastMessage}
        </div>
      )}

      {/* Filter and Search Bar */}
      <div className="p-card" style={{ marginBottom: '14px', padding: '12px 14px' }}>
        <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between' }}>
          <div style={{ display: 'flex', gap: '8px', flex: 1, minWidth: '320px' }}>
            <div style={{ position: 'relative', flex: 1 }}>
              <Search size={14} style={{ position: 'absolute', left: '10px', top: '10px', color: '#71717A' }} />
              <input
                type="text"
                placeholder="Search projects by title, location, or method..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="p-input"
                style={{ paddingLeft: '32px' }}
              />
            </div>

            <select
              value={methodFilter}
              onChange={(e) => setMethodFilter(e.target.value)}
              className="p-select"
              style={{ width: '180px' }}
            >
              <option value="all">All methods</option>
              <option value="UAV Aeromagnetics">UAV Aeromagnetics</option>
              <option value="LiDAR Analytics">LiDAR Analytics</option>
              <option value="Radiometrics & Thermal">Radiometrics &amp; Thermal</option>
              <option value="Research & Calibration">Research &amp; Calibration</option>
            </select>

            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="p-select"
              style={{ width: '130px' }}
            >
              <option value="all">All statuses</option>
              <option value="active">Active</option>
              <option value="archived">Archived</option>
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
              style={{ width: '235px', fontWeight: 600 }}
            >
              <option value="deadline">Delivery Date (Upcoming First)</option>
              <option value="stage">Operational Stage</option>
              <option value="title">Project Title (A–Z)</option>
            </select>
          </div>
        </div>
      </div>

      {/* Projects Table - Sector column REMOVED, Stage & Delivery Date SPLIT */}
      <div className="p-table-wrap">
        <table className="p-table">
          <thead>
            <tr>
              <th>Project &amp; Location</th>
              <th>Geophysical Method</th>
              <th>Operational Stage</th>
              <th>Delivery Date</th>
              <th>Map Display</th>
              <th>Status</th>
              <th style={{ textAlign: 'right' }}>Actions</th>
            </tr>
          </thead>
          <tbody>
            {filtered.length === 0 ? (
              <tr>
                <td colSpan="7" style={{ textAlign: 'center', padding: '36px 16px', color: '#71717A' }}>
                  No projects found matching the active search or method filters.
                </td>
              </tr>
            ) : (
              filtered.map((p) => (
                <tr key={p.id}>
                  <td>
                    <div style={{ fontWeight: 600, color: '#18181B', fontSize: '0.86rem' }}>{p.title}</div>
                    <div style={{ color: '#64748B', display: 'flex', alignItems: 'center', gap: '4px', marginTop: '2px', fontSize: '0.75rem' }}>
                      <MapPin size={11} /> {p.location} <span style={{ fontFamily: 'monospace', color: '#94A3B8' }}>({p.lat.toFixed(2)}°, {p.lng.toFixed(2)}°)</span>
                    </div>
                    {(() => {
                      const linkedClients = (clients || []).filter(c => p.client_ids && p.client_ids.includes(c.id));
                      const isUnassigned = linkedClients.length === 0;
                      return (
                        <div style={{ 
                          fontSize: '0.71rem', 
                          color: isUnassigned ? '#71717A' : '#4B5563', 
                          display: 'flex', 
                          alignItems: 'center', 
                          gap: '4px', 
                          marginTop: '3px' 
                        }}>
                          <User size={10} color={isUnassigned ? '#A1A1AA' : '#6B7280'} />
                          <span>
                            {isUnassigned 
                              ? 'Client: None (Historical / Unassigned)' 
                              : `Client: ${linkedClients.map(c => c.name).join(', ')}`}
                          </span>
                        </div>
                      );
                    })()}
                  </td>

                  <td>
                    {/* Method Display ONLY (Sector removed) */}
                    <div style={{ fontWeight: 600, fontSize: '0.84rem', color: '#18181B' }}>
                      {p.method || 'UAV Aeromagnetics'}
                    </div>
                  </td>

                  <td>
                    {/* Operational Stage ONLY */}
                    <span className="p-badge p-badge-quoted" style={{ fontSize: '0.68rem' }}>
                      {stageLabels[p.stage] || p.stage}
                    </span>
                  </td>

                  <td>
                    {/* Dedicated Prominent Delivery Date */}
                    <div className="text-sm font-semibold text-zinc-900" style={{ fontSize: '0.88rem', fontWeight: 600, color: '#18181B' }}>
                      {p.expected_delivery || 'TBD'}
                    </div>
                  </td>

                  <td>
                    {/* Modern Interactive Switch for Map Display */}
                    <button
                      type="button"
                      onClick={() => {
                        toggleProjectMapVisibility(p.id);
                        showToast(p.show_on_map ? `Removed "${p.title}" from public map.` : `Added "${p.title}" to public map.`);
                      }}
                      className="inline-flex items-center gap-2 group cursor-pointer focus:outline-none"
                      style={{
                        background: 'transparent',
                        border: 'none',
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '8px',
                        cursor: 'pointer',
                        padding: 0
                      }}
                      title={p.show_on_map ? "Click to hide from map" : "Click to display on map"}
                    >
                      <div 
                        className={`w-8 h-4.5 flex items-center rounded-full p-0.5 transition-colors ${
                          p.show_on_map ? 'bg-zinc-900' : 'bg-zinc-200'
                        }`}
                        style={{
                          width: '32px',
                          height: '18px',
                          display: 'flex',
                          alignItems: 'center',
                          borderRadius: '9999px',
                          padding: '2px',
                          backgroundColor: p.show_on_map ? '#18181B' : '#E4E4E7',
                          transition: 'background-color 0.15s ease'
                        }}
                      >
                        <div 
                          className={`bg-white w-3.5 h-3.5 rounded-full shadow-xs transform transition-transform ${
                            p.show_on_map ? 'translate-x-3.5' : 'translate-x-0'
                          }`}
                          style={{
                            width: '14px',
                            height: '14px',
                            borderRadius: '50%',
                            backgroundColor: '#FFFFFF',
                            boxShadow: '0 1px 2px rgba(0, 0, 0, 0.15)',
                            transform: p.show_on_map ? 'translateX(14px)' : 'translateX(0px)',
                            transition: 'transform 0.15s ease'
                          }}
                        />
                      </div>
                      <span 
                        className="text-xs font-medium text-zinc-600 group-hover:text-zinc-900"
                        style={{ fontSize: '0.75rem', fontWeight: 500, color: p.show_on_map ? '#18181B' : '#71717A' }}
                      >
                        {p.show_on_map ? 'On Map' : 'Hidden'}
                      </span>
                    </button>
                  </td>

                  <td>
                    <span className={`p-badge ${p.status === 'active' ? 'p-badge-green' : 'p-badge-gray'}`} style={{ fontSize: '0.68rem' }}>
                      {p.status === 'active' ? 'ACTIVE' : 'ARCHIVED'}
                    </span>
                  </td>

                  <td style={{ textAlign: 'right' }}>
                    <div style={{ display: 'inline-flex', gap: '6px' }}>
                      <button
                        onClick={() => handleOpenEdit(p)}
                        className="p-btn p-btn-secondary p-btn-sm"
                        title="Edit Project"
                      >
                        <Edit3 size={12} /> Edit
                      </button>

                      <button
                        type="button"
                        onClick={() => setFilesProject(p)}
                        className="p-btn p-btn-secondary p-btn-sm"
                        title={`Manage files for ${p.title}`}
                      >
                        <FolderOpen size={12} /> Manage Files
                      </button>

                      <button
                        onClick={() => setIsDeletingId(p.id)}
                        className="p-btn p-btn-secondary p-btn-sm"
                        style={{ color: '#000000' }}
                        title="Delete Project"
                      >
                        <Trash2 size={12} />
                      </button>
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* Comprehensive Edit / Create Modal - 2.3 Scroll Lock & Scrollable Form */}
      {editingProject && (
        <div 
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-xs p-4" 
          style={{ position: 'fixed', inset: 0, zIndex: 9999, display: 'flex', alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(0, 0, 0, 0.4)', backdropFilter: 'blur(4px)', padding: '1rem' }}
          onClick={() => setEditingProject(null)}
        >
          <div 
            className="bg-white rounded-2xl border border-zinc-200 shadow-2xl max-w-2xl w-full max-h-[88vh] flex flex-col overflow-hidden" 
            style={{ backgroundColor: '#ffffff', borderRadius: '1rem', border: '1px solid #e4e4e7', maxWidth: '720px', width: '100%', maxHeight: '88vh', display: 'flex', flexDirection: 'column', overflow: 'hidden' }}
            onClick={(e) => e.stopPropagation()}
          >
            {/* Modal Header */}
            <div className="px-6 py-4 border-b border-zinc-100 flex items-center justify-between">
              <div>
                <h3 className="text-base font-semibold text-zinc-900">
                  {editingProject.id ? 'Edit Project Parameters' : 'Create New Survey Project'}
                </h3>
                <p className="text-xs text-zinc-500 mt-0.5">
                  Configure operational attributes, location coordinates, stage, and public vs. private notes
                </p>
              </div>
              <button 
                type="button"
                onClick={() => setEditingProject(null)} 
                className="p-1.5 text-zinc-400 hover:text-zinc-700 rounded-lg hover:bg-zinc-100 transition-colors cursor-pointer text-xl leading-none bg-transparent border-none"
              >
                &times;
              </button>
            </div>

            <form onSubmit={handleSaveSubmit} className="flex flex-col flex-1 overflow-hidden" style={{ display: 'flex', flexDirection: 'column', flex: 1, overflow: 'hidden' }}>
              {/* 2.3 Scrollable Form Body: max-h-[80vh] overflow-y-auto pr-3 */}
              <div 
                className="p-6 overflow-y-auto space-y-4 max-h-[80vh] pr-3" 
                style={{ overflowY: 'auto', padding: '1.5rem', maxHeight: '70vh', display: 'flex', flexDirection: 'column', gap: '14px' }}
              >
                {/* Inquiry Reference Link Banner */}
                {editingProject?.inquiryId && (
                  <div style={{ background: '#F0FDF4', border: '1px solid #BBF7D0', borderRadius: '10px', padding: '10px 14px', display: 'flex', alignItems: 'center', justifyBetween: 'space-between', fontSize: '0.78rem', color: '#166534' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                      <CheckCircle2 size={14} color="#16A34A" />
                      <span>Originated from Inquiry <strong>#{editingProject.inquiryId}</strong></span>
                    </div>
                    {onNavigateToInquiry && (
                      <button
                        type="button"
                        onClick={() => {
                          const inqId = editingProject.inquiryId;
                          setEditingProject(null);
                          onNavigateToInquiry(inqId);
                        }}
                        className="p-btn p-btn-secondary p-btn-sm"
                        style={{ padding: '3px 10px', fontSize: '0.72rem', color: '#15803D', borderColor: '#86EFAC', background: '#FFFFFF', fontWeight: 600, display: 'inline-flex', alignItems: 'center', gap: '4px', marginLeft: 'auto' }}
                      >
                        View Inquiry Notes →
                      </button>
                    )}
                  </div>
                )}

                {/* 1. General Section */}
                <div>
                  <label className="p-label text-xs font-semibold text-zinc-700">Project Title</label>
                  <input
                    type="text"
                    required
                    value={formData.title}
                    onChange={(e) => setFormData({ ...formData, title: e.target.value })}
                    className="p-input text-xs"
                    placeholder="e.g. Sudbury Nickel-Copper Aeromagnetic Sweep"
                  />
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
                  <div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '2px' }}>
                      <label className="p-label text-xs font-semibold text-zinc-700" style={{ margin: 0 }}>Category / Sector</label>
                      <button
                        type="button"
                        onClick={() => setIsCategoryModalOpen(true)}
                        className="text-[11px] text-zinc-500 hover:text-zinc-900 font-medium underline border-none bg-transparent cursor-pointer"
                      >
                        Manage
                      </button>
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                      <span 
                        style={{ 
                          width: '10px', 
                          height: '10px', 
                          borderRadius: '50%', 
                          background: getCategoryColor(formData.categoryId || formData.sector),
                          flexShrink: 0
                        }} 
                      />
                      <select
                        value={formData.categoryId || formData.sector}
                        onChange={(e) => setFormData({ ...formData, sector: e.target.value, categoryId: e.target.value })}
                        className="p-select text-xs w-full"
                      >
                        {categories.map((cat) => (
                          <option key={cat.id} value={cat.id}>
                            {cat.name}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  <div>
                    <label className="p-label text-xs font-semibold text-zinc-700">Geophysical Method</label>
                    <select
                      value={formData.method}
                      onChange={(e) => setFormData({ ...formData, method: e.target.value })}
                      className="p-select text-xs w-full"
                    >
                      <option value="UAV Aeromagnetics">UAV Aeromagnetics</option>
                      <option value="LiDAR Analytics">LiDAR Analytics</option>
                      <option value="Radiometrics & Thermal">Radiometrics &amp; Thermal</option>
                      <option value="Research & Calibration">Quantum Calibration</option>
                    </select>
                  </div>
                </div>

                <div>
                  <label className="p-label text-xs font-semibold text-zinc-700">Operational Status</label>
                  <select
                    value={formData.status}
                    onChange={(e) => setFormData({ ...formData, status: e.target.value })}
                    className="p-select text-xs w-full"
                  >
                    <option value="active">Active</option>
                    <option value="archived">Archived</option>
                  </select>
                </div>

                {/* 2.4 Location & Coordinates with Two-Way Synced Auto-Geocoding & Autocomplete Suggestions */}
                <div className="space-y-2 p-3.5 bg-zinc-50 border border-zinc-200 rounded-xl">
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '4px' }}>
                    <div className="flex items-center gap-2">
                      <MapPin size={13} className="text-zinc-600" />
                      <label className="p-label text-xs font-bold text-zinc-800" style={{ margin: 0 }}>
                        Geographic Placement &amp; Coordinates
                      </label>
                    </div>
                    <button
                      type="button"
                      onClick={() => setIsPinModalOpen(true)}
                      className="p-btn p-btn-secondary p-btn-sm"
                      style={{ fontSize: '0.72rem', padding: '3px 9px', display: 'flex', alignItems: 'center', gap: '5px' }}
                    >
                      <Compass size={12} /> Pinpoint on Map
                    </button>
                  </div>

                  <div style={{ display: 'grid', gridTemplateColumns: '2fr 1fr 1fr', gap: '10px' }}>
                    <div className="relative" style={{ position: 'relative' }}>
                      <div className="flex items-center justify-between mb-1">
                        <label className="p-label" style={{ fontSize: '0.7rem', color: '#64748B', margin: 0 }}>
                          Location Name (Live suggestions)
                        </label>
                        {isSearchingSuggestions && (
                          <span className="text-[10px] text-blue-600 font-medium flex items-center gap-1">
                            <Loader2 size={10} className="animate-spin" /> Searching...
                          </span>
                        )}
                        {!isSearchingSuggestions && isGeocoding && (
                          <span className="text-[10px] text-blue-600 font-medium">Locating...</span>
                        )}
                      </div>
                      <input
                        type="text"
                        value={formData.location || ''}
                        onChange={(e) => handleLocationChange(e.target.value)}
                        onBlur={() => {
                          // Short delay to allow clicking suggestions before blur clears them
                          setTimeout(() => setSuggestions([]), 250);
                          fetchCoords(formData.location);
                        }}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') {
                            e.preventDefault();
                            setSuggestions([]);
                            fetchCoords(formData.location);
                          }
                        }}
                        className="p-input text-xs w-full"
                        placeholder="e.g. Sudbury, Ontario"
                        autoComplete="off"
                      />

                      {/* Floating Autocomplete Suggestions Dropdown */}
                      {suggestions.length > 0 && (
                        <div
                          className="absolute top-full left-0 right-0 z-50 mt-1 bg-white border border-zinc-200 rounded-xl shadow-lg max-h-52 overflow-y-auto divide-y divide-zinc-100"
                          style={{
                            position: 'absolute',
                            top: '100%',
                            left: 0,
                            right: 0,
                            zIndex: 100,
                            marginTop: '4px',
                            backgroundColor: '#ffffff',
                            border: '1px solid #E4E4E7',
                            borderRadius: '10px',
                            boxShadow: '0 10px 25px -5px rgba(0, 0, 0, 0.1), 0 8px 10px -6px rgba(0, 0, 0, 0.1)',
                            maxHeight: '200px',
                            overflowY: 'auto'
                          }}
                        >
                          {suggestions.map((item, idx) => (
                            <button
                              key={item.place_id || idx}
                              type="button"
                              onClick={() => handleSelectSuggestion(item)}
                              className="w-full text-left px-3 py-2 text-xs hover:bg-zinc-50 transition-colors flex items-start gap-2 cursor-pointer border-none bg-transparent"
                              style={{ width: '100%', textAlign: 'left', padding: '8px 12px', borderBottom: '1px solid #F4F4F5', cursor: 'pointer', background: 'transparent' }}
                            >
                              <MapPin size={12} className="text-zinc-400 mt-0.5 shrink-0" />
                              <div className="flex-1 min-w-0">
                                <p className="font-medium text-zinc-900 truncate m-0" style={{ margin: 0, fontSize: '0.78rem', color: '#18181B' }}>
                                  {item.display_name.split(',')[0]}
                                </p>
                                <p className="text-[10px] text-zinc-500 truncate m-0" style={{ margin: 0, fontSize: '0.68rem', color: '#71717A' }}>
                                  {item.display_name}
                                </p>
                              </div>
                            </button>
                          ))}
                        </div>
                      )}
                    </div>

                    <div>
                      <div className="flex items-center justify-between mb-1">
                        <label className="p-label" style={{ fontSize: '0.7rem', color: '#64748B', margin: 0 }}>
                          Latitude (°N)
                        </label>
                        {isReverseGeocoding && <span className="text-[10px] text-blue-600 font-medium">Resolving...</span>}
                      </div>
                      <input
                        type="number"
                        step="any"
                        value={formData.lat}
                        onChange={(e) => setFormData({ ...formData, lat: parseFloat(e.target.value) || 0 })}
                        onBlur={() => fetchReverseLocation(formData.lat, formData.lng)}
                        className="p-input text-xs"
                      />
                    </div>

                    <div>
                      <label className="p-label" style={{ fontSize: '0.7rem', color: '#64748B', marginBottom: '4px' }}>
                        Longitude (°W)
                      </label>
                      <input
                        type="number"
                        step="any"
                        value={formData.lng}
                        onChange={(e) => setFormData({ ...formData, lng: parseFloat(e.target.value) || 0 })}
                        onBlur={() => fetchReverseLocation(formData.lat, formData.lng)}
                        className="p-input text-xs"
                      />
                    </div>
                  </div>
                </div>

                {/* 3. Operational Stage (Dedicated Row) */}
                <div>
                  <label className="p-label text-xs font-semibold text-zinc-700">Operational Stage</label>
                  <select
                    value={formData.stage}
                    onChange={(e) => setFormData({ ...formData, stage: e.target.value })}
                    className="p-select text-xs w-full"
                  >
                    <option value="planning">1. Planning &amp; Permits</option>
                    <option value="data_collection">2. Data Collection</option>
                    <option value="processing">3. Processing &amp; QC</option>
                    <option value="delivery">4. Delivery &amp; Reporting</option>
                  </select>
                </div>

                {/* 4. Project Schedule (Dedicated 2-Column Grid) */}
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
                  <div>
                    <label className="p-label text-xs font-semibold text-zinc-700">Start Date</label>
                    <input
                      type="date"
                      value={formData.start_date}
                      onChange={(e) => setFormData({ ...formData, start_date: e.target.value })}
                      className="p-input text-xs w-full"
                    />
                  </div>
                  <div>
                    <label className="p-label text-xs font-semibold text-zinc-700">Expected Delivery Date</label>
                    <input
                      type="date"
                      value={formData.expected_delivery}
                      onChange={(e) => setFormData({ ...formData, expected_delivery: e.target.value })}
                      className="p-input text-xs w-full"
                    />
                  </div>
                </div>

                {/* 4. Team Lead */}
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
                  <div>
                    <label className="p-label text-xs font-semibold text-zinc-700">Project Lead Name</label>
                    <input
                      type="text"
                      value={formData.project_lead}
                      onChange={(e) => setFormData({ ...formData, project_lead: e.target.value })}
                      className="p-input text-xs"
                    />
                  </div>
                  <div>
                    <label className="p-label text-xs font-semibold text-zinc-700">Lead Contact Email</label>
                    <input
                      type="email"
                      value={formData.contact_email}
                      onChange={(e) => setFormData({ ...formData, contact_email: e.target.value })}
                      className="p-input text-xs"
                    />
                  </div>
                </div>

                {/* 5. Public vs Private Copy */}
                <div>
                  <label className="p-label text-xs font-semibold text-zinc-700">
                    Public Summary (Visible on public interactive map popup)
                  </label>
                  <textarea
                    value={formData.public_summary}
                    onChange={(e) => setFormData({ ...formData, public_summary: e.target.value })}
                    className="p-textarea text-xs"
                    style={{ minHeight: '80px' }}
                    placeholder="Generalized description shown to public visitors."
                  />
                </div>

                <div>
                  <label className="p-label text-xs font-semibold text-zinc-700">
                    Private Details (Confidential / Internal 3XMAG only)
                  </label>
                  <textarea
                    value={formData.private_details}
                    onChange={(e) => setFormData({ ...formData, private_details: e.target.value })}
                    className="p-textarea text-xs"
                    style={{ minHeight: '75px' }}
                    placeholder="Confidential tenure coordinates, contract specifics, or client assay targets."
                  />
                </div>

                {/* Client Linkage Indicator */}
                <div style={{ background: '#F8FAFC', border: '1px solid #E2E8F0', borderRadius: '10px', padding: '12px 14px' }}>
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '6px' }}>
                    <label className="p-label text-xs font-semibold text-zinc-700" style={{ margin: 0 }}>
                      Client Portal Linkage
                    </label>
                    <span style={{ fontSize: '0.7rem', color: '#64748B' }}>
                      Client access is managed in Clients Directory
                    </span>
                  </div>
                  {(() => {
                    const linkedClients = (clients || []).filter(c => formData.client_ids && formData.client_ids.includes(c.id));
                    if (linkedClients.length === 0) {
                      return (
                        <div style={{ fontSize: '0.78rem', color: '#71717A', display: 'flex', alignItems: 'center', gap: '6px' }}>
                          <User size={13} color="#9CA3AF" />
                          <span>Client: None (Historical / Unassigned)</span>
                        </div>
                      );
                    }
                    return (
                      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
                        {linkedClients.map(c => (
                          <span key={c.id} className="p-badge p-badge-blue" style={{ fontSize: '0.72rem', display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                            <User size={11} /> {c.name} ({c.organization})
                          </span>
                        ))}
                      </div>
                    );
                  })()}
                </div>
              </div>

              <div className="p-modal-footer" style={{ padding: '12px 20px', borderTop: '1px solid #E4E4E7', background: '#FAFAFA' }}>
                <button type="button" onClick={() => setEditingProject(null)} className="p-btn p-btn-secondary text-xs">
                  Cancel
                </button>
                <button type="submit" className="p-btn p-btn-primary text-xs">
                  Save Project
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Project File Management Modal */}
      {filesProject && (
        <div
          role="presentation"
          style={{ position: 'fixed', inset: 0, zIndex: 9999, display: 'flex', alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(0, 0, 0, 0.55)', padding: '16px' }}
          onClick={() => setFilesProject(null)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label={`Project files for ${filesProject.title}`}
            style={{ width: '100%', maxWidth: '860px', maxHeight: '90vh', overflowY: 'auto', borderRadius: '12px', background: '#fff' }}
            onClick={(event) => event.stopPropagation()}
          >
            <ProjectFileManager
              projectId={filesProject.id}
              projectTitle={filesProject.title}
              onClose={() => setFilesProject(null)}
            />
          </div>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {isDeletingId && (
        <div className="p-modal-backdrop" onClick={() => setIsDeletingId(null)}>
          <div className="p-modal" style={{ maxWidth: '420px' }} onClick={(e) => e.stopPropagation()}>
            <div className="p-modal-header">
              <h3 style={{ fontSize: '0.98rem', fontWeight: 700 }}>Confirm Deletion</h3>
              <button onClick={() => setIsDeletingId(null)} className="p-btn p-btn-secondary p-btn-sm">
                <X size={13} />
              </button>
            </div>
            <div className="p-modal-body">
              <p style={{ fontSize: '0.82rem', color: '#52525B', margin: 0 }}>
                Are you sure you want to delete this project? Its spatial map pin will be removed immediately.
              </p>
            </div>
            <div className="p-modal-footer">
              <button onClick={() => setIsDeletingId(null)} className="p-btn p-btn-secondary">
                Cancel
              </button>
              <button 
                onClick={() => {
                  deleteProject(isDeletingId);
                  setIsDeletingId(null);
                  showToast('Project deleted successfully');
                }} 
                className="p-btn p-btn-primary"
              >
                Confirm Delete
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Pin Placement Modal (Geocoding + Manual Coordinates + Click-to-Place) */}
      {isPinModalOpen && (
        <PinPlacementModal
          isOpen={isPinModalOpen}
          onClose={() => setIsPinModalOpen(false)}
          project={{
            title: formData.title || 'New Survey Project',
            sector: formData.categoryId || formData.sector,
            location: formData.location,
            lat: formData.lat,
            lng: formData.lng,
            pin_color: getCategoryColor(formData.categoryId || formData.sector),
            public_summary: formData.public_summary,
          }}
          onConfirm={(data) => {
            setFormData(prev => ({
              ...prev,
              location: data.location,
              lat: data.lat,
              lng: data.lng,
              public_summary: data.public_summary,
            }));
            setIsPinModalOpen(false);
            showToast(`Location & coordinates set from map placement: ${data.lat.toFixed(4)}°, ${data.lng.toFixed(4)}°`);
          }}
          confirmLabel="Apply Placement"
          title="Pinpoint Project on Map"
        />
      )}

      {/* Category Manager Modal */}
      {isCategoryModalOpen && (
        <CategoryManagerModal
          isOpen={isCategoryModalOpen}
          onClose={() => setIsCategoryModalOpen(false)}
          projects={projects}
        />
      )}
    </div>
  );
}
