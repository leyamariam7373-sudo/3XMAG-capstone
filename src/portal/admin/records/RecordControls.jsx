/** Notices, confirmation dialog and preview window for the project manager. */
import React, { useEffect, useState } from 'react';
import { X, AlertTriangle, CheckCircle2 } from 'lucide-react';
import { usePortalMockState } from '../../../context/PortalMockStateContext';
import PreviewPane, { DEVICES } from '../content/PreviewPane';
import { inquiryLabel, inquiryMark } from '../../../content/projectFromInquiry.js';
import '../content/contentManager.css';
import './records.css';

export function Notice({ notice }) {
  if (!notice) return null;
  return (
    <div className={`cms-notice ${notice.error ? 'is-error' : ''}`} role={notice.error ? 'alert' : 'status'}>
      {notice.error ? <AlertTriangle size={16} /> : <CheckCircle2 size={16} />} {notice.text}
    </div>
  );
}

export function LoadProblem({ api }) {
  const needsSetup = api.items.some((r) => r.needsSetup);
  if (!api.loadError && !needsSetup) return null;
  return (
    <Notice notice={{
      error: true,
      text: api.loadError
        || 'Saving needs a database update. Run the scripts in supabase/sql in the Supabase SQL Editor.',
    }}
    />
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

/** The real website, showing the project as it would look when saved and active. Nothing is saved. */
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
              <button key={id} type="button" className={device === id ? 'is-active' : ''} onClick={() => setDevice(id)}>{d.label}</button>
            ))}
          </div>
          <button type="button" className="p-btn p-btn-secondary p-btn-sm" onClick={onClose} aria-label="Close preview"><X size={14} /> Close</button>
        </div>
        <p className="rec-preview-note">This is how visitors will see it when the project is saved and Active. Nothing has been saved.</p>
        <div className="rec-preview-stage">
          <PreviewPane content={siteContent} records={records} target={view.target} device={device} />
        </div>
      </div>
    </div>
  );
}

/**
 * New project: start blank, or start from an inquiry that is already in the database. The list shows project details
 * only (place, kind of work, industry, date), never who sent it.
 */
export function NewProjectPicker({ load, used = [], onBlank, onPick, onClose }) {
  const [state, setState] = useState({ status: 'loading', items: [] });
  useEffect(() => {
    let alive = true;
    load().then((r) => { if (alive) setState(r.ok ? { status: 'ok', items: r.items } : { status: 'error', items: [], error: r.error }); });
    return () => { alive = false; };
  }, [load]);

  return (
    <div className="p-modal-backdrop" onClick={onClose} style={{ zIndex: 70 }}>
      <div className="p-modal rec-picker" role="dialog" aria-label="New project" onClick={(e) => e.stopPropagation()}>
        <div className="p-modal-header"><h3 style={{ fontSize: '1rem', fontWeight: 700 }}>New project</h3></div>
        <div className="p-modal-body">
          <button type="button" className="rec-picker-item rec-picker-blank" onClick={onBlank}>
            <strong>Start with a blank project</strong>
            <span>Fill everything in yourself.</span>
          </button>
          <p className="rec-picker-heading">Or start from an inquiry already in the database</p>
          <p className="cms-help">Only the place, the kind of work and the industry are copied. The result is a draft: it stays off the website until it is complete, approved and published.</p>
          <div className="rec-picker-list">
            {state.status === 'loading' && <div className="rec-empty">Loading…</div>}
            {state.status === 'error' && <div className="rec-empty">{state.error}</div>}
            {state.status === 'ok' && state.items.length === 0 && <div className="rec-empty">No inquiries with project details yet.</div>}
            {state.items.map((inquiry) => {
              const { title, detail, date } = inquiryLabel(inquiry);
              const taken = used.some((reference) => String(reference || '').includes(inquiryMark(inquiry)));
              return (
                <button key={inquiry.id} type="button" className="rec-picker-item" onClick={() => onPick(inquiry)}>
                  <strong>{title}{taken && <span className="rec-picker-used">Already used</span>}</strong>
                  <span>{detail || 'No more details'}</span>
                  <span className="rec-picker-date">Received {date}</span>
                </button>
              );
            })}
          </div>
        </div>
        <div className="p-modal-footer">
          <button type="button" className="p-btn p-btn-secondary p-btn-sm" onClick={onClose}>Cancel</button>
        </div>
      </div>
    </div>
  );
}
