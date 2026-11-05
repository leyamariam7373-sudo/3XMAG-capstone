import React, { useState, useContext, useEffect } from 'react';
import { AppContext } from '../context/AppContext';
import { Menu, X, ChevronDown, Shield, Layers, HardHat, Compass, Target, Users, LogIn } from 'lucide-react';

export default function Navbar() {
  const { currentRoute, navigateTo } = useContext(AppContext);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [activeDropdown, setActiveDropdown] = useState(null);

  const clientPages = [
    { label: 'Mining & Critical Minerals',       route: 'client-mining',  icon: <HardHat className="nav-dropdown-icon" /> },
    { label: 'Defense / Military / Government',  route: 'client-defense', icon: <Shield  className="nav-dropdown-icon" /> },
    { label: 'Environmental & Infrastructure',   route: 'client-env',     icon: <Layers  className="nav-dropdown-icon" /> },
    { label: 'Special Collaboration Cases',      route: 'client-collab',  icon: <Compass className="nav-dropdown-icon" /> },
  ];



  const handleNavigate = (route) => {
    navigateTo(route);
    setMobileMenuOpen(false);
    setActiveDropdown(null);
  };

  const isActive = (key) => {
    if (key === 'industries')      return currentRoute.startsWith('client-') ? 'active' : '';
    if (key === 'methods')         return (currentRoute === 'methods' || currentRoute.startsWith('method-')) ? 'active' : '';
    if (key === 'about-dropdown')  return (currentRoute === 'about' || currentRoute === 'procedures') ? 'active' : '';
    return currentRoute === key ? 'active' : '';
  };

  return (
    <nav className="navbar">
      <div className="navbar-container">

        {/* Logo — left */}
        <div className="nav-logo" onClick={() => handleNavigate('home')}>
          <span className="logo-mark">3X</span>
          <span className="logo-name">MAG<span className="logo-sub"> technologies</span></span>
        </div>

        {/* Desktop Nav — centered */}
        <div className="nav-menu-desktop">

          <button onClick={() => handleNavigate('home')} className={`nav-link ${isActive('home')}`}>
            Home
          </button>

          <button onClick={() => handleNavigate('about')} className={`nav-link ${isActive('about')}`}>
            About
          </button>

          {/* Methods */}
          <button onClick={() => handleNavigate('methods')} className={`nav-link ${isActive('methods')}`}>
            Methods
          </button>

          {/* Industries Dropdown */}
          <div
            className="nav-dropdown-container"
            onMouseEnter={() => setActiveDropdown('industries')}
            onMouseLeave={() => setActiveDropdown(null)}
          >
            <button
              onClick={() => setActiveDropdown(activeDropdown === 'industries' ? null : 'industries')}
              className={`nav-link nav-dropdown-trigger ${isActive('industries')}`}
            >
              Industries <ChevronDown size={11} className={`chevron ${activeDropdown === 'industries' ? 'rotate' : ''}`} />
            </button>
            {activeDropdown === 'industries' && (
              <div className="nav-dropdown">
                {clientPages.map((p) => (
                  <button key={p.route} onClick={() => handleNavigate(p.route)} className={`dropdown-item ${isActive(p.route)}`}>
                    {p.icon}<span>{p.label}</span>
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Right Actions */}
        <div className="nav-actions">
          <div 
            className="nav-item has-dropdown"
            onMouseEnter={() => setActiveDropdown('portals')}
            onMouseLeave={() => setActiveDropdown(null)}
            style={{ position: 'relative' }}
          >
            <button
              type="button"
              className="nav-signin-link"
              onClick={() => handleNavigate('portal')}
              title="Access 3XMAG Client & Admin Portals"
            >
              <LogIn size={13} className="nav-signin-icon" />
              <span>Portals</span>
              <ChevronDown size={11} className={`nav-caret ${activeDropdown === 'portals' ? 'open' : ''}`} />
            </button>

            {activeDropdown === 'portals' && (
              <div className="nav-dropdown" style={{ minWidth: '180px', right: 0, left: 'auto' }}>
                <button onClick={() => handleNavigate('portal')} className={`dropdown-item ${currentRoute === 'portal' ? 'active' : ''}`}>
                  <Users size={14} className="nav-dropdown-icon" />
                  <span>Client Portal</span>
                </button>
                <button onClick={() => handleNavigate('admin')} className={`dropdown-item ${currentRoute === 'admin' ? 'active' : ''}`}>
                  <Shield size={14} className="nav-dropdown-icon" />
                  <span>Admin Portal</span>
                </button>
              </div>
            )}
          </div>

          <button onClick={() => handleNavigate('contact')} className="nav-contact-link">
            Contact <span className="nav-arrow">→</span>
          </button>
          <button
            className="mobile-toggle"
            onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
            aria-label="Toggle menu"
          >
            {mobileMenuOpen ? <X size={20} /> : <Menu size={20} />}
          </button>
        </div>

      </div>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="mobile-drawer animate-fade-in">
          <div className="mobile-drawer-links">
            <button onClick={() => handleNavigate('home')} className={`mobile-nav-link ${isActive('home')}`}>Home</button>
            <button onClick={() => handleNavigate('about')} className={`mobile-nav-link ${isActive('about')}`}>About</button>

            <div className="mobile-nav-link">Methods</div>
            <button onClick={() => handleNavigate('methods')} className={`mobile-nav-sublink ${isActive('methods')}`}>
              <Target size={15} /><span>All Survey Methods</span>
            </button>

            <div className="mobile-nav-link">Industries</div>
            {clientPages.map((p) => (
              <button key={p.route} onClick={() => handleNavigate(p.route)} className={`mobile-nav-sublink ${isActive(p.route)}`}>
                {p.icon}<span>{p.label}</span>
              </button>
            ))}

            <div className="mobile-nav-link" style={{ marginTop: '0.5rem', paddingTop: '0.5rem', borderTop: '1px solid var(--border-color)' }}>Portals</div>
            <button
              onClick={() => handleNavigate('portal')}
              className={`mobile-nav-sublink ${isActive('portal')}`}
            >
              <Users size={15} /><span>Client Portal</span>
            </button>
            <button
              onClick={() => handleNavigate('admin')}
              className={`mobile-nav-sublink ${isActive('admin')}`}
            >
              <Shield size={15} /><span>Admin Portal</span>
            </button>

            <button onClick={() => handleNavigate('contact')} className="btn btn-primary mobile-cta-btn">
              Contact Us →
            </button>
          </div>
        </div>
      )}
    </nav>
  );
}
