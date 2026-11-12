import React, { useContext } from 'react';
import { AppContext } from '../context/AppContext';

export default function Footer() {
  const { navigateTo, liveSiteContent } = useContext(AppContext);
  const year = new Date().getFullYear();

  const getField = (sec, key, fallback) => {
    return liveSiteContent?.[sec]?.[key]?.draft || fallback;
  };

  return (
    <footer className="footer" id="footer">
      <div className="footer-container">

        {/* Logo & Contact Info */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
          <div
            className="footer-logo"
            onClick={() => navigateTo('home')}
            style={{ cursor: 'pointer' }}
          >
            3XMAG <span style={{ color: 'var(--text-tertiary)', fontWeight: 400 }}>Technologies</span>
          </div>
          <div style={{ fontSize: '0.78rem', color: 'rgba(255,255,255,0.6)', lineHeight: 1.5 }}>
            <div>{getField('footer', 'footer.address', 'Ottawa, Ontario, Canada · Carleton Technology & Innovation Hub')}</div>
            <div style={{ display: 'flex', gap: '12px', marginTop: '2px', flexWrap: 'wrap' }}>
              <span>Email: {getField('footer', 'footer.email', 'contact@3xmag.ca')}</span>
              <span>·</span>
              <span>Phone: {getField('footer', 'footer.phone', '+1 (613) 555-0199')}</span>
            </div>
          </div>
        </div>

        {/* Nav links */}
        <div className="footer-links">
          <button className="footer-link" onClick={() => navigateTo('home')}>Home</button>
          <button className="footer-link" onClick={() => navigateTo('about')}>About</button>
          <button className="footer-link" onClick={() => navigateTo('methods')}>Methods</button>
          <button className="footer-link" onClick={() => navigateTo('client-mining')}>Mining</button>
          <button className="footer-link" onClick={() => navigateTo('client-defense')}>Defense</button>
          <button className="footer-link" onClick={() => navigateTo('client-env')}>Environmental</button>
          <button className="footer-link" onClick={() => navigateTo('portal')}>Client Portal</button>
          <button className="footer-link" onClick={() => navigateTo('admin')}>Admin</button>
          <button className="footer-link" onClick={() => navigateTo('contact')}>Contact</button>
        </div>

        {/* Compliance and Copyright */}
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: '4px' }}>
          <span style={{ fontSize: '0.72rem', color: 'rgba(255,255,255,0.45)', textAlign: 'right', maxWidth: '340px' }}>
            {getField('footer', 'footer.compliance', 'Transport Canada Compliant UAV Operations · SFOC Compliant Airspace Clearances')}
          </span>
          <span className="footer-copy">
            {getField('footer', 'footer.copyright', `© ${year} 3XMAG Technologies Inc. All rights reserved.`)}
          </span>
        </div>

      </div>
    </footer>
  );
}
