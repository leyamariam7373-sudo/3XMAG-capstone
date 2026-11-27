import React, { useEffect, useMemo, useState } from 'react';
import { usePortalMockState } from '../../context/PortalMockStateContext';
import {
  EDITOR_SECTIONS, GLOBAL_GROUPS, FIELDS, IMAGE_FIELDS, GALLERY_FILTERS, storeSectionFor,
} from '../../content/siteContentSchema.js';
import { getItem, listChanges, readValue } from '../../content/contentModel.js';
import { ImageField, TextField } from './content/fields';
import PreviewPane, { DEVICES } from './content/PreviewPane';
import { prepareImage } from './content/imageFile.js';
import './content/contentManager.css';
import {
  LayoutList, Images, Globe, Send, Eye, EyeOff, Monitor, Tablet, Smartphone, CheckCircle2, AlertTriangle, X, ArrowRight,
} from 'lucide-react';

const MODES = [
  { id: 'editor', label: 'Section Editor', icon: LayoutList },
  { id: 'gallery', label: 'Media Gallery', icon: Images },
  { id: 'global', label: 'Global & SEO', icon: Globe },
];

const DEVICE_ICONS = { desktop: Monitor, tablet: Tablet, mobile: Smartphone };

const CARDS = [
  { id: 'media', title: 'Visual Media & Photos', className: 'cms-media' },
  { id: 'copy', title: 'Headlines & Copy', className: 'cms-stack' },
  { id: 'meta', title: 'Metrics, Badges & CTAs', className: 'cms-compact' },
];

// A field with its store section, as the controls expect it.
const withSection = (field) => ({ ...field, section: storeSectionFor(field.key) });

const sectionTarget = (sectionId, tabId) => {
  const section = EDITOR_SECTIONS.find((s) => s.id === sectionId);
  const tab = section.tabs.find((t) => t.id === tabId) || section.tabs[0];
  return { route: tab.route, anchor: tab.anchor };
};

export default function WebsiteContentView() {
  const { siteContent, updateContentDraft, discardContentDraft, publishAllContent, storageWarning } = usePortalMockState();

  const [mode, setMode] = useState('editor');
  const [sectionId, setSectionId] = useState('hero');
  const [tabId, setTabId] = useState('main');
  const [galleryFilter, setGalleryFilter] = useState('all');
  const [previewOpen, setPreviewOpen] = useState(true);
  const [device, setDevice] = useState('desktop');
  const [target, setTarget] = useState(() => sectionTarget('hero', 'main'));
  const [notice, setNotice] = useState(null); // { text, error }
  const [changesOpen, setChangesOpen] = useState(false);
  const [publishing, setPublishing] = useState(false);
  const [jumpKey, setJumpKey] = useState(null);

  const changes = useMemo(() => listChanges(siteContent), [siteContent]);
  const section = EDITOR_SECTIONS.find((s) => s.id === sectionId);
  const tab = section.tabs.find((t) => t.id === tabId) || section.tabs[0];

  useEffect(() => {
    if (!notice) return undefined;
    const timer = setTimeout(() => setNotice(null), notice.error ? 8000 : 3500);
    return () => clearTimeout(timer);
  }, [notice]);

  // After "Jump to section": bring that field into view and highlight it.
  useEffect(() => {
    if (!jumpKey || mode !== 'editor') return undefined;
    const el = document.getElementById(`field-${jumpKey}`);
    if (!el) return undefined;
    el.scrollIntoView({ behavior: 'smooth', block: 'center' });
    el.classList.add('cms-flash');
    const timer = setTimeout(() => { el.classList.remove('cms-flash'); setJumpKey(null); }, 1700);
    return () => clearTimeout(timer);
  }, [jumpKey, mode, sectionId, tabId]);

  /* ── content changes (the preview pane forwards every change to the frame) ── */
  const handleDraftChange = (sec, key, value) => updateContentDraft(sec, key, value);
  const handleAltChange = (sec, key, alt) => updateContentDraft(sec, key, undefined, alt);

  const handleImageUpload = async (file, sec, key) => {
    try {
      const dataUrl = await prepareImage(file, FIELDS[key]?.gallery);
      handleDraftChange(sec, key, dataUrl);
      setNotice({ text: `New photo added to "${FIELDS[key].label}". Publish to make it live.` });
    } catch (err) {
      setNotice({ text: err.message, error: true });
    }
  };

  const handleResetImage = (key) => handleDraftChange(FIELDS[key].section, key, FIELDS[key].def);

  const handlePublish = async () => {
    setPublishing(true);
    const { ok, count } = await publishAllContent();
    setPublishing(false);
    if (!ok) setNotice({ text: 'Nothing was published: the database did not accept the changes. Check your connection and that you are still signed in, then try again. Your drafts are kept.', error: true });
    else if (count === 0) setNotice({ text: 'Everything is already published.' });
    else setNotice({ text: `Published ${count} change${count === 1 ? '' : 's'} to the live website.` });
  };

  /* ── navigation ── */
  const openSection = (nextSection, nextTab) => {
    const chosen = EDITOR_SECTIONS.find((s) => s.id === nextSection);
    const t = nextTab || chosen.tabs[0].id;
    setSectionId(nextSection);
    setTabId(t);
    setTarget(sectionTarget(nextSection, t));
  };

  const jumpTo = (field) => {
    if (field.editor.global) {
      setMode('global');
      return;
    }
    setMode('editor');
    openSection(field.editor.section, field.editor.tab);
    setJumpKey(field.key);
  };

  const openGlobalGroup = (group) => {
    setTarget(group.seoRoute ? { route: group.seoRoute, anchor: 'top' } : { route: 'home', anchor: 'footer' });
    document.getElementById(`group-${group.id}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const control = (field) => {
    const f = withSection(field);
    const item = getItem(siteContent, f.key);
    return f.type === 'image'
      ? <ImageField key={f.key} field={f} item={item} onImageUpload={handleImageUpload} onAltChange={handleAltChange} onReset={handleResetImage} />
      : <TextField key={f.key} field={f} item={item} onChange={handleDraftChange} />;
  };

  const galleryImages = IMAGE_FIELDS.filter((f) => galleryFilter === 'all' || f.gallery === galleryFilter);

  return (
    <div className="cms">
      <div className="portal-page-header" style={{ marginBottom: 0 }}>
        <div>
          <h1>Website Content</h1>
          <p className="portal-page-subtitle">Edit every headline, paragraph and photo, preview it, then publish.</p>
        </div>
      </div>

      {/* ── Mode switcher and actions ── */}
      <div className="cms-bar">
        <div className="cms-segment" role="tablist" aria-label="Editing mode">
          {MODES.map(({ id, label, icon: Icon }) => (
            <button key={id} type="button" role="tab" aria-selected={mode === id} className={mode === id ? 'is-active' : ''} onClick={() => setMode(id)}>
              <Icon size={14} /> {label}
            </button>
          ))}
        </div>

        <div className="cms-bar-actions">
          <button type="button" className={`cms-counter p-badge ${changes.length ? 'p-badge-amber' : 'p-badge-green'}`} onClick={() => setChangesOpen(true)} title="Review unpublished changes">
            <span className="p-badge-dot" /> {changes.length ? `${changes.length} unpublished change${changes.length === 1 ? '' : 's'}` : 'All changes published'}
          </button>
          <button type="button" className="p-btn p-btn-secondary" onClick={() => setPreviewOpen(!previewOpen)} aria-pressed={previewOpen}>
            {previewOpen ? <EyeOff size={14} /> : <Eye size={14} />} {previewOpen ? 'Hide preview' : 'Show preview'}
          </button>
          {previewOpen && (
            <div className="cms-segment" aria-label="Preview width">
              {Object.entries(DEVICES).map(([id, d]) => {
                const Icon = DEVICE_ICONS[id];
                return (
                  <button key={id} type="button" className={device === id ? 'is-active' : ''} onClick={() => setDevice(id)} title={`${d.label} (${d.width ? `${d.width}px` : '100%'})`}>
                    <Icon size={13} /> {d.width ? `${d.width}px` : '100%'}
                  </button>
                );
              })}
            </div>
          )}
          <button type="button" className="p-btn p-btn-primary" onClick={handlePublish} disabled={publishing}>
            <Send size={14} /> {publishing ? 'Publishing…' : 'Publish Live'}
          </button>
        </div>
      </div>

      {notice && (
        <div className={`cms-notice ${notice.error ? 'is-error' : ''}`} role={notice.error ? 'alert' : 'status'}>
          {notice.error ? <AlertTriangle size={16} /> : <CheckCircle2 size={16} />} {notice.text}
        </div>
      )}
      {storageWarning && (
        <div className="cms-notice is-error" role="alert">
          <AlertTriangle size={16} /> This browser has no room to keep your drafts. Publish now, or they will be lost when the page is closed.
        </div>
      )}

      <div className="cms-workspace">
        <div className={`cms-grid ${previewOpen ? 'preview-open' : ''}`}>
          {/* ── Left: sections / filters / groups ── */}
          <nav className="cms-panel cms-nav" aria-label="Content navigation">
            {mode === 'editor' && (
              <>
                <div className="cms-nav-title">Site sections</div>
                {EDITOR_SECTIONS.map((s) => (
                  <button key={s.id} type="button" className={s.id === sectionId ? 'is-active' : ''} onClick={() => openSection(s.id)}>{s.label}</button>
                ))}
              </>
            )}
            {mode === 'gallery' && (
              <>
                <div className="cms-nav-title">Filter images</div>
                {GALLERY_FILTERS.map((f) => (
                  <button key={f.id} type="button" className={f.id === galleryFilter ? 'is-active' : ''} onClick={() => setGalleryFilter(f.id)}>
                    {f.label}
                    <small>{f.id === 'all' ? IMAGE_FIELDS.length : IMAGE_FIELDS.filter((i) => i.gallery === f.id).length}</small>
                  </button>
                ))}
              </>
            )}
            {mode === 'global' && (
              <>
                <div className="cms-nav-title">Global settings</div>
                {GLOBAL_GROUPS.map((g) => (
                  <button key={g.id} type="button" onClick={() => openGlobalGroup(g)}>{g.label}</button>
                ))}
              </>
            )}
          </nav>

          {/* ── Middle: editor ── */}
          <section className="cms-panel cms-editor" key={`${mode}-${sectionId}-${tab.id}`}>
            {mode === 'editor' && (
              <>
                <header>
                  <h2>{section.label}</h2>
                  <p>{section.description}</p>
                </header>
                {section.tabs.length > 1 && (
                  <div className="cms-tabs">
                    {section.tabs.map((t) => (
                      <button key={t.id} type="button" className={t.id === tab.id ? 'is-active' : ''} onClick={() => openSection(section.id, t.id)}>{t.label}</button>
                    ))}
                  </div>
                )}
                {CARDS.map((card) => {
                  const fields = tab.fields.filter((f) => f.card === card.id);
                  if (!fields.length) return null;
                  return (
                    <div className="cms-card" key={card.id}>
                      <h3>{card.title}</h3>
                      <div className={card.className}>{fields.map(control)}</div>
                    </div>
                  );
                })}
              </>
            )}

            {mode === 'gallery' && (
              <>
                <header>
                  <h2>All Media / Image Switcher</h2>
                  <p>{galleryImages.length} image{galleryImages.length === 1 ? '' : 's'}. Click or drop a file on any card to replace it.</p>
                </header>
                <div className="cms-media">
                  {galleryImages.map((field) => {
                    const f = withSection(field);
                    return (
                      <div className="cms-card" key={f.key}>
                        <ImageField
                          field={f}
                          item={getItem(siteContent, f.key)}
                          onImageUpload={handleImageUpload}
                          onAltChange={handleAltChange}
                          onReset={handleResetImage}
                          footer={(
                            <>
                              <span className="cms-gallery-tag">{FIELDS[f.key].editor.tabLabel} · {FIELDS[f.key].editor.sectionLabel}</span>
                              <button type="button" className="p-btn p-btn-secondary p-btn-sm" onClick={() => jumpTo(FIELDS[f.key])}>
                                Jump to section in editor <ArrowRight size={12} />
                              </button>
                            </>
                          )}
                        />
                      </div>
                    );
                  })}
                </div>
              </>
            )}

            {mode === 'global' && (
              <>
                <header>
                  <h2>Global &amp; SEO</h2>
                  <p>Brand titles, contact details and how each page appears in search results.</p>
                </header>
                {GLOBAL_GROUPS.map((group) => (
                  <div className="cms-card" key={group.id} id={`group-${group.id}`}>
                    <h3>{group.label}</h3>
                    <div className="cms-stack">
                      {group.seoRoute && (
                        <div className="cms-serp" aria-label="Search result preview">
                          <strong>{readValue(siteContent, `seo.${group.seoRoute}.title`, 'draft')}</strong>
                          <span>{readValue(siteContent, `seo.${group.seoRoute}.description`, 'draft')}</span>
                        </div>
                      )}
                      {group.fields.map(control)}
                    </div>
                  </div>
                ))}
              </>
            )}
          </section>

          {/* ── Right: live preview ── */}
          {previewOpen && (
            <div className="cms-panel cms-preview">
              <div className="cms-preview-bar">
                <span>Live preview (drafts)</span>
                <span className="cms-help">{DEVICES[device].label}</span>
              </div>
              <PreviewPane content={siteContent} target={target} device={device} />
            </div>
          )}
        </div>
      </div>

      {/* ── Unpublished changes ── */}
      {changesOpen && (
        <div className="p-drawer-backdrop" onClick={() => setChangesOpen(false)}>
          <div className="p-drawer" onClick={(e) => e.stopPropagation()}>
            <div className="p-drawer-header">
              <h3 style={{ fontSize: '1rem', fontWeight: 600 }}>Unpublished changes ({changes.length})</h3>
              <button type="button" onClick={() => setChangesOpen(false)} className="p-btn p-btn-secondary p-btn-sm" aria-label="Close"><X size={14} /></button>
            </div>
            <div className="p-drawer-body">
              {changes.length === 0 && <p style={{ fontSize: '0.84rem' }}>Nothing is waiting to be published.</p>}
              <div className="cms-stack" style={{ gap: 8 }}>
                {changes.map(({ key, item }) => (
                  <div className="cms-change" key={key}>
                    <div>
                      <strong>{FIELDS[key]?.label || key}</strong>
                      <span>{FIELDS[key] ? `${FIELDS[key].editor.sectionLabel} · ${FIELDS[key].editor.tabLabel}` : ''}</span>
                      {item.type !== 'image' && <span>{item.draft || '(empty)'}</span>}
                    </div>
                    <div style={{ display: 'flex', gap: 6 }}>
                      {FIELDS[key] && <button type="button" className="p-btn p-btn-secondary p-btn-sm" onClick={() => { setChangesOpen(false); jumpTo(FIELDS[key]); }}>Open</button>}
                      <button type="button" className="p-btn p-btn-danger p-btn-sm" onClick={() => discardContentDraft(key)}>Discard</button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
