import React, { useState } from 'react';
import { usePortalMockState } from '../../context/PortalMockStateContext';
import { 
  LayoutDashboard, 
  Inbox, 
  FolderKanban, 
  Map as MapIcon, 
  Globe, 
  Users, 
  ShieldCheck, 
  ScrollText, 
  ArrowLeft,
  Menu,
  X,
  UserCheck,
  ChevronRight,
  ChartNoAxesCombined
} from 'lucide-react';
import '../portalStyles.css';

export default function AdminShell({ currentTab, onSelectTab, onNavigateHome, children }) {
  const { activeAdminRole, setActiveAdminRole, inquiries, projects } = usePortalMockState();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const navItems = [
    { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard, roles: ['super_admin', 'project_manager', 'editor'] },
    { id: 'analytics', label: 'Analytics', icon: ChartNoAxesCombined, roles: ['super_admin', 'project_manager', 'editor'] },
    { id: 'inquiries', label: 'Inquiries', icon: Inbox, roles: ['super_admin', 'project_manager'], badge: inquiries.filter(i => i.status === 'New').length },
    { id: 'projects', label: 'Projects', icon: FolderKanban, roles: ['super_admin', 'project_manager'], badge: projects.filter(p => p.status === 'active').length },
    { id: 'map', label: 'Map Operations', icon: MapIcon, roles: ['super_admin', 'project_manager'] },
    { id: 'content', label: 'Website Content', icon: Globe, roles: ['super_admin', 'editor'] },
    { id: 'clients', label: 'Clients', icon: Users, roles: ['super_admin', 'project_manager'] },
    { id: 'users', label: 'Users & Roles', icon: UserCheck, roles: ['super_admin'] },
    { id: 'audit', label: 'Audit Log', icon: ScrollText, roles: ['super_admin'] },
  ];

  const currentTabObj = navItems.find(i => i.id === currentTab) || navItems[0];
  const visibleNav = navItems.filter(item => item.roles.includes(activeAdminRole));

  return (
    <div className="portal-root">
      {/* Top Header Bar */}
      <header className="portal-topbar">
        <div style={{ display: 'flex', alignItems: 'center', gap: '14px' }}>
          <button 
            className="p-btn p-btn-secondary p-btn-sm" 
            style={{ display: 'inline-flex' }}
            onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
            title="Toggle Menu"
          >
            {mobileMenuOpen ? <X size={14} /> : <Menu size={14} />}
          </button>
          
          <div className="portal-brand-block">
            <span className="portal-brand-badge">3XMAG</span>
            <span className="portal-brand-title">Admin Portal</span>
          </div>

          <div className="portal-breadcrumb" style={{ display: 'none', md: 'flex', alignItems: 'center', gap: '6px', fontSize: '0.8rem', color: '#71717A' }}>
            <span>Admin</span>
            <ChevronRight size={12} color="#A1A1AA" />
            <span style={{ fontWeight: 600, color: '#000000' }}>{currentTabObj.label}</span>
          </div>
        </div>

        <div className="portal-topbar-actions">
          {/* Interactive Role Simulator Dropdown */}
          <div style={{ display: 'flex', alignItems: 'center', gap: '6px', background: '#FAFAFA', padding: '3px 8px', border: '1px solid #D4D4D8' }}>
            <span style={{ fontSize: '0.74rem', fontWeight: 600, color: '#000000', display: 'flex', alignItems: 'center', gap: '5px' }}>
              <ShieldCheck size={13} color="#000000" /> Role:
            </span>
            <select
              value={activeAdminRole}
              onChange={(e) => {
                const newRole = e.target.value;
                setActiveAdminRole(newRole);
                const allowed = navItems.filter(item => item.roles.includes(newRole)).map(i => i.id);
                if (!allowed.includes(currentTab)) {
                  onSelectTab('dashboard');
                }
              }}
              style={{
                background: '#FFFFFF',
                border: '1px solid #D4D4D8',
                fontSize: '0.76rem',
                fontWeight: 600,
                padding: '2px 6px',
                cursor: 'pointer',
                color: '#000000',
                outline: 'none'
              }}
            >
              <option value="super_admin">Super Admin</option>
              <option value="project_manager">Project Manager</option>
              <option value="editor">Editor (CMS Only)</option>
            </select>
          </div>

          {/* User Email Pill */}
          <div style={{ fontSize: '0.78rem', color: '#71717A', display: 'none', lg: 'block' }}>
            <span style={{ fontWeight: 600, color: '#000000' }}>
              {activeAdminRole === 'super_admin' ? 'Pablo Arzate' : activeAdminRole === 'project_manager' ? 'Marcus Vance' : 'Claire Beauchamp'}
            </span>
          </div>

          {/* Quick Action: Back to Public Website */}
          <button 
            onClick={onNavigateHome}
            className="p-btn p-btn-secondary p-btn-sm"
            title="Return to 3XMAG Public Website"
          >
            <ArrowLeft size={13} /> Back to Website
          </button>
        </div>
      </header>

      {/* Main Layout Container */}
      <div className="portal-shell-body">
        {/* Sidebar Navigation */}
        <aside className={`portal-sidebar ${mobileMenuOpen ? 'open' : ''}`}>
          <div>
            <div style={{ fontSize: '0.68rem', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.06em', color: '#71717A', padding: '6px 10px 8px', fontFamily: 'monospace' }}>
              Navigation
            </div>

            <nav className="portal-sidebar-nav">
              {visibleNav.map((item) => {
                const Icon = item.icon;
                const isActive = currentTab === item.id;
                return (
                  <button
                    key={item.id}
                    onClick={() => {
                      onSelectTab(item.id);
                      setMobileMenuOpen(false);
                    }}
                    className={`w-full flex items-center gap-2.5 px-3 py-2 text-sm font-medium rounded-lg transition-colors portal-nav-item ${
                      isActive
                        ? 'active bg-zinc-900 text-white shadow-xs'
                        : 'text-zinc-600 hover:text-zinc-900 hover:bg-zinc-100'
                    }`}
                    title={item.id === 'analytics' ? 'Open Operations Analytics' : undefined}
                  >
                    <Icon size={16} className="flex-shrink-0" />
                    <span>{item.label}</span>
                    {item.badge !== undefined && item.badge > 0 && (
                      <span className={`p-badge ${isActive ? 'p-badge-quoted' : 'p-badge-green'}`} style={{ marginLeft: 'auto', padding: '1px 5px', fontSize: '0.64rem' }}>
                        {item.badge}
                      </span>
                    )}
                  </button>
                );
              })}
            </nav>
          </div>

          <div style={{ marginTop: 'auto', paddingTop: '10px', borderTop: '1px solid #E4E4E7' }}>
            <div style={{ padding: '7px 9px', background: '#FAFAFA', border: '1px solid #E4E4E7', borderRadius: '8px', fontSize: '0.72rem', color: '#71717A' }}>
              <div style={{ fontWeight: 700, color: '#000000', fontSize: '0.75rem' }}>3XMAG Operations</div>
              <div style={{ fontSize: '0.68rem', color: '#71717A' }}>Autonomous UAV Survey</div>
            </div>
          </div>
        </aside>

        {/* Main Content Area */}
        <main className="portal-main-content">
          {children}
        </main>
      </div>
    </div>
  );
}
