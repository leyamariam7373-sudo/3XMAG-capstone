import React, { useState } from 'react';
import { X, Save } from 'lucide-react';
import { useCategories } from '../../context/CategoryContext';
import { METHOD_OPTIONS, newProjectId } from '../../content/projectModel.js';
import '../portalStyles.css';

/**
 * Create / edit a map entry (a project shown on the public interactive map).
 * Coordinates can be fine-tuned afterwards by dragging the pin in Map Management.
 */
export default function MapEntryModal({ project, onSave, onClose }) {
  const { categories, getCategoryColor } = useCategories();
  const isNew = !project?.id;

  const [form, setForm] = useState({
    title: project?.title || '',
    method: project?.method || METHOD_OPTIONS[0],
    categoryId: project?.category_id || categories[0]?.id || 'cat_mining',
    location: project?.location || '',
    lat: String(project?.lat ?? (isNew ? '46.4900' : '')),
    lng: String(project?.lng ?? (isNew ? '-80.9900' : '')),
    public_summary: project?.public_summary || '',
    show_on_map: project?.show_on_map ?? true,
  });
  const [error, setError] = useState('');

  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.type === 'checkbox' ? e.target.checked : e.target.value }));

  const handleSubmit = (e) => {
    e.preventDefault();
    const lat = parseFloat(form.lat);
    const lng = parseFloat(form.lng);
    if (!form.title.trim()) return setError('A title is required.');
    if (!Number.isFinite(lat) || lat < -90 || lat > 90) return setError('Latitude must be between -90 and 90.');
    if (!Number.isFinite(lng) || lng < -180 || lng > 180) return setError('Longitude must be between -180 and 180.');

    onSave({
      status: 'draft',
      ...project,
      id: project?.id || newProjectId(),
      title: form.title.trim(),
      method: form.method,
      category_id: form.categoryId,
      categoryId: form.categoryId,
      pin_color: getCategoryColor(form.categoryId),
      location: form.location.trim(),
      lat,
      lng,
      public_summary: form.public_summary,
      show_on_map: form.show_on_map,
    });
  };

  return (
    <div className="p-modal-backdrop" onClick={onClose}>
      <div className="p-modal" style={{ maxWidth: '560px' }} onClick={(e) => e.stopPropagation()}>
        <div className="p-modal-header">
          <h3 style={{ fontSize: '1rem', fontWeight: 700 }}>{isNew ? 'New Map Entry' : 'Edit Map Entry'}</h3>
          <button type="button" onClick={onClose} className="p-btn p-btn-secondary p-btn-sm" aria-label="Close"><X size={14} /></button>
        </div>

        <form onSubmit={handleSubmit}>
          <div className="p-modal-body" style={{ display: 'flex', flexDirection: 'column', gap: '12px', maxHeight: '70vh', overflowY: 'auto' }}>
            {error && <div style={{ background: '#FEF2F2', border: '1px solid #FECACA', color: '#B91C1C', padding: '8px 12px', borderRadius: '8px', fontSize: '0.8rem' }}>{error}</div>}

            <div>
              <label className="p-label">Title</label>
              <input className="p-input" value={form.title} onChange={set('title')} placeholder="e.g. Timmins Gold Target Survey" />
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
              <div>
                <label className="p-label">Method</label>
                <select className="p-select" value={form.method} onChange={set('method')}>
                  {[...new Set([form.method, ...METHOD_OPTIONS])].map((m) => <option key={m} value={m}>{m}</option>)}
                </select>
              </div>
              <div>
                <label className="p-label">Category (pin colour)</label>
                <select className="p-select" value={form.categoryId} onChange={set('categoryId')}>
                  {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                </select>
              </div>
            </div>

            <div>
              <label className="p-label">Location</label>
              <input className="p-input" value={form.location} onChange={set('location')} placeholder="e.g. Timmins, ON, Canada" />
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
              <div>
                <label className="p-label">Latitude</label>
                <input className="p-input" inputMode="decimal" value={form.lat} onChange={set('lat')} />
              </div>
              <div>
                <label className="p-label">Longitude</label>
                <input className="p-input" inputMode="decimal" value={form.lng} onChange={set('lng')} />
              </div>
            </div>

            <div>
              <label className="p-label">Public description (shown on the map)</label>
              <textarea className="p-textarea" rows={3} value={form.public_summary} onChange={set('public_summary')} />
            </div>

            <label style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '0.82rem', cursor: 'pointer' }}>
              <input type="checkbox" checked={form.show_on_map} onChange={set('show_on_map')} /> Show pin on the public map
            </label>
          </div>

          <div className="p-modal-footer">
            <button type="button" onClick={onClose} className="p-btn p-btn-secondary">Cancel</button>
            <button type="submit" className="p-btn p-btn-primary" style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
              <Save size={13} /> {isNew ? 'Save as Draft' : 'Save Draft'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
