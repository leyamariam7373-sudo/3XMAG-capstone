import React, { useContext, useState } from 'react';
import { AppContext } from '../context/AppContext';
import { 
  FileText, Search, Filter, RefreshCw, Calendar, 
  Mail, Phone, Clock, ArrowUpDown, ChevronDown, Eye, Check, X 
} from 'lucide-react';

export default function AdminInquiries() {
  const {
    inquiries,
    inquiriesLoading,
    inquiriesError,
    isSupabaseConfigured,
    updateInquiryStatus,
    loadInquiries,
  } = useContext(AppContext);
  
  // Search & Filter State
  const [searchTerm, setSearchTerm] = useState('');
  const [industryFilter, setIndustryFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');
  const [selectedInquiry, setSelectedInquiry] = useState(null);

  // Sorting State
  const [sortBy, setSortBy] = useState('date'); // 'date' | 'name' | 'industry'
  const [sortOrder, setSortOrder] = useState('desc'); // 'asc' | 'desc'

  const handleStatusChange = (id, newStatus) => {
    updateInquiryStatus(id, newStatus);
    if (selectedInquiry && selectedInquiry.id === id) {
      setSelectedInquiry({ ...selectedInquiry, status: newStatus });
    }
  };

  const toggleSort = (field) => {
    if (sortBy === field) {
      setSortOrder(sortOrder === 'asc' ? 'desc' : 'asc');
    } else {
      setSortBy(field);
      setSortOrder('desc');
    }
  };

  // Filter & Sort Logic
  const filteredInquiries = inquiries
    .filter(inq => {
      const loc = inq.project_location || inq.projectLocation || '';
      const org = inq.organization || '';
      const matchSearch =
        inq.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
        org.toLowerCase().includes(searchTerm.toLowerCase()) ||
        loc.toLowerCase().includes(searchTerm.toLowerCase()) ||
        inq.id.toLowerCase().includes(searchTerm.toLowerCase());
      const matchIndustry = industryFilter === 'all' || inq.industry === industryFilter;
      const matchStatus = statusFilter === 'all' || inq.status === statusFilter;
      return matchSearch && matchIndustry && matchStatus;
    })
    .sort((a, b) => {
      let comparison = 0;
      if (sortBy === 'date') {
        comparison = new Date(a.submissionDate) - new Date(b.submissionDate);
      } else if (sortBy === 'name') {
        comparison = a.name.localeCompare(b.name);
      } else if (sortBy === 'industry') {
        comparison = a.industry.localeCompare(b.industry);
      } else if (sortBy === 'status') {
        comparison = a.status.localeCompare(b.status);
      }

      return sortOrder === 'asc' ? comparison : -comparison;
    });

  const getStatusBadgeClass = (status) => {
    switch (status) {
      case 'New': return 'status-badge new';
      case 'Under Review': return 'status-badge review';
      case 'Contacted': return 'status-badge contacted';
      case 'Closed': return 'status-badge closed';
      default: return 'status-badge';
    }
  };

  return (
    <div className="admin-page page-layout">
      <section className="admin-hero">
        <div className="container">
          <div className="admin-hero-content animate-fade-in">
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', marginBottom: '0.75rem', flexWrap: 'wrap' }}>
              <span className="hero-badge">Internal Operations Portal</span>
              <span style={{
                fontSize: '0.65rem', fontWeight: 600, letterSpacing: '0.08em', textTransform: 'uppercase',
                padding: '0.2rem 0.6rem',
                background: isSupabaseConfigured ? 'rgba(52, 211, 153, 0.12)' : 'rgba(255,255,255,0.06)',
                border: `1px solid ${isSupabaseConfigured ? 'rgba(52,211,153,0.4)' : 'var(--border-color)'}`,
                color: isSupabaseConfigured ? '#34d399' : 'var(--text-tertiary)',
              }}>
                {isSupabaseConfigured ? '● Supabase Connected' : '○ localStorage (No DB)'}
              </span>
            </div>
            <h1 className="hero-title">Project Inquiry Dashboard</h1>
            <p className="hero-subtitle">
              {isSupabaseConfigured
                ? 'Live data from Supabase. All submissions are persisted to the database.'
                : 'Running in local mode. Configure Supabase in .env to enable persistent storage.'}
            </p>
          </div>
        </div>
      </section>

      {/* Main Table Section */}
      <section className="admin-table-section">
        <div className="container">
          {/* Controls Bar */}
          <div className="table-controls card">
            <div className="search-wrapper">
              <Search size={18} className="search-icon" />
              <input
                type="text"
                placeholder="Search by ID, name, company, or coordinates..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="table-search-input"
              />
            </div>

            <div className="filters-wrapper">
              <div className="filter-select-group">
                <Filter size={16} />
                <select
                  value={industryFilter}
                  onChange={(e) => setIndustryFilter(e.target.value)}
                  className="table-filter-select"
                >
                  <option value="all">All Industries</option>
                  <option value="Mining & Critical Minerals">Mining</option>
                  <option value="Defense / Military / Government">Defense</option>
                  <option value="Environmental & Industrial / Infrastructure">Environmental</option>
                  <option value="Special Collaboration Cases">Collaborations</option>
                </select>
              </div>

              <div className="filter-select-group">
                <Clock size={16} />
                <select
                  value={statusFilter}
                  onChange={(e) => setStatusFilter(e.target.value)}
                  className="table-filter-select"
                >
                  <option value="all">All Statuses</option>
                  <option value="New">New</option>
                  <option value="Under Review">Under Review</option>
                  <option value="Contacted">Contacted</option>
                  <option value="Closed">Closed</option>
                </select>
              </div>

              <button
                onClick={loadInquiries}
                disabled={inquiriesLoading}
                className="btn btn-secondary btn-sm"
                style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}
              >
                <RefreshCw size={14} style={{ animation: inquiriesLoading ? 'spin 1s linear infinite' : 'none' }} />
                {inquiriesLoading ? 'Loading…' : 'Refresh'}
              </button>
            </div>
          </div>

          {/* Table Container */}
          <div className="inquiry-table-wrapper card">
            {inquiriesLoading ? (
              <div style={{ padding: '3rem', textAlign: 'center', color: 'var(--text-tertiary)', fontFamily: 'var(--font-body)', fontSize: '0.88rem' }}>
                <RefreshCw size={22} style={{ animation: 'spin 1s linear infinite', marginBottom: '1rem', display: 'block', margin: '0 auto 1rem' }} />
                Loading inquiries…
              </div>
            ) : inquiriesError ? (
              <div role="alert" style={{ padding: '2rem', textAlign: 'center', color: 'var(--text-primary)', fontFamily: 'var(--font-body)' }}>
                <h3>Could not load inquiries</h3>
                <p>{inquiriesError}</p>
                {isSupabaseConfigured && (
                  <p>Check the Supabase project URL, the inquiries table, and its read-access policy.</p>
                )}
              </div>
            ) : filteredInquiries.length > 0 ? (
              <table className="inquiry-table">
                <thead>
                  <tr>
                    <th onClick={() => toggleSort('date')} style={{ cursor: 'pointer' }}>
                      Date {sortBy === 'date' && (sortOrder === 'asc' ? '▲' : '▼')}
                    </th>
                    <th>ID</th>
                    <th onClick={() => toggleSort('name')} style={{ cursor: 'pointer' }}>
                      Name / Org {sortBy === 'name' && (sortOrder === 'asc' ? '▲' : '▼')}
                    </th>
                    <th onClick={() => toggleSort('industry')} style={{ cursor: 'pointer' }}>
                      Industry {sortBy === 'industry' && (sortOrder === 'asc' ? '▲' : '▼')}
                    </th>
                    <th>Location Bounds</th>
                    <th>Timeline / Budget</th>
                    <th>Status</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredInquiries.map((inq) => (
                    <tr key={inq.id} className="inquiry-row">
                      <td className="cell-date">
                        {new Date(inq.submissionDate).toLocaleDateString()}
                      </td>
                      <td className="cell-id glow-text">{inq.id}</td>
                      <td>
                        <div className="cell-name">{inq.name}</div>
                        <div className="cell-org">{inq.organization || 'No Organization'}</div>
                      </td>
                      <td>
                        <span className={`industry-tag-sm ${inq.industry.split(' ')[0].toLowerCase()}`}>
                          {inq.industry.split(' ')[0]}
                        </span>
                      </td>
                      <td className="cell-loc">{inq.projectLocation}</td>
                      <td>
                        <div className="cell-timeline">{inq.timeline.replace(' (Within 1 Month)', '')}</div>
                        <div className="cell-budget">{inq.budgetRange}</div>
                      </td>
                      <td>
                        <span className={getStatusBadgeClass(inq.status)}>{inq.status}</span>
                      </td>
                      <td>
                        <div className="cell-actions">
                          <button
                            onClick={() => setSelectedInquiry(inq)}
                            className="btn btn-secondary btn-icon-only"
                            title="View Full Parameters"
                          >
                            <Eye size={16} />
                          </button>
                          <select
                            value={inq.status}
                            onChange={(e) => handleStatusChange(inq.id, e.target.value)}
                            className="status-selector-inline"
                          >
                            <option value="New">New</option>
                            <option value="Under Review">Review</option>
                            <option value="Contacted">Contacted</option>
                            <option value="Closed">Closed</option>
                          </select>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            ) : (
              <div className="table-empty text-center">
                <FileText size={48} className="empty-icon" />
                <h3>No inquiries found</h3>
                <p>Try modifying your search query or reset your industry/status filter parameters.</p>
              </div>
            )}
          </div>
        </div>
      </section>

      {/* Inquiry Detail Modal */}
      {selectedInquiry && (
        <div className="modal-overlay animate-fade-in" onClick={() => setSelectedInquiry(null)}>
          <div className="modal-card card" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <div>
                <span className="modal-id glow-text">{selectedInquiry.id}</span>
                <h2>Inquiry Parameters Brief</h2>
              </div>
              <button onClick={() => setSelectedInquiry(null)} className="modal-close-btn">
                <X size={20} />
              </button>
            </div>

            <div className="modal-body">
              {/* Top Row: Details */}
              <div className="modal-grid-2">
                <div className="modal-info-box">
                  <h4>Contact Info</h4>
                  <p><strong>Name:</strong> {selectedInquiry.name}</p>
                  <p><strong>Organization:</strong> {selectedInquiry.organization || 'None Specified'}</p>
                  <p><strong>Email:</strong> {selectedInquiry.email}</p>
                  <p><strong>Phone:</strong> {selectedInquiry.phone || 'None Provided'}</p>
                  <p><strong>Preferred Contact Method:</strong> {selectedInquiry.preferredContactMethod}</p>
                </div>
                <div className="modal-info-box">
                  <h4>Project Metrics</h4>
                  <p><strong>Industry:</strong> {selectedInquiry.industry}</p>
                  <p><strong>Location:</strong> {selectedInquiry.projectLocation}</p>
                  <p><strong>Project Focus:</strong> {selectedInquiry.projectType}</p>
                  <p><strong>Timeline:</strong> {selectedInquiry.timeline}</p>
                  <p><strong>Budget Range:</strong> {selectedInquiry.budgetRange}</p>
                </div>
              </div>

              {/* services */}
              <div className="modal-full-box">
                <h4>Services of Interest</h4>
                <div className="services-list-tags">
                  {selectedInquiry.servicesOfInterest.map((srv, idx) => (
                    <span key={idx} className="service-badge-tag">{srv}</span>
                  ))}
                </div>
              </div>

              {/* datasets */}
              <div className="modal-full-box">
                <h4>Existing Datasets Available</h4>
                <p className="dataset-text-display">
                  {selectedInquiry.existingDatasetsAvailable || 'No historical datasets or coordinates provided by the client.'}
                </p>
              </div>

              {/* AOI file */}
              {selectedInquiry.areaOfInterestFileName && (
                <div className="modal-full-box">
                  <h4>Area-of-Interest File</h4>
                  <p style={{ fontSize: '0.88rem', color: 'var(--text-secondary)', fontFamily: 'var(--font-body)' }}>
                    📎 {selectedInquiry.areaOfInterestFileName}
                  </p>
                </div>
              )}

              {/* Status Update Block */}
              <div className="modal-status-update">
                <div className="status-current">
                  <span className="status-label">Current Pipeline Status:</span>
                  <span className={getStatusBadgeClass(selectedInquiry.status)}>{selectedInquiry.status}</span>
                </div>
                <div className="status-action">
                  <span className="status-label">Update Status:</span>
                  <div className="status-btn-group">
                    {['New', 'Under Review', 'Contacted', 'Closed'].map((st) => (
                      <button
                        key={st}
                        onClick={() => handleStatusChange(selectedInquiry.id, st)}
                        className={`status-action-btn ${selectedInquiry.status === st ? 'active' : ''}`}
                      >
                        {st}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
