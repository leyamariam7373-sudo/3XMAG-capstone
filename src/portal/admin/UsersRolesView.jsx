import React, { useState } from 'react';
import { usePortalMockState } from '../../context/PortalMockStateContext';
import { 
  ShieldCheck, 
  UserPlus, 
  X, 
  KeyRound,
  Lock,
  CheckCircle2
} from 'lucide-react';

export default function UsersRolesView() {
  const { adminUsers, updateAdminUserRole, toggleAdminUserActive } = usePortalMockState();

  const [invitingAdmin, setInvitingAdmin] = useState(false);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [role, setRole] = useState('project_manager');
  const [toastMsg, setToastMsg] = useState('');

  const showToast = (msg) => {
    setToastMsg(msg);
    setTimeout(() => setToastMsg(''), 4000);
  };

  const handleAddAdmin = (e) => {
    e.preventDefault();
    const newUser = {
      id: 'u_' + Date.now(),
      name,
      email,
      role,
      active: true,
      lastLogin: 'Never (Invited)',
    };
    adminUsers.push(newUser);
    setInvitingAdmin(false);
    setName('');
    setEmail('');
    showToast(`Staff access granted to ${email} with role [${role.replace('_', ' ')}]`);
  };

  const roleBadge = (r) => {
    switch (r) {
      case 'super_admin': return 'p-badge-green';
      case 'project_manager': return 'p-badge-quoted';
      case 'editor': return 'p-badge-quoted';
      default: return 'p-badge-gray';
    }
  };

  return (
    <div>
      {/* Header */}
      <div className="portal-page-header">
        <div>
          <h1>Staff Users &amp; Permissions</h1>
          <p className="portal-page-subtitle">
            Super Admin Access: Manage staff accounts, permission tiers, and role assignments
          </p>
        </div>

        <button onClick={() => setInvitingAdmin(true)} className="p-btn p-btn-primary">
          <UserPlus size={14} /> Add Team Member
        </button>
      </div>

      {toastMsg && (
        <div style={{ background: '#ECFDF5', border: '1px solid #A7F3D0', color: '#047857', padding: '10px 16px', borderRadius: '8px', marginBottom: '14px', fontSize: '0.82rem', display: 'flex', alignItems: 'center', gap: '8px', boxShadow: '0 1px 2px rgba(0,0,0,0.03)' }}>
          <CheckCircle2 size={15} color="#059669" /> {toastMsg}
        </div>
      )}

      {/* Role Definitions Information Box */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '14px', marginBottom: '20px' }}>
        <div className="p-card" style={{ padding: '14px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontWeight: 700, color: '#000000', marginBottom: '4px', fontSize: '0.84rem' }}>
            <KeyRound size={15} /> Super Admin
          </div>
          <p style={{ fontSize: '0.78rem', color: '#52525B', margin: 0, lineHeight: 1.45 }}>
            Full system control. Access to Users &amp; Roles, immutable Audit Logs, database operations, and all client/content features.
          </p>
        </div>

        <div className="p-card" style={{ padding: '14px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontWeight: 700, color: '#000000', marginBottom: '4px', fontSize: '0.84rem' }}>
            <ShieldCheck size={15} /> Project Manager
          </div>
          <p style={{ fontSize: '0.78rem', color: '#52525B', margin: 0, lineHeight: 1.45 }}>
            Manage Inquiries, Projects, Map telemetry, and Client Accounts. Restricted from Users &amp; Roles and Audit Log.
          </p>
        </div>

        <div className="p-card" style={{ padding: '14px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontWeight: 700, color: '#000000', marginBottom: '4px', fontSize: '0.84rem' }}>
            <Lock size={15} /> Website Editor
          </div>
          <p style={{ fontSize: '0.78rem', color: '#52525B', margin: 0, lineHeight: 1.45 }}>
            Restricted CMS access only: Draft, edit, and publish website copy, image library assets, case studies, and SEO tags.
          </p>
        </div>
      </div>

      {/* Staff Table */}
      <div className="p-table-wrap">
        <table className="p-table">
          <thead>
            <tr>
              <th>Staff Member</th>
              <th>Assigned Role</th>
              <th>Status</th>
              <th>Last Active</th>
              <th style={{ textAlign: 'right' }}>Actions</th>
            </tr>
          </thead>
          <tbody>
            {adminUsers.map((u) => {
              const isPablo = u.email === 'pablo@3xmag.ca';
              return (
                <tr key={u.id}>
                  <td>
                    <div style={{ fontWeight: 700, color: '#000000', fontSize: '0.86rem' }}>{u.name}</div>
                    <div style={{ fontSize: '0.74rem', color: '#71717A', fontFamily: 'monospace' }}>{u.email}</div>
                  </td>

                  <td>
                    <select
                      value={u.role}
                      disabled={isPablo}
                      onChange={(e) => {
                        updateAdminUserRole(u.id, e.target.value);
                        showToast(`Role updated for ${u.name}`);
                      }}
                      className={`p-badge ${roleBadge(u.role)}`}
                      style={{ cursor: isPablo ? 'not-allowed' : 'pointer', fontWeight: 600, padding: '3px 8px', fontSize: '0.72rem' }}
                    >
                      <option value="super_admin">Super Admin</option>
                      <option value="project_manager">Project Manager</option>
                      <option value="editor">Website Editor</option>
                    </select>
                  </td>

                  <td>
                    <span className={`p-badge ${u.active ? 'p-badge-green' : 'p-badge-gray'}`}>
                      {u.active ? 'ACTIVE' : 'DEACTIVATED'}
                    </span>
                  </td>

                  <td style={{ fontSize: '0.74rem', color: '#71717A', fontFamily: 'monospace' }}>
                    {u.lastLogin}
                  </td>

                  <td style={{ textAlign: 'right' }}>
                    {!isPablo && (
                      <button
                        onClick={() => {
                          toggleAdminUserActive(u.id);
                          showToast(`User status toggled for ${u.name}`);
                        }}
                        className={`p-btn p-btn-sm ${u.active ? 'p-btn-secondary' : 'p-btn-primary'}`}
                        style={{ fontSize: '0.72rem' }}
                      >
                        {u.active ? 'Deactivate' : 'Reactivate'}
                      </button>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* Add Staff Modal */}
      {invitingAdmin && (
        <div className="p-modal-backdrop" onClick={() => setInvitingAdmin(false)}>
          <div className="p-modal" style={{ maxWidth: '440px' }} onClick={(e) => e.stopPropagation()}>
            <div className="p-modal-header">
              <h3 style={{ fontSize: '0.98rem', fontWeight: 700 }}>Add Team Member</h3>
              <button onClick={() => setInvitingAdmin(false)} className="p-btn p-btn-secondary p-btn-sm">
                <X size={13} />
              </button>
            </div>
            <form onSubmit={handleAddAdmin}>
              <div className="p-modal-body" style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                <div>
                  <label className="p-label">Full Name</label>
                  <input
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="e.g. Elena Rostova"
                    className="p-input"
                  />
                </div>
                <div>
                  <label className="p-label">Company Email</label>
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="staff@3xmag.ca"
                    className="p-input"
                  />
                </div>
                <div>
                  <label className="p-label">Assigned Role</label>
                  <select
                    value={role}
                    onChange={(e) => setRole(e.target.value)}
                    className="p-select"
                  >
                    <option value="project_manager">Project Manager</option>
                    <option value="editor">Website Editor (CMS)</option>
                    <option value="super_admin">Super Admin</option>
                  </select>
                </div>
              </div>
              <div className="p-modal-footer">
                <button type="button" onClick={() => setInvitingAdmin(false)} className="p-btn p-btn-secondary">
                  Cancel
                </button>
                <button type="submit" className="p-btn p-btn-primary">
                  <UserPlus size={13} /> Send Access Invite
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
