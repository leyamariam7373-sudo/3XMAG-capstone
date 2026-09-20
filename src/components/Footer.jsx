import React, { useContext } from 'react';
import { AppContext } from '../context/AppContext';

export default function Footer() {
  const { navigateTo } = useContext(AppContext);
  const year = new Date().getFullYear();

  return (
    <footer className="footer">
      <div className="footer-container">

        {/* Logo */}
        <div
          className="footer-logo"
          onClick={() => navigateTo('home')}
          style={{ cursor: 'pointer' }}
        >
          3XMAG <span style={{ color: 'var(--text-tertiary)', fontWeight: 400 }}>Technologies</span>
        </div>

        {/* Nav links */}
        <div className="footer-links">
          <button className="footer-link" onClick={() => navigateTo('home')}>Home</button>
          <button className="footer-link" onClick={() => navigateTo('about')}>About</button>
          <button className="footer-link" onClick={() => navigateTo('methods')}>Methods</button>
          <button className="footer-link" onClick={() => navigateTo('client-mining')}>Mining</button>
          <button className="footer-link" onClick={() => navigateTo('client-defense')}>Defense</button>
          <button className="footer-link" onClick={() => navigateTo('client-env')}>Environmental</button>
          <button className="footer-link" onClick={() => navigateTo('contact')}>Contact</button>
        </div>

        {/* Copyright */}
        <span className="footer-copy">
          © {year} 3XMAG Technologies Inc.
        </span>

      </div>
    </footer>
  );
}
