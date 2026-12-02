import React, { useEffect, useState } from 'react';
import { usePortalMockState } from '../../context/PortalMockStateContext';
import { listChanges } from '../../content/contentModel.js';
import { FIELDS } from '../../content/siteContentSchema.js';
import { toRecord, isApproved, governanceGaps, reviewDue } from '../../content/projectModel.js';
import { getInquirySyncHealth } from '../../lib/repositories/inquiryRepository.js';
import {
  Map as MapIcon, Globe, MapPin, Pencil, ArrowUpRight, CheckCircle2, AlertTriangle, Clock, Plug, FileText, ChevronDown,
} from 'lucide-react';
import '../portalStyles.css';

/** A card: icon, title, one big number, a line under it, and a footer with a status and a link. It can expand to show more. */
function StatCard({ icon: Icon, title, value, note, pill, footer, onOpen, openLabel, expandLabel, expanded, onToggle, children }) {
  return (
    <section className="dash-card">
      <header className="dash-card-head">
        <span className="dash-icon"><Icon size={18} /></span>
        <h2>{title}</h2>
        {pill && <span className={`dash-pill is-${pill.tone}`}>{pill.text}</span>}
      </header>
      <div className="dash-value">{value}</div>
      <p className="dash-note">{note}</p>
      <footer className="dash-card-foot">
        <span className={`dash-status is-${footer.tone}`}>{footer.icon}{footer.text}</span>
        {onToggle
          ? <button type="button" className="dash-link" aria-expanded={expanded} onClick={onToggle}>{expandLabel} <ChevronDown size={13} className={expanded ? 'dash-chevron is-open' : 'dash-chevron'} /></button>
          : onOpen && <button type="button" className="dash-link" onClick={onOpen}>{openLabel} <ArrowUpRight size={12} /></button>}
      </footer>
      {expanded && children}
    </section>
  );
}

export default function AdminDashboard({ onSelectTab, onAddMapPin, onOpenChange, onOpenProject }) {
  const { projects, siteContent, discardContentDraft, publishAllContent } = usePortalMockState();
  const [openContent, setOpenContent] = useState(true); // open by default while there is something to review
  const [openMap, setOpenMap] = useState(false);
  const [openHub, setOpenHub] = useState(false);
  const [publishing, setPublishing] = useState(false);
  const [published, setPublished] = useState(null); // { ok, text } after Publish all
  const [health, setHealth] = useState(undefined); // undefined = loading, null = unavailable

  useEffect(() => {
    let active = true;
    getInquirySyncHealth().then((h) => { if (active) setHealth(h); });
    return () => { active = false; };
  }, []);

  const plural = (n, one, many) => `${n} ${n === 1 ? one : many}`;

  // ── the projects ──
  const records = projects.map((p) => ({ raw: p, rec: toRecord(p) }));
  const live = records.filter(({ rec }) => rec.state === 'active');
  const draftList = records.filter(({ rec }) => rec.state === 'draft');
  const archivedList = records.filter(({ rec }) => rec.state === 'archived');
  const liveStudies = live.filter(({ rec }) => rec.case_study_type && rec.case_study_type !== 'none').length;
  const pins = live.filter(({ rec }) => rec.lat !== null && rec.lat !== undefined && rec.lat !== '' && rec.lng !== null && rec.lng !== undefined && rec.lng !== '').length;

  // what a person still has to do on the published projects
  const notApproved = live.filter(({ raw }) => !isApproved(raw)).length;
  const incomplete = live.filter(({ raw }) => governanceGaps(raw)).length;
  const dueForReview = live.filter(({ raw }) => reviewDue(raw)).length;
  const mapProblems = [
    notApproved > 0 && `${plural(notApproved, 'published project is', 'published projects are')} not approved`,
    incomplete > 0 && `${plural(incomplete, 'published record is', 'published records are')} incomplete`,
    dueForReview > 0 && `${plural(dueForReview, 'project is', 'projects are')} due for review`,
  ].filter(Boolean);
  const mapHasMore = draftList.length > 0 || mapProblems.length > 0;

  // ── the website content ──
  const changes = listChanges(siteContent);
  const cmsLive = changes.length === 0;

  // ── inquiries and HubSpot (counts only; details live in HubSpot) ──
  const needsAttention = health ? (health.failed || 0) + (health.requiresAttention || 0) : 0;
  const stalled = health ? health.stalled || 0 : 0;
  const waiting = health ? (health.pending || 0) + (health.processing || 0) + (health.failed || 0) : 0;
  const followupsQueued = health ? health.followupsQueued || 0 : 0;
  const syncProblem = needsAttention > 0 || stalled > 0;
  const hubProblems = [
    needsAttention > 0 && { tone: 'bad', title: `${plural(needsAttention, 'inquiry has', 'inquiries have')} not reached HubSpot`, help: 'The retry runs every 5 minutes. If it keeps failing, check the HubSpot token and the sync function logs in Supabase.' },
    stalled > 0 && needsAttention === 0 && { tone: 'bad', title: `${plural(stalled, 'inquiry is', 'inquiries are')} not synced after 15 minutes`, help: 'The database webhook or the 5-minute retry may not be running. Check both in Supabase.' },
    followupsQueued > 0 && { tone: 'warn', title: `${plural(followupsQueued, 'follow-up task is', 'follow-up tasks are')} queued`, help: 'The inquiry reached HubSpot, but no task could be created. Check the task owner settings.' },
  ].filter(Boolean);

  const labelOf = (key) => FIELDS[key]?.label || key;
  const wherePath = (key) => (FIELDS[key] ? `${FIELDS[key].editor.sectionLabel} · ${FIELDS[key].editor.tabLabel}` : '');
  const preview = (item) => (item.type === 'image' ? 'New picture' : String(item.draft || '').replace(/ +/g, ' ').trim() || '(empty)');
  const publishAll = async () => {
    setPublishing(true);
    const { ok, count } = await publishAllContent();
    setPublishing(false);
    setPublished(ok ? { ok: true, text: count ? `Published ${count} change${count === 1 ? '' : 's'} to the live website.` : 'Everything is already published.' } : { ok: false, text: 'Nothing was published: the database did not accept the changes. Your drafts are kept.' });
  };

  const projectRow = ({ raw, rec }) => (
    <li key={rec.id} className="dash-change">
      <div className="dash-change-text">
        <strong>{rec.title || 'Untitled project'}</strong>
        <span>{rec.location || 'No location'}</span>
        <span className="dash-change-value">{rec.case_study_type && rec.case_study_type !== 'none' ? 'Case study' : 'Map pin only'}</span>
      </div>
      <div className="dash-change-actions">
        <button type="button" className="dash-mini" onClick={() => onOpenProject?.(raw.id ?? rec.id)}>Open</button>
      </div>
    </li>
  );

  return (
    <div className="dash">
      <div className="dash-top">
        <div>
          <h1>Website dashboard</h1>
        </div>
        <div className="dash-actions">
          <button type="button" className="dash-btn is-primary" onClick={onAddMapPin}><MapPin size={15} /> Add map pin</button>
          <button type="button" className="dash-btn" onClick={() => onSelectTab('content')}><Pencil size={14} /> Edit website content</button>
        </div>
      </div>

      <div className="dash-grid">
        <StatCard
          icon={MapIcon}
          title="Interactive map"
          value={pins}
          note={`${plural(pins, 'pin', 'pins')} live · ${plural(liveStudies, 'case study', 'case studies')} published`}
          pill={{ tone: live.length ? 'good' : 'muted', text: `${live.length} active` }}
          footer={{ tone: 'muted', icon: <FileText size={12} />, text: `${draftList.length} draft · ${archivedList.length} archived` }}
          onOpen={() => onSelectTab('map')}
          openLabel="Map & case studies"
          expandLabel={openMap ? 'Hide' : draftList.length ? 'Show drafts' : 'Show details'}
          expanded={mapHasMore && openMap}
          onToggle={mapHasMore ? () => setOpenMap(!openMap) : undefined}
        >
          <div className="dash-expand">
            {mapProblems.length > 0 && (
              <ul className="dash-todo">
                {mapProblems.map((text) => <li key={text} className="is-warn"><span className="dash-dot" aria-hidden="true" /><span className="dash-todo-text">{text}</span></li>)}
              </ul>
            )}
            {draftList.length > 0 && (
              <>
                <div className="dash-expand-head"><span>Drafts ({draftList.length})</span></div>
                <ul className="dash-changes">{draftList.map(projectRow)}</ul>
              </>
            )}
            <div className="dash-expand-head">
              <span />
              <button type="button" className="dash-link" onClick={() => onSelectTab('map')}>Map &amp; case studies <ArrowUpRight size={12} /></button>
            </div>
          </div>
        </StatCard>

        <StatCard
          icon={Globe}
          title="Website content"
          value={changes.length}
          note={published ? published.text : changes.length === 1 ? 'change waiting to be published' : 'changes waiting to be published'}
          pill={{ tone: cmsLive ? 'good' : 'warn', text: cmsLive ? 'Up to date' : `${changes.length} unpublished` }}
          footer={cmsLive ? { tone: 'good', icon: <CheckCircle2 size={12} />, text: 'The live site matches the editor' } : { tone: 'warn', icon: <Clock size={12} />, text: 'The live site is behind your drafts' }}
          onOpen={() => onSelectTab('content')}
          openLabel="Open editor"
          expandLabel={openContent ? 'Hide changes' : 'Review changes'}
          expanded={!cmsLive && openContent}
          onToggle={cmsLive ? undefined : () => setOpenContent(!openContent)}
        >
          <div className="dash-expand">
            <div className="dash-expand-head">
              <span>Waiting to be published</span>
              <div className="dash-expand-actions">
                <button type="button" className="dash-link" onClick={() => onSelectTab('content')}>Open editor <ArrowUpRight size={12} /></button>
                <button type="button" className="dash-btn is-primary is-small" disabled={publishing} onClick={publishAll}>{publishing ? 'Publishing…' : 'Publish all'}</button>
              </div>
            </div>
            <ul className="dash-changes">
              {changes.map(({ key, item }) => (
                <li key={key} className="dash-change">
                  <div className="dash-change-text">
                    <strong>{labelOf(key)}</strong>
                    <span>{wherePath(key)}</span>
                    <span className="dash-change-value">{preview(item)}</span>
                  </div>
                  <div className="dash-change-actions">
                    {FIELDS[key] && <button type="button" className="dash-mini" onClick={() => onOpenChange?.(key)}>Open</button>}
                    <button type="button" className="dash-mini is-danger" onClick={() => discardContentDraft(key)}>Discard</button>
                  </div>
                </li>
              ))}
            </ul>
          </div>
        </StatCard>

        <StatCard
          icon={Plug}
          title="HubSpot sync"
          value={health === undefined ? '…' : health === null ? '—' : health.synced || 0}
          note={health ? `${plural(health.synced || 0, 'inquiry', 'inquiries')} sent to HubSpot${waiting ? ` · ${waiting} waiting` : ''}` : health === undefined ? 'Checking…' : 'Could not read the sync status'}
          pill={health === undefined ? { tone: 'muted', text: 'Checking' } : health === null ? { tone: 'muted', text: 'Unavailable' } : syncProblem ? { tone: 'bad', text: 'Needs attention' } : { tone: 'good', text: 'Healthy' }}
          footer={health && syncProblem
            ? { tone: 'bad', icon: <AlertTriangle size={12} />, text: needsAttention > 0 ? plural(needsAttention, 'inquiry failed', 'inquiries failed') : `${stalled} not synced in 15 minutes` }
            : health ? { tone: 'good', icon: <CheckCircle2 size={12} />, text: 'Every inquiry is synced or on its way' } : { tone: 'muted', icon: null, text: '' }}
          expandLabel={openHub ? 'Hide problems' : 'Show problems'}
          expanded={hubProblems.length > 0 && openHub}
          onToggle={hubProblems.length > 0 ? () => setOpenHub(!openHub) : undefined}
        >
          <div className="dash-expand">
            <ul className="dash-todo">
              {hubProblems.map((p) => (
                <li key={p.title} className={`is-${p.tone} dash-problem`}>
                  <span className="dash-dot" aria-hidden="true" />
                  <span className="dash-todo-text"><strong>{p.title}</strong><span>{p.help}</span></span>
                </li>
              ))}
            </ul>
          </div>
        </StatCard>
      </div>
    </div>
  );
}
