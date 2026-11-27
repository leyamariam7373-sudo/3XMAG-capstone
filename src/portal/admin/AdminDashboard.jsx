import React, { useEffect, useState } from 'react';
import { usePortalMockState } from '../../context/PortalMockStateContext';
import { listChanges } from '../../content/contentModel.js';
import { getInquirySyncHealth } from '../../lib/repositories/inquiryRepository.js';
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
export default function AdminDashboard({ onSelectTab, onAddMapPin }) {
  const { projects, siteContent } = usePortalMockState();
  const [health, setHealth] = useState(undefined); // undefined = loading, null = unavailable

  useEffect(() => {
    let active = true;
    getInquirySyncHealth().then((h) => { if (active) setHealth(h); });
    return () => { active = false; };
  }, []);

  const mapLayers = projects.filter((p) => p.status === 'published' && p.published_data?.show_on_map);
  const hiddenCount = projects.filter((p) => p.status !== 'binned').length - mapLayers.length;
  const categoryCount = new Set(mapLayers.map((p) => p.category_id)).size;

  const pendingRevisions = listChanges(siteContent).length;
  const cmsLive = pendingRevisions === 0;

  // Inquiry sync: only show what needs a human. Details live in HubSpot / Supabase.
  // Statuses: pending / processing / synced / failed / requires_attention. 'stalled' = not synced 15 minutes after submission:
  // the webhook or retry is not working. followupsQueued = synced, but no HubSpot task could be created (owner / due policy / permission).
  const needsAttention = health ? (health.failed || 0) + (health.requiresAttention || 0) : 0;
  const stalled = health ? health.stalled || 0 : 0;
  const waiting = health ? (health.pending || 0) + (health.processing || 0) + (health.failed || 0) : 0;
  const followupsQueued = health ? health.followupsQueued || 0 : 0;
  const syncProblem = needsAttention > 0 || stalled > 0;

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
            onClick={() => onSelectTab('cases')}
            className="inline-flex items-center gap-2 px-3.5 py-2 text-sm font-medium rounded-lg bg-white border border-zinc-200 text-zinc-700 hover:bg-zinc-50 hover:border-zinc-300 shadow-xs transition-colors cursor-pointer"
          >
            <Pencil size={15} className="text-zinc-500" /> <span>Case Studies</span>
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
              {hiddenCount} not on the public map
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
                {health === undefined ? 'Checking…' : health === null ? 'Unavailable' : syncProblem ? 'Needs attention' : 'Healthy'}
              </div>
              <div style={metricNote}>
                {health
                  ? `${health.synced || 0} synced to HubSpot${waiting ? ` · ${waiting} waiting` : ''}`
                  : 'Could not read sync status'}
              </div>
            </div>
          </div>
          <div style={{ ...footerRow, flexDirection: 'column', alignItems: 'flex-start', gap: '4px' }}>
            {health && syncProblem ? (
              <span style={{ fontSize: '0.74rem', color: '#B91C1C', display: 'inline-flex', alignItems: 'center', gap: '5px' }}>
                <AlertTriangle size={12} />
                {needsAttention > 0
                  ? `${needsAttention} inquir${needsAttention === 1 ? 'y' : 'ies'} failed or need${needsAttention === 1 ? 's' : ''} attention`
                  : `${stalled} inquir${stalled === 1 ? 'y' : 'ies'} not synced after 15 minutes`}
                : see the runbook
              </span>
            ) : health ? (
              <span style={{ fontSize: '0.74rem', color: '#047857', display: 'inline-flex', alignItems: 'center', gap: '5px' }}>
                <CheckCircle2 size={12} /> Every inquiry is synced or on its way
              </span>
            ) : <span />}
            {health && followupsQueued > 0 ? (
              <span style={{ fontSize: '0.74rem', color: '#B45309', display: 'inline-flex', alignItems: 'center', gap: '5px' }}>
                <AlertTriangle size={12} /> {followupsQueued} follow-up{followupsQueued === 1 ? '' : 's'} queued: no HubSpot task was created
              </span>
            ) : null}
          </div>
        </div>
      </div>
    </div>
  );
}
