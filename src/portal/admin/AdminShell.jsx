import React, { useRef, useState } from 'react';
import { LayoutDashboard, Map as MapIcon, Globe, ArrowLeft, Menu, X, ChevronRight, LogOut } from 'lucide-react';
import '../portalStyles.css';

const NAV_ITEMS = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'map', label: 'Map & Case Studies', icon: MapIcon },
  { id: 'content', label: 'Website Content', icon: Globe },
];

export default function AdminShell({ currentTab, onSelectTab, onNavigateHome, userEmail, onSignOut, children }) {
  // The menu stays out of the way. Hovering the button shows it; a click keeps it open until a page is picked or the
  // page is clicked.
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [hovering, setHovering] = useState(false);
  const leaveTimer = useRef(null);
  const hoverOn = () => { clearTimeout(leaveTimer.current); setHovering(true); };
  const hoverOff = () => { clearTimeout(leaveTimer.current); leaveTimer.current = setTimeout(() => setHovering(false), 250); };
  const menuShown = mobileMenuOpen || hovering;
  const currentTabObj = NAV_ITEMS.find((i) => i.id === currentTab) || NAV_ITEMS[0];

  return (
    <div className="portal-root">
      <header className="portal-topbar">
        <div style={{ display: 'flex', alignItems: 'center', gap: '14px' }}>
          <button
            className="p-btn p-btn-secondary p-btn-sm"
            style={{ display: 'inline-flex' }}
            onClick={() => { setMobileMenuOpen(!mobileMenuOpen); setHovering(false); }}
            onMouseEnter={hoverOn}
            onMouseLeave={hoverOff}
            aria-expanded={menuShown}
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
        {mobileMenuOpen && <div className="portal-sidebar-backdrop" onClick={() => setMobileMenuOpen(false)} />}
        <aside className={`portal-sidebar ${menuShown ? 'open' : ''}`} onMouseEnter={hoverOn} onMouseLeave={hoverOff}>
          <div>
            <nav className="portal-sidebar-nav">
              {NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                const isActive = currentTab === item.id;
                return (
                  <button
                    key={item.id}
                    onClick={() => { onSelectTab(item.id); setMobileMenuOpen(false); setHovering(false); }}
                    className={`portal-nav-item${isActive ? ' active' : ''}`}
                  >
                    <Icon size={14} />
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </nav>
          </div>

        </aside>

        <main className="portal-main-content">{children}</main>
      </div>
    </div>
  );
}
