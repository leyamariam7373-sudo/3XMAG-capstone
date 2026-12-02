import React, { useEffect, useRef, useState } from 'react';
import { LayoutDashboard, Map as MapIcon, Globe, ArrowLeft, Menu, X, LogOut, ChevronDown } from 'lucide-react';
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

  // the account menu: the signed-in email and Sign out, tucked away until it is wanted
  const [accountOpen, setAccountOpen] = useState(false);
  const accountRef = useRef(null);
  useEffect(() => {
    if (!accountOpen) return undefined;
    const away = (e) => { if (!accountRef.current?.contains(e.target)) setAccountOpen(false); };
    const esc = (e) => { if (e.key === 'Escape') setAccountOpen(false); };
    document.addEventListener('mousedown', away);
    document.addEventListener('keydown', esc);
    return () => { document.removeEventListener('mousedown', away); document.removeEventListener('keydown', esc); };
  }, [accountOpen]);
  const initial = (userEmail || '?').trim().charAt(0).toUpperCase();
  const currentTabObj = NAV_ITEMS.find((i) => i.id === currentTab) || NAV_ITEMS[0];

  return (
    <div className="portal-root">
      <header className="portal-topbar">
        <div className="portal-topbar-left">
          <button
            type="button"
            className="portal-icon-btn"
            onClick={() => { setMobileMenuOpen(!mobileMenuOpen); setHovering(false); }}
            onMouseEnter={hoverOn}
            onMouseLeave={hoverOff}
            aria-expanded={menuShown}
            aria-label="Menu"
            title="Menu"
          >
            {mobileMenuOpen ? <X size={16} /> : <Menu size={16} />}
          </button>
          <span className="portal-brand-badge">3XMAG</span>
          <span className="portal-crumb"><span>Admin</span><span aria-hidden="true">/</span><strong>{currentTabObj.label}</strong></span>
        </div>

        <div className="portal-topbar-actions">
          <button type="button" onClick={onNavigateHome} className="portal-topbar-link" title="Return to the 3XMAG website">
            <ArrowLeft size={14} /> <span>Back to website</span>
          </button>
          <div className="portal-account" ref={accountRef}>
            <button type="button" className="portal-avatar" aria-haspopup="menu" aria-expanded={accountOpen} onClick={() => setAccountOpen(!accountOpen)} title={userEmail || 'Account'}>
              <span>{initial}</span><ChevronDown size={12} aria-hidden="true" />
            </button>
            {accountOpen && (
              <div className="portal-account-menu" role="menu">
                {userEmail && <div className="portal-account-email">Signed in as<strong>{userEmail}</strong></div>}
                {onSignOut && <button type="button" role="menuitem" onClick={() => { setAccountOpen(false); onSignOut(); }}><LogOut size={14} /> Sign out</button>}
              </div>
            )}
          </div>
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
