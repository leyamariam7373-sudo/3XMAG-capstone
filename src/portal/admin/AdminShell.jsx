import React, { useState } from 'react';
import { LayoutDashboard, Map as MapIcon, Globe, ArrowLeft, Menu, X, ChevronRight, LogOut, BookOpen } from 'lucide-react';
import '../portalStyles.css';

const NAV_ITEMS = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'map', label: 'Map Management', icon: MapIcon },
  { id: 'cases', label: 'Case Studies', icon: BookOpen },
  { id: 'content', label: 'Website Content', icon: Globe },
];

export default function AdminShell({ currentTab, onSelectTab, onNavigateHome, userEmail, onSignOut, children }) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const currentTabObj = NAV_ITEMS.find((i) => i.id === currentTab) || NAV_ITEMS[0];

  return (
    <div className="portal-root">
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
            <span className="portal-brand-title">Website Admin</span>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '0.8rem', color: '#71717A' }}>
            <span>Admin</span>
            <ChevronRight size={12} color="#A1A1AA" />
            <span style={{ fontWeight: 600, color: '#000000' }}>{currentTabObj.label}</span>
          </div>
        </div>

        <div className="portal-topbar-actions">
          {userEmail && <span style={{ fontSize: '0.76rem', color: '#71717A' }}>{userEmail}</span>}
          <button onClick={onNavigateHome} className="p-btn p-btn-secondary p-btn-sm" title="Return to 3XMAG Public Website">
            <ArrowLeft size={13} /> Back to Website
          </button>
          {onSignOut && (
            <button onClick={onSignOut} className="p-btn p-btn-secondary p-btn-sm" title="Sign out">
              <LogOut size={13} /> Sign out
            </button>
          )}
        </div>
      </header>

      <div className="portal-shell-body">
        <aside className={`portal-sidebar ${mobileMenuOpen ? 'open' : ''}`}>
          <div>
            <div style={{ fontSize: '0.68rem', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.06em', color: '#71717A', padding: '6px 10px 8px', fontFamily: 'monospace' }}>
              Navigation
            </div>
            <nav className="portal-sidebar-nav">
              {NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                const isActive = currentTab === item.id;
                return (
                  <button
                    key={item.id}
                    onClick={() => { onSelectTab(item.id); setMobileMenuOpen(false); }}
                    className={`w-full flex items-center gap-2.5 px-3 py-2 text-sm font-medium rounded-lg transition-colors portal-nav-item ${
                      isActive ? 'active bg-zinc-900 text-white shadow-xs' : 'text-zinc-600 hover:text-zinc-900 hover:bg-zinc-100'
                    }`}
                  >
                    <Icon size={16} className="flex-shrink-0" />
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </nav>
          </div>

          <div style={{ marginTop: 'auto', paddingTop: '10px', borderTop: '1px solid #E4E4E7' }}>
            <div style={{ padding: '7px 9px', background: '#FAFAFA', border: '1px solid #E4E4E7', borderRadius: '8px', fontSize: '0.72rem', color: '#71717A' }}>
              <div style={{ fontWeight: 700, color: '#000000', fontSize: '0.75rem' }}>Website Administration</div>
              <div style={{ fontSize: '0.68rem', color: '#71717A' }}>Contacts &amp; deals live in HubSpot</div>
            </div>
          </div>
        </aside>

        <main className="portal-main-content">{children}</main>
      </div>
    </div>
  );
}
