/**
 * Case Studies manager. Two kinds: a written case study with its own page, or a link to a report published elsewhere.
 * Lifecycle: draft, preview, publish, archive, bin / restore, permanent delete.
 */
import React, { useState } from 'react';
import { Plus } from 'lucide-react';
import { usePortalMockState } from '../../context/PortalMockStateContext';
import { useCategories } from '../../context/CategoryContext';
import {
  MODES, SECTOR_BY_ROUTE, toSnapshot, emptyCaseStudy, slugify, prefillFromProject, saveProblems, publishProblems,
} from '../../content/caseStudyModel.js';
import { previewList } from '../../content/lifecycle.js';
import { ImageField } from './content/fields';
import { prepareImage } from './content/imageFile.js';
import { useRecordEditor } from './records/useRecordEditor.js';
import { StatusTabs, StateBadge, LifecycleBar, ConfirmDialog, Notice, LoadProblem, RecordPreview, binnedOn } from './records/RecordControls';

// A web address is made from the title the first time a case study is saved, and never changes afterwards.
const withSlug = (study) => (study.slug ? study : { ...study, slug: slugify(study.title, study.id) });

const IMAGES = {
  cover_image: { label: 'Cover photo', alt: 'cover_alt', hint: 'Recommended 1600 × 900' },
  heatmap_image: { label: 'Survey heatmap (magnetic / LiDAR)', alt: 'heatmap_alt', hint: 'Recommended 1600 × 900' },
};

export default function CaseStudiesView() {
  const { caseStudiesApi, projectsApi } = usePortalMockState();
  const { categories, getCategoryName, getCategoryColor } = useCategories();
  const editor = useRecordEditor(caseStudiesApi, { toSnapshot, saveProblems, publishProblems, prepare: withSlug });
  const { form, stored, tab, set } = editor;
  const [preview, setPreview] = useState(false);

  const locked = form ? !['draft', 'published'].includes(stored?.status || 'draft') : false;
  const external = form?.mode === 'external';

  const input = (field, label, props = {}) => (
    <div>
      <label className="p-label" htmlFor={`cs-${field}`}>{label}</label>
      <input id={`cs-${field}`} className="p-input" type="text" disabled={locked} value={form[field] || ''} onChange={(e) => set(field, e.target.value)} {...props} />
    </div>
  );
  const area = (field, label, rows = 4, placeholder = '') => (
    <div>
      <label className="p-label" htmlFor={`cs-${field}`}>{label}</label>
      <textarea id={`cs-${field}`} className="p-textarea" rows={rows} disabled={locked} placeholder={placeholder} value={form[field] || ''} onChange={(e) => set(field, e.target.value)} />
    </div>
  );
  const image = (field) => {
    const { label, alt, hint } = IMAGES[field];
    const control = { key: field, section: 'case', label, def: '', alt: '', hint, gallery: 'cases' };
    const item = { draft: form[field] || '', published: form[field] || '', alt: form[alt] || '', publishedAlt: form[alt] || '' };
    return (
      <ImageField
        field={control}
        item={item}
        onImageUpload={async (file) => {
          if (locked) return;
          try { set(field, await prepareImage(file, 'cases')); } catch (err) { editor.setNotice({ text: err.message, error: true }); }
        }}
        onAltChange={(_s, _k, value) => set(alt, value)}
        onReset={() => set(field, '')}
      />
    );
  };

  const autoFill = (projectId) => {
    const project = projectsApi.items.find((p) => p.id === projectId);
    if (!project) return;
    editor.setForm((f) => prefillFromProject(f, project));
    editor.setNotice({ text: `Filled in from "${project.title}". Check the details, then save.` });
  };

  const views = () => {
    const sectorRoute = Object.entries(SECTOR_BY_ROUTE).find(([, c]) => c === form.sector)?.[0];
    const draft = withSlug(form);
    return [
      { id: 'article', label: external ? 'Report page' : 'Article', target: { route: 'case-studies', anchor: 'top', slug: draft.slug } },
      { id: 'grid', label: 'Case studies page', target: { route: 'case-studies', anchor: 'top', slug: '' } },
      { id: 'home', label: 'Home page', target: { route: 'home', anchor: 'cases' } },
      ...(sectorRoute ? [{ id: 'sector', label: 'Industry page', target: { route: sectorRoute, anchor: 'related-cases' } }] : []),
    ];
  };

  return (
    <div className="rec-page">
      <div className="portal-page-header" style={{ marginBottom: 0 }}>
        <div>
          <h1>Case Studies</h1>
          <p className="portal-page-subtitle">Write a case study or link to a published report. Published ones appear on the Case Studies page, home page and industry pages.</p>
        </div>
        <button type="button" className="p-btn p-btn-primary p-btn-sm" onClick={() => editor.open(emptyCaseStudy())}><Plus size={13} /> New Case Study</button>
      </div>

      <LoadProblem api={caseStudiesApi} />
      <Notice notice={editor.notice} />

      <div className="rec-layout">
        <div className="p-card rec-side">
          <StatusTabs tab={tab} counts={editor.counts} onChange={editor.setTab} />
          <div className="rec-scroll">
            {editor.visible.length === 0 && <div className="rec-empty">{caseStudiesApi.loaded ? 'Nothing here.' : 'Loading…'}</div>}
            {editor.visible.map((s) => (
              <button key={s.id} type="button" className={`rec-item ${form?.id === s.id ? 'is-active' : ''}`} onClick={() => editor.open(s)}>
                <strong><span className="rec-dot" style={{ background: getCategoryColor(s.sector) }} /> {s.title}</strong>
                <span>{s.mode === 'external' ? 'External report' : 'Written case study'} · {s.sector ? getCategoryName(s.sector) : 'No sector'}</span>
                {s.status === 'binned' ? <span>{binnedOn(s)}</span> : <StateBadge record={s} toSnapshot={toSnapshot} />}
              </button>
            ))}
          </div>
        </div>

        <div className="p-card rec-editor">
          {!form && <div className="rec-empty">Select a case study, or create a new one.</div>}
          {form && (
            <div className="rec-form">
              <div className="rec-editor-head">
                <h2>{form.title || 'New case study'}</h2>
                <StateBadge record={{ ...(stored || form) }} toSnapshot={toSnapshot} />
              </div>

              <div className="rec-row">
                <div>
                  <span className="p-label">Type</span>
                  <div className="cms-segment">
                    {MODES.map((m) => (
                      <button key={m.id} type="button" disabled={locked} className={form.mode === m.id ? 'is-active' : ''} onClick={() => set('mode', m.id)}>{m.label}</button>
                    ))}
                  </div>
                </div>
                <div>
                  <label className="p-label" htmlFor="cs-autofill">Auto-Fill from Existing Project…</label>
                  <select id="cs-autofill" className="p-select" value="" disabled={locked} onChange={(e) => autoFill(e.target.value)}>
                    <option value="">Choose a project</option>
                    {projectsApi.items.filter((p) => p.status !== 'binned').map((p) => <option key={p.id} value={p.id}>{p.title}</option>)}
                  </select>
                </div>
              </div>

              {input('title', 'Title')}
              <div className="rec-row">
                <div>
                  <label className="p-label" htmlFor="cs-sector">Sector</label>
                  <select id="cs-sector" className="p-select" disabled={locked} value={form.sector || ''} onChange={(e) => set('sector', e.target.value)}>
                    <option value="">No sector</option>
                    {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                  </select>
                </div>
                {input('organization', 'Organization / client name', { placeholder: 'Only if the client agreed to be named' })}
                {input('survey_date', external ? 'Date' : 'Survey date', { type: 'date' })}
              </div>

              {external ? (
                <>
                  {input('external_url', 'External report URL (web page or PDF)', { type: 'url', placeholder: 'https://…' })}
                  {area('summary', 'Short description (optional)', 2)}
                  <div className="cms-media">{image('cover_image')}</div>
                </>
              ) : (
                <>
                  <div className="rec-row">
                    {input('method', 'Survey method')}
                    {input('location', 'Location')}
                  </div>
                  <div className="rec-row">
                    {input('flight_altitude', 'Flight altitude', { placeholder: 'e.g. 30 m AGL' })}
                    {input('sensor_array', 'Sensor array', { placeholder: 'e.g. Triaxial fluxgate magnetometer' })}
                  </div>
                  {area('summary', 'Summary abstract', 3)}
                  {area('challenge', 'Challenge', 3)}
                  {area('methodology', 'Full methodology narrative', 7)}
                  {area('results', 'Quantified results / outcomes', 4)}
                  <div className="cms-media">{image('cover_image')}{image('heatmap_image')}</div>
                </>
              )}

              <div className="rec-row">
                {input('tag', 'Tag shown on cards (optional)', { placeholder: 'Defaults to the sector name' })}
                <label className="rec-check" style={{ alignSelf: 'end', paddingBottom: 12 }}>
                  <input type="checkbox" disabled={locked} checked={Boolean(form.featured)} onChange={(e) => set('featured', e.target.checked)} /> Feature on the home page
                </label>
              </div>
              {form.slug && <p className="cms-help">Web address: /case-studies/{form.slug}</p>}

              <LifecycleBar editor={editor} toSnapshot={toSnapshot} onPreview={() => setPreview(true)} />
            </div>
          )}
        </div>
      </div>

      <ConfirmDialog confirm={editor.confirm} onClose={() => editor.setConfirm(null)} />
      {preview && form && (
        <RecordPreview
          title={form.title}
          views={views()}
          records={{ caseStudies: previewList(caseStudiesApi.items, withSlug(form), toSnapshot) }}
          onClose={() => setPreview(false)}
        />
      )}
    </div>
  );
}
