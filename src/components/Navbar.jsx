
import './ClientPortalNav.css';
import React, { useState, useContext } from 'react';
import { AppContext } from '../context/AppContext';
import {
  Menu,
  X,
  ChevronDown,
  Shield,
  Layers,
  HardHat,
  Compass,
  Target,
  FolderOpen,
} from 'lucide-react';

export default function Navbar() {
  const { currentRoute, navigateTo } = useContext(AppContext);

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [activeDropdown, setActiveDropdown] = useState(null);

  const clientPages = [
    {
      label: 'Mining & Critical Minerals',
      route: 'client-mining',
      icon: <HardHat className="nav-dropdown-icon" />,
    },
    {
      label: 'Defense / Military / Government',
      route: 'client-defense',
      icon: <Shield className="nav-dropdown-icon" />,
    },
    {
      label: 'Environmental & Infrastructure',
      route: 'client-env',
      icon: <Layers className="nav-dropdown-icon" />,
    },
    {
      label: 'Special Collaboration Cases',
      route: 'client-collab',
      icon: <Compass className="nav-dropdown-icon" />,
    },
  ];

  const handleNavigate = (route) => {
    navigateTo(route);
    setMobileMenuOpen(false);
    setActiveDropdown(null);
  };

  const isActive = (key) => {
    if (key === 'industries') {
      return currentRoute.startsWith('client-') ? 'active' : '';
    }

    if (key === 'methods') {
      return (
        currentRoute === 'methods' ||
        currentRoute.startsWith('method-')
      )
        ? 'active'
        : '';
    }

    if (key === 'about-dropdown') {
      return (
        currentRoute === 'about' ||
        currentRoute === 'procedures'
      )
        ? 'active'
        : '';
    }

    return currentRoute === key ? 'active' : '';
  };

  return (
    <nav className="navbar">
      <div className="navbar-container">

        {/* Logo */}
        <div
          className="nav-logo"
          onClick={() => handleNavigate('home')}
        >
          <span className="logo-mark">3X</span>

          <span className="logo-name">
            MAG
            <span className="logo-sub"> technologies</span>
          </span>
        </div>

        {/* Desktop Navigation */}
        <div className="nav-menu-desktop">

          <button
            onClick={() => handleNavigate('home')}
            className={`nav-link ${isActive('home')}`}
          >
            Home
          </button>

          <button
            onClick={() => handleNavigate('about')}
            className={`nav-link ${isActive('about')}`}
          >
            About
          </button>

          <button
            onClick={() => handleNavigate('methods')}
            className={`nav-link ${isActive('methods')}`}
          >
            Methods
          </button>

          {/* Industries Dropdown */}
          <div
            className="nav-dropdown-container"
            onMouseEnter={() => setActiveDropdown('industries')}
            onMouseLeave={() => setActiveDropdown(null)}
          >
            <button
              onClick={() =>
                setActiveDropdown(
                  activeDropdown === 'industries'
                    ? null
                    : 'industries'
                )
              }
              className={`nav-link nav-dropdown-trigger ${isActive('industries')}`}
              aria-expanded={activeDropdown === 'industries'}
            >
              Industries

              <ChevronDown
                size={11}
                className={`chevron ${
                  activeDropdown === 'industries' ? 'rotate' : ''
                }`}
              />
            </button>

            {activeDropdown === 'industries' && (
              <div className="nav-dropdown">
                {clientPages.map((page) => (
                  <button
                    key={page.route}
                    onClick={() => handleNavigate(page.route)}
                    className={`dropdown-item ${isActive(page.route)}`}
                  >
                    {page.icon}
                    <span>{page.label}</span>
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Right Navigation Actions */}
        <div className="nav-actions">

          {/* Emma's Client Portal */}
          <button
            type="button"
            onClick={() => handleNavigate('portal')}
            className={`client-portal-nav ${isActive('portal')}`}
          >
            CLIENT PORTAL
            <span aria-hidden="true">↗</span>
          </button>

          <button
            onClick={() => handleNavigate('contact')}
            className="nav-contact-link"
          >
            Contact
            <span className="nav-arrow">→</span>
          </button>

          <button
            className="mobile-toggle"
            onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
            aria-label="Toggle menu"
            aria-expanded={mobileMenuOpen}
          >
            {mobileMenuOpen ? (
              <X size={20} />
            ) : (
              <Menu size={20} />
            )}
          </button>
        </div>
      </div>

      {/* Mobile Navigation */}
      {mobileMenuOpen && (
        <div className="mobile-drawer animate-fade-in">
          <div className="mobile-drawer-links">

            <button
              onClick={() => handleNavigate('home')}
              className={`mobile-nav-link ${isActive('home')}`}
            >
              Home
            </button>

            <button
              onClick={() => handleNavigate('about')}
              className={`mobile-nav-link ${isActive('about')}`}
            >
              About
            </button>

            <div className="mobile-section-header">
              Methods
            </div>

            <button
              onClick={() => handleNavigate('methods')}
              className={`mobile-nav-sublink ${isActive('methods')}`}
            >
              <Target size={15} />
              <span>All Survey Methods</span>
            </button>

            <div className="mobile-section-header">
              Industries
            </div>

            {clientPages.map((page) => (
              <button
                key={page.route}
                onClick={() => handleNavigate(page.route)}
                className={`mobile-nav-sublink ${isActive(page.route)}`}
              >
                {page.icon}
                <span>{page.label}</span>
              </button>
            ))}

            {/* Client Portal */}
            <div className="mobile-section-header">
              Client Services
            </div>

            <button
              type="button"
              onClick={() => handleNavigate('portal')}
              className={`mobile-nav-sublink ${isActive('portal')}`}
            >
              <FolderOpen size={15} />
              <span>Client Portal</span>
            </button>

            <button
              onClick={() => handleNavigate('contact')}
              className="btn btn-primary mobile-cta-btn"
              style={{ marginTop: '0.75rem' }}
            >
              Contact Us →
            </button>

          </div>
        </div>
      )}
    </nav>
  );
}
