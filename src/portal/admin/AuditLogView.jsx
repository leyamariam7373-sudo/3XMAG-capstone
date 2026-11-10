import React, { useState } from 'react';
import { usePortalMockState } from '../../context/PortalMockStateContext';
import { 
  Search, 
  Lock, 
  Eye, 
  X
} from 'lucide-react';

export default function AuditLogView() {
  const { auditLogs } = usePortalMockState();

  const [searchTerm, setSearchTerm] = useState('');
  const [actionFilter, setActionFilter] = useState('all');
  const [sectionFilter, setSectionFilter] = useState('all');
  const [inspectingLog, setInspectingLog] = useState(null);

  const filtered = auditLogs.filter(log => {
    const term = searchTerm.toLowerCase();
    const matchesSearch = 
      log.actor.toLowerCase().includes(term) ||
      log.diff.toLowerCase().includes(term) ||
      String(log.recordId).toLowerCase().includes(term);
    const matchesAction = actionFilter === 'all' || log.action === actionFilter;
    const matchesSection = sectionFilter === 'all' || log.section === sectionFilter;
    return matchesSearch && matchesAction && matchesSection;
  });

  const getActionBadge = (act) => {
    switch (act) {
      case 'CREATE':
      case 'PUBLISH':
        return 'p-badge-green';
      case 'UPDATE':
      case 'RESTORE':
        return 'p-badge-blue';
      default:
        return 'p-badge-gray';
    }
  };

  return (
    <div>
      {/* Header */}
      <div className="portal-page-header">
        <div>
          <h1>System Audit Log</h1>
          <p className="portal-page-subtitle">
            Super admin access: Append-only compliance trail tracking all operations, telemetry updates, and CMS publications
          </p>
        </div>

        <span className="p-badge p-badge-gray" style={{ fontSize: '0.72rem' }}>
          <Lock size={12} /> Tamper-proof append-only
        </span>
      </div>

      {/* Filter and Search Bar */}
      <div className="p-card" style={{ marginBottom: '16px', padding: '14px 16px' }}>
        <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap', alignItems: 'center' }}>
          <div style={{ position: 'relative', flex: 1, minWidth: '260px' }}>
            <Search size={14} style={{ position: 'absolute', left: '12px', top: '12px', color: '#71717A' }} />
            <input
              type="text"
              placeholder="Search audit trail by actor, diff summary, or record ID..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="p-input"
              style={{ paddingLeft: '34px' }}
            />
          </div>

          <select
            value={actionFilter}
            onChange={(e) => setActionFilter(e.target.value)}
            className="p-select"
            style={{ width: '150px' }}
          >
            <option value="all">All actions</option>
            <option value="CREATE">Create</option>
            <option value="UPDATE">Update</option>
            <option value="PUBLISH">Publish</option>
            <option value="RESTORE">Restore</option>
            <option value="DELETE">Delete</option>
          </select>

          <select
            value={sectionFilter}
            onChange={(e) => setSectionFilter(e.target.value)}
            className="p-select"
            style={{ width: '170px' }}
          >
            <option value="all">All sections</option>
            <option value="Projects">Projects</option>
            <option value="Inquiries">Inquiries</option>
            <option value="Website Content">Website Content</option>
            <option value="Map">Map Operations</option>
            <option value="Case Studies">Case Studies</option>
          </select>
        </div>
      </div>

      {/* Audit Log Table */}
      <div className="p-table-wrap">
        <table className="p-table">
          <thead>
            <tr>
              <th>Timestamp</th>
              <th>Action</th>
              <th>Section</th>
              <th>Target Record</th>
              <th>Diff Summary</th>
              <th>Authorized Actor</th>
              <th style={{ textAlign: 'right' }}>Details</th>
            </tr>
          </thead>
          <tbody>
            {filtered.length === 0 ? (
              <tr>
                <td colSpan="7" style={{ textAlign: 'center', padding: '40px 16px', color: '#71717A' }}>
                  No audit log entries matching this search or filter.
                </td>
              </tr>
            ) : (
              filtered.map((log) => (
                <tr key={log.id}>
                  <td style={{ whiteSpace: 'nowrap', color: '#64748B', fontSize: '0.78rem' }}>
                    {log.timestamp}
                  </td>

                  <td>
                    <span className={`p-badge ${getActionBadge(log.action)}`}>
                      <span className="p-badge-dot" /> {log.action}
                    </span>
                  </td>

                  <td style={{ fontWeight: 600, color: '#18181B' }}>
                    {log.section}
                  </td>

                  <td>
                    <span style={{ fontSize: '0.74rem', color: '#475569', fontFamily: 'monospace' }}>
                      {log.recordId}
                    </span>
                  </td>

                  <td style={{ maxWidth: '300px' }}>
                    <div style={{ color: '#18181B', fontSize: '0.82rem', fontWeight: 500, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                      {log.diff}
                    </div>
                  </td>

                  <td>
                    <div style={{ fontSize: '0.78rem', color: '#64748B' }}>
                      {log.actor}
                    </div>
                  </td>

                  <td style={{ textAlign: 'right' }}>
                    <button
                      onClick={() => setInspectingLog(log)}
                      className="p-btn p-btn-secondary p-btn-sm"
                      style={{ padding: '3px 8px', fontSize: '0.74rem' }}
                    >
                      <Eye size={12} /> Inspect
                    </button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* Inspect Diff Modal */}
      {inspectingLog && (
        <div className="p-modal-backdrop" onClick={() => setInspectingLog(null)}>
          <div className="p-modal" style={{ maxWidth: '520px', borderRadius: '16px' }} onClick={(e) => e.stopPropagation()}>
            <div className="p-modal-header" style={{ padding: '18px 22px' }}>
              <div>
                <h3 style={{ fontSize: '1rem', fontWeight: 600, color: '#18181B' }}>Operation Diff Inspector</h3>
                <p style={{ fontSize: '0.76rem', color: '#71717A', marginTop: '2px' }}>
                  Log entry <span style={{ fontFamily: 'monospace' }}>#{inspectingLog.id}</span>
                </p>
              </div>
              <button onClick={() => setInspectingLog(null)} className="p-btn p-btn-secondary p-btn-sm">
                <X size={13} />
              </button>
            </div>

            <div className="p-modal-body" style={{ display: 'flex', flexDirection: 'column', gap: '14px', padding: '20px 22px' }}>
              {/* Metadata Grid */}
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px', background: '#F8FAFC', padding: '14px', borderRadius: '12px', border: '1px solid rgba(226, 232, 240, 0.8)', fontSize: '0.8rem' }}>
                <div><span style={{ color: '#71717A' }}>Timestamp:</span> <div style={{ fontWeight: 600, color: '#18181B', marginTop: '1px' }}>{inspectingLog.timestamp}</div></div>
                <div><span style={{ color: '#71717A' }}>Action:</span> <div style={{ fontWeight: 600, color: '#18181B', marginTop: '1px' }}>{inspectingLog.action}</div></div>
                <div><span style={{ color: '#71717A' }}>Section:</span> <div style={{ fontWeight: 600, color: '#18181B', marginTop: '1px' }}>{inspectingLog.section}</div></div>
                <div><span style={{ color: '#71717A' }}>Record ID:</span> <div style={{ fontWeight: 600, color: '#18181B', marginTop: '1px', fontFamily: 'monospace' }}>{inspectingLog.recordId}</div></div>
              </div>

              <div>
                <label className="p-label" style={{ marginBottom: '6px' }}>Authorized Actor</label>
                <div style={{ padding: '10px 14px', borderRadius: '10px', background: '#FFFFFF', border: '1px solid #E2E8F0', fontSize: '0.82rem', color: '#18181B' }}>
                  {inspectingLog.actor}
                </div>
              </div>

              <div>
                <label className="p-label" style={{ marginBottom: '6px' }}>Change Summary</label>
                <div style={{ padding: '14px', background: '#F8FAFC', color: '#18181B', fontSize: '0.78rem', lineHeight: 1.5, fontFamily: 'monospace', borderRadius: '12px', border: '1px solid #E2E8F0' }}>
                  {inspectingLog.diff}
                </div>
              </div>
            </div>

            <div className="p-modal-footer" style={{ padding: '14px 22px' }}>
              <button onClick={() => setInspectingLog(null)} className="p-btn p-btn-primary">
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
