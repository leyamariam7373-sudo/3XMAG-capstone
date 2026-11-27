import React, { useContext } from 'react';
import { AppContext } from '../context/AppContext';
import { useContent } from '../content/useContent';

export default function Footer() {
  const { navigateTo } = useContext(AppContext);
  const c = useContent();
  const logo = c.image('footer.secondary_logo');
  const badges = [c.image('footer.cert_badge'), c.image('footer.partner_badge')].filter((b) => b.src);
  const [firstWord, ...otherWords] = c.text('footer.brand').split(' ');

  const links = [
    ['home', c.text('header.nav_home')],
    ['about', c.text('header.nav_about')],
    ['methods', c.text('header.nav_methods')],
    ['case-studies', c.text('footer.link_cases')],
    ['client-mining', c.text('footer.link_mining')],
    ['client-defense', c.text('footer.link_defense')],
    ['client-env', c.text('footer.link_env')],
    ['admin', c.text('footer.link_admin')],
    ['contact', c.text('header.cta_consultation')],
  ];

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
            {logo.src ? (
              <img src={logo.src} alt={logo.alt} className="footer-logo-img" />
            ) : (
              <>{firstWord} <span style={{ color: 'var(--text-tertiary)', fontWeight: 400 }}>{otherWords.join(' ')}</span></>
            )}
          </div>
          <div style={{ fontSize: '0.78rem', color: 'rgba(255,255,255,0.6)', lineHeight: 1.5 }}>
            <div>{c.text('footer.address')}</div>
            <div style={{ display: 'flex', gap: '12px', marginTop: '2px', flexWrap: 'wrap' }}>
              <span>Email: {c.text('footer.email')}</span>
              <span>·</span>
              <span>Phone: {c.text('footer.phone')}</span>
            </div>
          </div>
          {badges.length > 0 && (
            <div className="footer-badges">
              {badges.map((b) => <img key={b.alt} src={b.src} alt={b.alt} />)}
            </div>
          )}
        </div>

        {/* Nav links */}
        <div className="footer-links">
          {links.map(([route, label]) => (
            <button key={route} className="footer-link" onClick={() => navigateTo(route)}>{label}</button>
          ))}
        </div>

        {/* Compliance and Copyright */}
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: '4px' }}>
          <span style={{ fontSize: '0.72rem', color: 'rgba(255,255,255,0.45)', textAlign: 'right', maxWidth: '340px' }}>
            {c.text('footer.compliance')}
          </span>
          <span className="footer-copy">
            {c.text('footer.copyright').replace('{year}', String(new Date().getFullYear()))}
          </span>
        </div>

      </div>
    </footer>
  );
}
