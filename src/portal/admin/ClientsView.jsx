import React, { useState } from 'react';
import { usePortalMockState } from '../../context/PortalMockStateContext';
import ClientManagementDrawer from './ClientManagementDrawer';
import { 
  Mail, 
  Send, 
  X, 
  Building, 
  Key,
  Search,
  CheckCircle2,
  Edit3,
  Layers,
  FileText,
  UserCheck,
  UserX,
  Trash2,
  AlertTriangle,
  ShieldCheck,
  FolderKanban
} from 'lucide-react';

export default function ClientsView() {
  const { 
    projects = [], 
    clients = [], 
    clientFiles = [], 
    updateClient, 
    removeClient,
    addClient,
    addClientFile,
    updateClientFile,
    deleteClientFile
  } = usePortalMockState();

  const [searchTerm, setSearchTerm] = useState('');
  const [statusTab, setStatusTab] = useState('active'); // 'active' | 'deactivated' | 'all'
  const [selectedClientForDrawer, setSelectedClientForDrawer] = useState(null);
  const [clientToRemove, setClientToRemove] = useState(null);

  const [invitingModal, setInvitingModal] = useState(false);
  const [inviteEmail, setInviteEmail] = useState('');
  const [inviteName, setInviteName] = useState('');
  const [inviteOrg, setInviteOrg] = useState('');
  const [inviteProjectId, setInviteProjectId] = useState('p1');
  const [toastMsg, setToastMsg] = useState('');

  const showToast = (msg) => {
    setToastMsg(msg);
    setTimeout(() => setToastMsg(''), 4000);
  };

  const handleSendInvite = (e) => {
    e.preventDefault();
    addClient({
      name: inviteName,
      email: inviteEmail,
      organization: inviteOrg,
      assignedProjectIds: [inviteProjectId],
      status: 'active',
      lastLogin: 'Never (Invited)',
    });
    setInvitingModal(false);
    setInviteEmail('');
    setInviteName('');
    setInviteOrg('');
    showToast(`Access invitation dispatched to ${inviteEmail}`);
  };

  // Status Counts
  const activeCount = clients.filter(c => c.status === 'active').length;
  const deactivatedCount = clients.filter(c => c.status === 'deactivated' || c.status === 'disabled').length;
  const totalCount = clients.length;

  // Filter Logic: tab + search
  const filtered = clients.filter(c => {
    // 1. Status Tab filter
    const isDeactivated = c.status === 'deactivated' || c.status === 'disabled';
    if (statusTab === 'active' && isDeactivated) return false;
    if (statusTab === 'deactivated' && !isDeactivated) return false;

    // 2. Search text filter
    const q = searchTerm.toLowerCase();
    return (
      (c.name || '').toLowerCase().includes(q) ||
      (c.organization || '').toLowerCase().includes(q) ||
      (c.email || '').toLowerCase().includes(q)
    );
  });

  const handleConfirmRemoval = () => {
    if (!clientToRemove) return;
    const targetName = clientToRemove.name;
    removeClient(clientToRemove.id);
    setClientToRemove(null);
    if (selectedClientForDrawer?.id === clientToRemove.id) {
      setSelectedClientForDrawer(null);
    }
    showToast(`Revoked client portal access for ${targetName}. All projects remain safely preserved in your directory.`);
  };

  return (
    <div>
      {/* Header */}
      <div className="portal-page-header">
        <div>
          <h1>Client Accounts &amp; Access</h1>
          <p className="portal-page-subtitle">
            Manage client portal accounts, assign project deliverable scopes, and issue encrypted login links
          </p>
        </div>

        <button onClick={() => setInvitingModal(true)} className="p-btn p-btn-primary">
          <Mail size={14} /> Invite New Client
        </button>
      </div>

      {toastMsg && (
        <div style={{ background: '#ECFDF5', border: '1px solid #A7F3D0', color: '#047857', padding: '10px 16px', borderRadius: '8px', marginBottom: '14px', fontSize: '0.82rem', display: 'flex', alignItems: 'center', gap: '8px', boxShadow: '0 1px 2px rgba(0,0,0,0.03)' }}>
          <CheckCircle2 size={15} color="#059669" /> {toastMsg}
        </div>
      )}

      {/* Filter Tabs & Search Bar */}
      <div className="p-card" style={{ marginBottom: '14px', padding: '12px 14px' }}>
        <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: '12px' }}>
          {/* Status Tabs */}
          <div style={{ display: 'inline-flex', background: '#F4F4F5', padding: '3px', borderRadius: '8px', gap: '4px' }}>
            <button
              type="button"
              onClick={() => setStatusTab('active')}
              style={{
                border: 'none',
                background: statusTab === 'active' ? '#FFFFFF' : 'transparent',
                color: statusTab === 'active' ? '#18181B' : '#71717A',
                fontWeight: statusTab === 'active' ? 600 : 500,
                fontSize: '0.78rem',
                padding: '5px 12px',
                borderRadius: '6px',
                cursor: 'pointer',
                boxShadow: statusTab === 'active' ? '0 1px 2px rgba(0,0,0,0.06)' : 'none',
                display: 'inline-flex',
                alignItems: 'center',
                gap: '6px',
                transition: 'all 0.15s ease'
              }}
            >
              <span>Active Clients</span>
              <span style={{ 
                background: statusTab === 'active' ? '#E4E4E7' : '#E4E4E7', 
                fontSize: '0.68rem', 
                padding: '1px 6px', 
                borderRadius: '9999px',
                color: '#18181B'
              }}>
                {activeCount}
              </span>
            </button>

            <button
              type="button"
              onClick={() => setStatusTab('deactivated')}
              style={{
                border: 'none',
                background: statusTab === 'deactivated' ? '#FFFFFF' : 'transparent',
                color: statusTab === 'deactivated' ? '#18181B' : '#71717A',
                fontWeight: statusTab === 'deactivated' ? 600 : 500,
                fontSize: '0.78rem',
                padding: '5px 12px',
                borderRadius: '6px',
                cursor: 'pointer',
                boxShadow: statusTab === 'deactivated' ? '0 1px 2px rgba(0,0,0,0.06)' : 'none',
                display: 'inline-flex',
                alignItems: 'center',
                gap: '6px',
                transition: 'all 0.15s ease'
              }}
            >
              <span>Deactivated</span>
              <span style={{ 
                background: '#E4E4E7', 
                fontSize: '0.68rem', 
                padding: '1px 6px', 
                borderRadius: '9999px',
                color: '#71717A'
              }}>
                {deactivatedCount}
              </span>
            </button>

            <button
              type="button"
              onClick={() => setStatusTab('all')}
              style={{
                border: 'none',
                background: statusTab === 'all' ? '#FFFFFF' : 'transparent',
                color: statusTab === 'all' ? '#18181B' : '#71717A',
                fontWeight: statusTab === 'all' ? 600 : 500,
                fontSize: '0.78rem',
                padding: '5px 12px',
                borderRadius: '6px',
                cursor: 'pointer',
                boxShadow: statusTab === 'all' ? '0 1px 2px rgba(0,0,0,0.06)' : 'none',
                display: 'inline-flex',
                alignItems: 'center',
                gap: '6px',
                transition: 'all 0.15s ease'
              }}
            >
              <span>All</span>
              <span style={{ 
                background: '#E4E4E7', 
                fontSize: '0.68rem', 
                padding: '1px 6px', 
                borderRadius: '9999px',
                color: '#71717A'
              }}>
                {totalCount}
              </span>
            </button>
          </div>

          {/* Search Input */}
          <div style={{ position: 'relative', width: '320px', maxWidth: '100%' }}>
            <Search size={14} style={{ position: 'absolute', left: '10px', top: '10px', color: '#71717A' }} />
            <input
              type="text"
              placeholder="Search clients by name, organization, or email..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="p-input"
              style={{ paddingLeft: '32px' }}
            />
          </div>
        </div>
      </div>

      {/* Clients Table */}
      <div className="p-table-wrap">
        <table className="p-table">
          <thead>
            <tr>
              <th>Client Contact</th>
              <th>Organization</th>
              <th>Assigned Scopes</th>
              <th>Status</th>
              <th>Last Active</th>
              <th style={{ textAlign: 'right' }}>Actions</th>
            </tr>
          </thead>
          <tbody>
            {filtered.length === 0 ? (
              <tr>
                <td colSpan="6" style={{ textAlign: 'center', padding: '36px 16px', color: '#71717A' }}>
                  {statusTab === 'deactivated' 
                    ? 'No deactivated client accounts.' 
                    : statusTab === 'active' 
                      ? 'No active client accounts match your search.'
                      : 'No clients match this search.'}
                </td>
              </tr>
            ) : (
              filtered.map((c) => {
                const assigned = projects.filter(p => c.assignedProjectIds?.includes(p.id) || (p.client_ids && p.client_ids.includes(c.id)));
                const isDeactivated = c.status === 'deactivated' || c.status === 'disabled';

                return (
                  <tr 
                    key={c.id}
                    onClick={() => setSelectedClientForDrawer(c)}
                    style={{ cursor: 'pointer' }}
                    className="hover:bg-zinc-50"
                  >
                    <td>
                      <div style={{ fontWeight: 600, color: '#18181B', fontSize: '0.86rem' }}>{c.name}</div>
                      <div style={{ fontSize: '0.74rem', color: '#71717A', fontFamily: 'monospace' }}>{c.email}</div>
                    </td>

                    <td>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '0.82rem', color: '#18181B' }}>
                        <Building size={13} color="#71717A" /> {c.organization}
                      </div>
                      <div style={{ fontSize: '0.7rem', color: '#64748B' }}>{c.sector || 'Commercial Exploration'}</div>
                    </td>

                    <td>
                      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '5px' }}>
                        {assigned.length === 0 ? (
                          <span style={{ fontSize: '0.74rem', color: '#9CA3AF' }}>No scopes assigned</span>
                        ) : (
                          assigned.map((p) => (
                            <span key={p.id} className="p-badge p-badge-quoted" style={{ fontSize: '0.68rem' }}>
                              {p.title}
                            </span>
                          ))
                        )}
                      </div>
                    </td>

                    <td>
                      <span className={`p-badge ${!isDeactivated ? 'p-badge-green' : 'p-badge-gray'}`} style={{ fontSize: '0.68rem' }}>
                        {!isDeactivated ? 'ACTIVE' : 'DEACTIVATED'}
                      </span>
                    </td>

                    <td style={{ fontSize: '0.74rem', color: '#71717A', fontFamily: 'monospace' }}>
                      {c.lastLogin}
                    </td>

                    <td style={{ textAlign: 'right' }}>
                      <div style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }} onClick={(e) => e.stopPropagation()}>
                        {/* Quick Deactivate / Reactivate Action */}
                        {!isDeactivated ? (
                          <button 
                            type="button"
                            onClick={() => {
                              updateClient(c.id, { status: 'deactivated' });
                              showToast(`Deactivated portal access for ${c.name}`);
                            }}
                            className="p-btn p-btn-secondary p-btn-sm"
                            title="Deactivate Client Portal Access"
                            style={{ fontSize: '0.72rem', color: '#71717A' }}
                          >
                            <UserX size={12} /> Deactivate
                          </button>
                        ) : (
                          <button 
                            type="button"
                            onClick={() => {
                              updateClient(c.id, { status: 'active' });
                              showToast(`Reactivated portal access for ${c.name}`);
                            }}
                            className="p-btn p-btn-secondary p-btn-sm"
                            title="Reactivate Client Portal Access"
                            style={{ fontSize: '0.72rem', color: '#047857', borderColor: '#A7F3D0', backgroundColor: '#ECFDF5' }}
                          >
                            <UserCheck size={12} /> Reactivate
                          </button>
                        )}

                        <button 
                          type="button"
                          onClick={() => setSelectedClientForDrawer(c)}
                          className="p-btn p-btn-secondary p-btn-sm"
                          title="Manage Profile & Files"
                          style={{ fontSize: '0.72rem' }}
                        >
                          <Edit3 size={12} /> Edit
                        </button>

                        <button 
                          type="button"
                          onClick={() => showToast(`Magic sign-in link dispatched to ${c.email}`)}
                          className="p-btn p-btn-secondary p-btn-sm"
                          title="Resend Invite / Password Link"
                          style={{ fontSize: '0.72rem' }}
                        >
                          <Key size={12} />
                        </button>

                        <button 
                          type="button"
                          onClick={() => setClientToRemove(c)}
                          className="p-btn p-btn-secondary p-btn-sm"
                          title="Revoke & Remove Client Account"
                          style={{ fontSize: '0.72rem', color: '#DC2626' }}
                        >
                          <Trash2 size={12} />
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

      {/* Admin Client Management Drawer / Modal */}
      {selectedClientForDrawer && (
        <ClientManagementDrawer
          isOpen={Boolean(selectedClientForDrawer)}
          onClose={() => setSelectedClientForDrawer(null)}
          client={clients.find(c => c.id === selectedClientForDrawer.id) || selectedClientForDrawer}
          projects={projects}
          clientFiles={clientFiles}
          onUpdateClient={updateClient}
          onRemoveClient={(clientId) => {
            const target = clients.find(c => c.id === clientId) || selectedClientForDrawer;
            setSelectedClientForDrawer(null);
            setClientToRemove(target);
          }}
          onAddClientFile={addClientFile}
          onUpdateClientFile={updateClientFile}
          onDeleteClientFile={deleteClientFile}
          onShowToast={showToast}
        />
      )}

      {/* Safety Confirmation Modal: Revoke Client Portal Access */}
      {clientToRemove && (
        <div 
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs"
          style={{ position: 'fixed', inset: 0, zIndex: 100000, display: 'flex', alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(0,0,0,0.5)', backdropFilter: 'blur(2px)' }}
          onClick={() => setClientToRemove(null)}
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
                  Revoke Client Portal Access
                </h3>
                <p style={{ fontSize: '0.82rem', color: '#71717A', margin: 0 }}>
                  Client: <strong style={{ color: '#18181B' }}>{clientToRemove.name}</strong> ({clientToRemove.organization})
                </p>
              </div>
            </div>

            {/* Reassurance Callout Box */}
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
                <span>Projects and Map Data are Preserved</span>
              </div>
              <div>
                All associated projects will <strong>REMAIN SAFE</strong> in your Projects Directory and on the Map as portfolio examples. This action only revokes portal sign-in credentials and unlinks client contact data.
              </div>
            </div>

            {/* List Associated Projects */}
            {(() => {
              const assigned = projects.filter(p => clientToRemove.assignedProjectIds?.includes(p.id) || (p.client_ids && p.client_ids.includes(clientToRemove.id)));
              if (assigned.length === 0) return null;
              return (
                <div style={{ marginBottom: '16px' }}>
                  <span style={{ fontSize: '0.74rem', fontWeight: 600, color: '#4B5563', textTransform: 'uppercase', letterSpacing: '0.03em', display: 'block', marginBottom: '6px' }}>
                    Associated Projects ({assigned.length}) — Will Remain Safe:
                  </span>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '4px', maxHeight: '100px', overflowY: 'auto', background: '#F8FAFC', border: '1px solid #E2E8F0', borderRadius: '8px', padding: '6px 10px' }}>
                    {assigned.map(p => (
                      <div key={p.id} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', fontSize: '0.75rem', color: '#18181B' }}>
                        <span>• {p.title}</span>
                        <span style={{ fontSize: '0.68rem', color: '#059669', fontWeight: 600 }}>Kept on Map / Directory</span>
                      </div>
                    ))}
                  </div>
                </div>
              );
            })()}

            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px', paddingTop: '4px' }}>
              <button
                type="button"
                onClick={() => setClientToRemove(null)}
                className="p-btn p-btn-secondary"
                style={{ fontSize: '0.8rem', padding: '7px 16px' }}
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirmRemoval}
                className="p-btn p-btn-primary"
                style={{ 
                  backgroundColor: '#DC2626', 
                  borderColor: '#DC2626', 
                  fontSize: '0.8rem', 
                  padding: '7px 16px',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '6px'
                }}
              >
                <Trash2 size={13} /> Remove Client Access
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Invite Client Modal */}
      {invitingModal && (
        <div className="p-modal-backdrop" onClick={() => setInvitingModal(false)}>
          <div className="p-modal" style={{ maxWidth: '460px' }} onClick={(e) => e.stopPropagation()}>
            <div className="p-modal-header">
              <h3 style={{ fontSize: '0.98rem', fontWeight: 700 }}>Invite Client to Portal</h3>
              <button onClick={() => setInvitingModal(false)} className="p-btn p-btn-secondary p-btn-sm">
                <X size={13} />
              </button>
            </div>

            <form onSubmit={handleSendInvite}>
              <div className="p-modal-body" style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                <div>
                  <label className="p-label">Client Full Name</label>
                  <input
                    type="text"
                    required
                    value={inviteName}
                    onChange={(e) => setInviteName(e.target.value)}
                    placeholder="e.g. Dr. Sarah Chen"
                    className="p-input"
                  />
                </div>

                <div>
                  <label className="p-label">Email Address</label>
                  <input
                    type="email"
                    required
                    value={inviteEmail}
                    onChange={(e) => setInviteEmail(e.target.value)}
                    placeholder="client@organization.ca"
                    className="p-input"
                  />
                </div>

                <div>
                  <label className="p-label">Organization / Mining Firm</label>
                  <input
                    type="text"
                    required
                    value={inviteOrg}
                    onChange={(e) => setInviteOrg(e.target.value)}
                    placeholder="Aurora Critical Minerals Inc."
                    className="p-input"
                  />
                </div>

                <div>
                  <label className="p-label">Assign Primary Project Scope</label>
                  <select
                    value={inviteProjectId}
                    onChange={(e) => setInviteProjectId(e.target.value)}
                    className="p-select"
                  >
                    {projects.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.title} ({p.location})
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="p-modal-footer">
                <button type="button" onClick={() => setInvitingModal(false)} className="p-btn p-btn-secondary">
                  Cancel
                </button>
                <button type="submit" className="p-btn p-btn-primary">
                  <Send size={13} /> Dispatch Invitation
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
