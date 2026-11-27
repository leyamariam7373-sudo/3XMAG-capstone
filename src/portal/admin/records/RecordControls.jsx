/** Tabs, status badge, lifecycle buttons, confirmation dialog and preview window for records with a lifecycle. */
import React, { useState } from 'react';
import { Save, Eye, Send, Archive, Trash2, RotateCcw, X, AlertTriangle, CheckCircle2 } from 'lucide-react';
import { TABS, stateOf } from '../../../content/lifecycle.js';
import { usePortalMockState } from '../../../context/PortalMockStateContext';
import PreviewPane, { DEVICES } from '../content/PreviewPane';
import '../content/contentManager.css';
import './records.css';

export function StatusTabs({ tab, counts, onChange }) {
  return (
    <div className="rec-tabs" role="tablist" aria-label="Status">
      {TABS.map((t) => (
        <button key={t.id} type="button" role="tab" aria-selected={tab === t.id} className={tab === t.id ? 'is-active' : ''} onClick={() => onChange(t.id)}>
          {t.label} <small>{counts[t.id] || 0}</small>
        </button>
      ))}
    </div>
  );
}

export function StateBadge({ record, toSnapshot }) {
  const state = stateOf(record, toSnapshot);
  return <span className={`p-badge ${state.badge} rec-badge`}><span className="p-badge-dot" /> {state.label}</span>;
}

export const binnedOn = (record) => (record.binned_at
  ? `Removed ${new Date(record.binned_at).toLocaleDateString('en-CA', { dateStyle: 'medium' })}`
  : 'Removed');

export function Notice({ notice }) {
  if (!notice) return null;
  return (
    <div className={`cms-notice ${notice.error ? 'is-error' : ''}`} role={notice.error ? 'alert' : 'status'}>
      {notice.error ? <AlertTriangle size={16} /> : <CheckCircle2 size={16} />} {notice.text}
    </div>
  );
}

export function LoadProblem({ api }) {
  const needsSetup = api.items.some((r) => !('published_data' in r));
  if (!api.loadError && !needsSetup) return null;
  return (
    <Notice notice={{
      error: true,
      text: api.loadError
        || 'The database is not set up for this yet. Run supabase/migrations/002_project_workflow.sql in the Supabase SQL Editor.',
    }}
    />
  );
}

/** The actions available for the record's current status. */
export function LifecycleBar({ editor, toSnapshot, onPreview }) {
  const { form, stored, dirty, busy, save, publish, setStatus, purge } = editor;
  const status = stored?.status || 'draft';
  const editable = status === 'draft' || status === 'published';
  const changed = dirty || (stored && stateOf(stored, toSnapshot).id === 'changed');
  const button = (label, Icon, onClick, kind = 'secondary', disabled = false) => (
    <button type="button" className={`p-btn p-btn-${kind} p-btn-sm`} onClick={onClick} disabled={busy || disabled}>
      <Icon size={13} /> {label}
    </button>
  );

  return (
    <div className="rec-actions">
      {form.status === 'binned' && stored && <span className="cms-help">{binnedOn(stored)}</span>}
      {editable && button('Save draft', Save, () => save(), 'secondary', !dirty)}
      {button('Preview', Eye, onPreview)}
      {editable && button(status === 'published' ? 'Publish changes' : 'Publish', Send, publish, 'primary', status === 'published' && !changed)}
      {editable && button('Archive', Archive, () => setStatus('archived'), 'secondary', !stored)}
      {(editable || status === 'archived') && button('Remove', Trash2, () => setStatus('binned'), 'danger', !stored)}
      {status === 'archived' && button('Restore to draft', RotateCcw, () => setStatus('draft'), 'primary')}
      {status === 'binned' && button('Restore', RotateCcw, () => setStatus('draft'), 'primary')}
      {status === 'binned' && button('Permanently delete', Trash2, purge, 'danger')}
    </div>
  );
}

export function ConfirmDialog({ confirm, onClose }) {
  if (!confirm) return null;
  return (
    <div className="p-modal-backdrop" onClick={onClose} style={{ zIndex: 80 }}>
      <div className="p-modal" role="alertdialog" aria-label={confirm.title} style={{ maxWidth: '440px' }} onClick={(e) => e.stopPropagation()}>
        <div className="p-modal-header"><h3 style={{ fontSize: '1rem', fontWeight: 700 }}>{confirm.title}</h3></div>
        <div className="p-modal-body" style={{ fontSize: '0.84rem' }}>{confirm.body}</div>
        <div className="p-modal-footer">
          <button type="button" className="p-btn p-btn-secondary" onClick={onClose}>Cancel</button>
          <button type="button" className="p-btn p-btn-danger" onClick={() => { onClose(); confirm.run(); }}>{confirm.label}</button>
        </div>
      </div>
    </div>
  );
}

/** The real website, showing the records as they would look once published. Nothing is saved or published. */
export function RecordPreview({ title, views, records, onClose }) {
  const { siteContent } = usePortalMockState();
  const [viewId, setViewId] = useState(views[0].id);
  const [device, setDevice] = useState('desktop');
  const view = views.find((v) => v.id === viewId) || views[0];

  return (
    <div className="p-modal-backdrop" onClick={onClose} style={{ zIndex: 70 }}>
      <div className="p-modal rec-preview" role="dialog" aria-label={`Preview: ${title}`} onClick={(e) => e.stopPropagation()}>
        <div className="rec-preview-bar">
          <strong>Preview: {title || 'Untitled'}</strong>
          <div className="cms-segment">
            {views.map((v) => <button key={v.id} type="button" className={v.id === view.id ? 'is-active' : ''} onClick={() => setViewId(v.id)}>{v.label}</button>)}
          </div>
          <div className="cms-segment">
            {Object.entries(DEVICES).map(([id, d]) => (
              <button key={id} type="button" className={device === id ? 'is-active' : ''} onClick={() => setDevice(id)}>{d.width ? `${d.width}px` : '100%'}</button>
            ))}
          </div>
          <button type="button" className="p-btn p-btn-secondary p-btn-sm" onClick={onClose} aria-label="Close preview"><X size={14} /> Close</button>
        </div>
        <p className="rec-preview-note">This is how visitors will see it after you publish. Nothing has been published.</p>
        <div className="rec-preview-stage">
          <PreviewPane content={siteContent} records={records} target={view.target} device={device} />
        </div>
      </div>
    </div>
  );
}
