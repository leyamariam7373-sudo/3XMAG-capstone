import React, { useEffect, useState } from 'react';
import { usePortalMockState } from '../../context/PortalMockStateContext';
import { fetchInquirySyncHealth } from '../../lib/supabaseService';
import {
  Map as MapIcon,
  Globe,
  MapPin,
  Pencil,
  ArrowUpRight,
  CheckCircle2,
  AlertTriangle,
  Clock,
  Plug,
} from 'lucide-react';
import '../portalStyles.css';

const iconBox = {
  width: '42px', height: '42px', borderRadius: '10px', background: '#F4F4F5',
  display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#27272A', flexShrink: 0,
};
const metricLabel = { fontSize: '0.75rem', color: '#71717A', fontWeight: 600, letterSpacing: '0.02em' };
const metricValue = { fontSize: '1.65rem', fontWeight: 700, color: '#18181B', lineHeight: 1.2, marginTop: '2px' };
const metricNote = { fontSize: '0.75rem', color: '#71717A', marginTop: '3px' };
const footerRow = { display: 'flex', alignItems: 'center', justifyContent: 'space-between', borderTop: '1px solid #F4F4F5', paddingTop: '10px' };
const linkBtn = {
  background: 'transparent', border: 'none', padding: 0, cursor: 'pointer',
  fontSize: '0.74rem', fontWeight: 600, color: '#27272A', display: 'inline-flex', alignItems: 'center', gap: '4px',
};

/** Number of CMS items whose draft differs from the published (live) value. */
const countPendingRevisions = (siteContent) => {
  let pending = 0;
  Object.values(siteContent || {}).forEach((section) => {
    Object.values(section || {}).forEach((item) => {
      if (item && typeof item === 'object' && item.draft !== item.published) pending += 1;
    });
  });
  return pending;
};

export default function AdminDashboard({ onSelectTab, onAddMapPin }) {
  const { projects, siteContent } = usePortalMockState();
  const [health, setHealth] = useState(undefined); // undefined = loading, null = unavailable

  useEffect(() => {
    let active = true;
    fetchInquirySyncHealth().then((h) => { if (active) setHealth(h); });
    return () => { active = false; };
  }, []);

  const mapLayers = projects.filter((p) => p.show_on_map);
  const hiddenCount = projects.length - mapLayers.length;
  const categoryCount = new Set(mapLayers.map((p) => p.categoryId || p.sector)).size;

  const pendingRevisions = countPendingRevisions(siteContent);
  const cmsLive = pendingRevisions === 0;

  // Inquiry sync: only show what needs a human. Details live in HubSpot / Supabase.
  const needsAttention = health ? health.requires_attention + health.failed : 0;
  const queuedWork = health ? health.pending + health.processing : 0;
  const stalled = health ? health.stalled : 0;

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-2">
        <div>
          <h1 style={{ fontSize: '1.45rem', fontWeight: 700, color: '#18181B' }}>Website Dashboard</h1>
          <p style={{ fontSize: '0.82rem', color: '#71717A', marginTop: '2px' }}>
            Manage the public 3XMAG website: the interactive map and the page content.
          </p>
        </div>

        <div className="flex items-center gap-2.5 flex-wrap">
          <button
            type="button"
            onClick={onAddMapPin}
            className="inline-flex items-center gap-2 px-3.5 py-2 text-sm font-medium rounded-lg bg-zinc-900 text-white hover:bg-zinc-800 shadow-xs transition-colors cursor-pointer"
          >
            <MapPin size={16} /> <span>Add Map Pin</span>
          </button>
          <button
            type="button"
            onClick={() => onSelectTab('content')}
            className="inline-flex items-center gap-2 px-3.5 py-2 text-sm font-medium rounded-lg bg-white border border-zinc-200 text-zinc-700 hover:bg-zinc-50 hover:border-zinc-300 shadow-xs transition-colors cursor-pointer"
          >
            <Pencil size={15} className="text-zinc-500" /> <span>Edit Website Content</span>
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 my-6">
        {/* Map */}
        <div className="p-card" style={{ padding: '18px 20px', display: 'flex', flexDirection: 'column', justifyContent: 'space-between', gap: '14px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '16px' }}>
            <div style={iconBox}><MapIcon size={20} /></div>
            <div>
              <div style={metricLabel}>Interactive Map</div>
              <div style={metricValue}>{mapLayers.length}</div>
              <div style={metricNote}>
                pins live &middot; {categoryCount} categor{categoryCount === 1 ? 'y' : 'ies'}
              </div>
            </div>
          </div>
          <div style={footerRow}>
            <span style={{ fontSize: '0.74rem', color: '#71717A' }}>
              {hiddenCount} hidden entr{hiddenCount === 1 ? 'y' : 'ies'}
            </span>
            <button type="button" style={linkBtn} onClick={() => onSelectTab('map')}>
              Map Management <ArrowUpRight size={12} />
            </button>
          </div>
        </div>

        {/* CMS */}
        <div className="p-card" style={{ padding: '18px 20px', display: 'flex', flexDirection: 'column', justifyContent: 'space-between', gap: '14px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '16px' }}>
            <div style={iconBox}><Globe size={20} /></div>
            <div>
              <div style={metricLabel}>Website Content</div>
              <div style={metricValue}>{pendingRevisions}</div>
              <div style={metricNote}>revision{pendingRevisions === 1 ? '' : 's'} pending publish</div>
            </div>
          </div>
          <div style={footerRow}>
            <span style={{ fontSize: '0.74rem', color: cmsLive ? '#047857' : '#B45309', display: 'inline-flex', alignItems: 'center', gap: '5px' }}>
              {cmsLive ? <CheckCircle2 size={12} /> : <Clock size={12} />}
              {cmsLive ? 'Live site is up to date' : 'Live site is behind drafts'}
            </span>
            <button type="button" style={linkBtn} onClick={() => onSelectTab('content')}>
              {cmsLive ? 'Open editor' : 'Review & publish'} <ArrowUpRight size={12} />
            </button>
          </div>
        </div>

        {/* Inquiry sync health (minimum indication; no inquiry management here) */}
        <div className="p-card" style={{ padding: '18px 20px', display: 'flex', flexDirection: 'column', justifyContent: 'space-between', gap: '14px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '16px' }}>
            <div style={iconBox}><Plug size={20} /></div>
            <div>
              <div style={metricLabel}>HubSpot Sync</div>
              <div style={{ ...metricValue, fontSize: '1.15rem', marginTop: '6px' }}>
                {health === undefined ? 'Checking…' : health === null ? 'Unavailable' : needsAttention > 0 || stalled > 0 ? 'Needs attention' : 'Healthy'}
              </div>
              <div style={metricNote}>
                {health
                  ? `${health.synced} synced${queuedWork ? ` · ${queuedWork} waiting` : ''}`
                  : 'Could not read sync status'}
              </div>
            </div>
          </div>
          <div style={footerRow}>
            {health && stalled > 0 ? (
              <span style={{ fontSize: '0.74rem', color: '#B91C1C', display: 'inline-flex', alignItems: 'center', gap: '5px' }}>
                <AlertTriangle size={12} /> {stalled} waiting too long: retry job may not be running
              </span>
            ) : health && needsAttention > 0 ? (
              <span style={{ fontSize: '0.74rem', color: '#B91C1C', display: 'inline-flex', alignItems: 'center', gap: '5px' }}>
                <AlertTriangle size={12} /> {needsAttention} inquir{needsAttention === 1 ? 'y' : 'ies'} not synced
              </span>
            ) : health ? (
              <span style={{ fontSize: '0.74rem', color: '#047857', display: 'inline-flex', alignItems: 'center', gap: '5px' }}>
                <CheckCircle2 size={12} /> No sync failures
              </span>
            ) : <span />}
            {health && health.followupsQueued > 0 && (
              <span style={{ fontSize: '0.72rem', color: '#71717A' }}>{health.followupsQueued} follow-up{health.followupsQueued === 1 ? '' : 's'} queued</span>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
