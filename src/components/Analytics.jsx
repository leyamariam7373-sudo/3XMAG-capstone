/**
 * Website visitor analytics with HubSpot: who visits, which pages, where they come from. It shows in HubSpot under
 * Reporting, Analytics tools, Traffic analytics.
 *
 * - Off unless VITE_HUBSPOT_PORTAL_ID is set (the number in your HubSpot address, or Settings, Tracking and analytics).
 * - Opt-in: nothing is loaded and no cookie is set until the visitor presses Accept. The choice is remembered in this browser.
 * - Never runs in the admin, in the admin's live preview or while developing on a computer.
 * - The site changes pages without reloading, so each page change is reported to HubSpot as a page view.
 */
import React, { useEffect, useRef, useState } from 'react';

const PORTAL = String(import.meta.env.VITE_HUBSPOT_PORTAL_ID || '').trim();
const KEY = '3xmag-analytics-consent';

const readChoice = () => { try { return window.localStorage.getItem(KEY); } catch { return null; } };
const saveChoice = (value) => { try { window.localStorage.setItem(KEY, value); } catch { /* the choice just is not remembered */ } };

export default function Analytics({ pathname, disabled = false }) {
  const [choice, setChoice] = useState(() => readChoice());
  const loaded = useRef(false);
  const lastPath = useRef(null);

  const active = Boolean(PORTAL) && /^\d+$/.test(PORTAL) && !disabled && !import.meta.env.DEV;

  // after Accept: load HubSpot's tracking script once (it reports the page it loads on by itself)
  useEffect(() => {
    if (!active || choice !== 'yes' || loaded.current) return;
    loaded.current = true;
    lastPath.current = pathname;
    const script = document.createElement('script');
    script.id = 'hs-script-loader';
    script.async = true;
    script.defer = true;
    script.src = `https://js.hs-scripts.com/${PORTAL}.js`;
    document.body.appendChild(script);
  }, [active, choice, pathname]);

  // pages change without a reload: tell HubSpot about each new page
  useEffect(() => {
    if (!active || choice !== 'yes' || !loaded.current || lastPath.current === pathname) return;
    lastPath.current = pathname;
    window._hsq = window._hsq || [];
    window._hsq.push(['setPath', pathname]);
    window._hsq.push(['trackPageView']);
  }, [active, choice, pathname]);

  if (!active || choice === 'yes' || choice === 'no') return null;

  const decide = (value) => { saveChoice(value); setChoice(value); };
  return (
    <div className="analytics-consent" role="dialog" aria-label="Analytics cookies">
      <p>We use cookies to count visits and see which pages are useful. Nothing personal is collected unless you contact us.</p>
      <div className="analytics-consent-actions">
        <button type="button" className="analytics-consent-btn" onClick={() => decide('no')}>Decline</button>
        <button type="button" className="analytics-consent-btn is-primary" onClick={() => decide('yes')}>Accept</button>
      </div>
    </div>
  );
}
