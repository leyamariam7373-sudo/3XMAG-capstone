import React, { useState, useContext } from 'react';
import { AppContext } from '../context/AppContext';
import { useContent } from '../content/useContent';
import { Menu, X, ChevronDown, Shield, Layers, HardHat, Compass, Target } from 'lucide-react';

export default function Navbar() {
  const { currentRoute, navigateTo } = useContext(AppContext);
  const c = useContent();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [activeDropdown, setActiveDropdown] = useState(null);

  const clientPages = [
    { label: c.text('industries.mining.nav_label'),  route: 'client-mining',  icon: <HardHat className="nav-dropdown-icon" /> },
    { label: c.text('industries.defense.nav_label'), route: 'client-defense', icon: <Shield  className="nav-dropdown-icon" /> },
    { label: c.text('industries.env.nav_label'),     route: 'client-env',     icon: <Layers  className="nav-dropdown-icon" /> },
    { label: c.text('industries.collab.nav_label'),  route: 'client-collab',  icon: <Compass className="nav-dropdown-icon" /> },
  ];

  const logo = c.image('header.brand_logo_light');
  const darkLogo = c.image('header.brand_logo_dark');
  const [firstWord, ...otherWords] = c.text('header.brand_name').split(' ');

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
          {logo.src ? (
            <img src={logo.src} alt={logo.alt} className="nav-logo-img" />
          ) : (
            <>
              <span className="logo-mark">{firstWord.slice(0, 2)}</span>
              <span className="logo-name">{firstWord.slice(2)}<span className="logo-sub"> {otherWords.join(' ')}</span></span>
            </>
          )}
        </div>

        {/* Desktop Nav — centered */}
        <div className="nav-menu-desktop">

          <button onClick={() => handleNavigate('home')} className={`nav-link ${isActive('home')}`}>
            {c.text('header.nav_home')}
          </button>

          <button onClick={() => handleNavigate('about')} className={`nav-link ${isActive('about')}`}>
            {c.text('header.nav_about')}
          </button>

          {/* Methods */}
          <button onClick={() => handleNavigate('methods')} className={`nav-link ${isActive('methods')}`}>
            {c.text('header.nav_methods')}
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
              {c.text('header.nav_industries')} <ChevronDown size={11} className={`chevron ${activeDropdown === 'industries' ? 'rotate' : ''}`} />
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
          <button onClick={() => handleNavigate('contact')} className="nav-contact-link">
            {c.text('header.cta_consultation')} <span className="nav-arrow">→</span>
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
            {darkLogo.src && <img src={darkLogo.src} alt={darkLogo.alt} className="mobile-drawer-logo" />}
            <button onClick={() => handleNavigate('home')} className={`mobile-nav-link ${isActive('home')}`}>{c.text('header.nav_home')}</button>
            <button onClick={() => handleNavigate('about')} className={`mobile-nav-link ${isActive('about')}`}>{c.text('header.nav_about')}</button>

            <div className="mobile-nav-link">{c.text('header.nav_methods')}</div>
            <button onClick={() => handleNavigate('methods')} className={`mobile-nav-sublink ${isActive('methods')}`}>
              <Target size={15} /><span>{c.text('header.nav_all_methods')}</span>
            </button>

            <div className="mobile-nav-link">{c.text('header.nav_industries')}</div>
            {clientPages.map((p) => (
              <button key={p.route} onClick={() => handleNavigate(p.route)} className={`mobile-nav-sublink ${isActive(p.route)}`}>
                {p.icon}<span>{p.label}</span>
              </button>
            ))}

            <button onClick={() => handleNavigate('contact')} className="btn btn-primary mobile-cta-btn" style={{ marginTop: '0.75rem' }}>
              {c.text('header.cta_mobile')}
            </button>
          </div>
        </div>
      )}
    </nav>
  );
}
