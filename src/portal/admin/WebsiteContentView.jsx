import React, { useEffect, useMemo, useState } from 'react';
import { usePortalMockState } from '../../context/PortalMockStateContext';
import {
  EDITOR_SECTIONS, GLOBAL_GROUPS, FIELDS, IMAGE_FIELDS, storeSectionFor, teamOrder,
} from '../../content/siteContentSchema.js';
import { getItem, listChanges, readValue } from '../../content/contentModel.js';
import { ImageField, TextField } from './content/fields';
import PreviewPane, { DEVICES } from './content/PreviewPane';
import { prepareImage } from './content/imageFile.js';
import './content/contentManager.css';
import {
  LayoutList, Images, Globe, Send, Eye, EyeOff, Monitor, Tablet, Smartphone, CheckCircle2, AlertTriangle, X, ArrowRight, ArrowUp, ArrowDown, ChevronDown, Search,
} from 'lucide-react';

const MODES = [
  { id: 'editor', label: 'Section Editor', icon: LayoutList },
  { id: 'gallery', label: 'Media Gallery', icon: Images },
  { id: 'global', label: 'Global & SEO', icon: Globe },
];

const DEVICE_ICONS = { desktop: Monitor, tablet: Tablet, mobile: Smartphone };


// A field with its store section, as the controls expect it.
const withSection = (field) => ({ ...field, section: storeSectionFor(field.key) });

// Where the preview goes for a tab. A tab about the single case study page opens the first published one.
const sectionTarget = (sectionId, tabId, projects = []) => {
  const section = EDITOR_SECTIONS.find((s) => s.id === sectionId);
  const tab = section.tabs.find((t) => t.id === tabId) || section.tabs[0];
  const slug = tab.firstCase ? projects.find((p) => p.show_on_map && p.slug && p.case_study_type !== 'none')?.slug : undefined;
  return { route: tab.route, anchor: tab.anchor, slug };
};

export default function WebsiteContentView({ openKey = null, onOpened = () => {} }) {
  const { siteContent, updateContentDraft, discardContentDraft, publishAllContent, storageWarning, projectsApi } = usePortalMockState();

  const [mode, setMode] = useState('editor');
  const [sectionId, setSectionId] = useState('header');
  const [tabId, setTabId] = useState('logos');
  const [openPage, setOpenPage] = useState('header'); // the page whose parts are listed in the side list
  const [previewOpen, setPreviewOpen] = useState(true);
  const [device, setDevice] = useState('desktop');
  const [target, setTarget] = useState(() => sectionTarget('header', 'logos'));
  const [notice, setNotice] = useState(null); // { text, error }
  const [changesOpen, setChangesOpen] = useState(false);
  const [publishing, setPublishing] = useState(false);
  const [jumpKey, setJumpKey] = useState(null);
  const [openedPeople, setOpenedPeople] = useState([]); // team places opened for editing
  const [reveal, setReveal] = useState(null); // the item the preview should scroll to
  const [query, setQuery] = useState('');
  const [searchOpen, setSearchOpen] = useState(false);

  const changes = useMemo(() => listChanges(siteContent), [siteContent]);
  const section = EDITOR_SECTIONS.find((s) => s.id === sectionId);
  const tab = section.tabs.find((t) => t.id === tabId) || section.tabs[0];

  useEffect(() => {
    if (!notice) return undefined;
    const timer = setTimeout(() => setNotice(null), notice.error ? 8000 : 3500);
    return () => clearTimeout(timer);
  }, [notice]);

  // Selecting a box takes the preview to its words or picture.
  const revealField = (key) => {
    const field = FIELDS[key];
    if (!field || field.editor.global) return;
    const value = String(readValue(siteContent, key, 'draft') || '');
    if (value) setReveal({ kind: field.type === 'image' ? 'image' : 'text', value, within: EDITOR_SECTIONS.find((s) => s.id === field.editor.section)?.tabs.find((t) => t.id === field.editor.tab)?.anchor, n: Date.now() });
  };

  // After "Jump to section": bring that field into view and highlight it.
  useEffect(() => {
    if (!jumpKey || mode !== 'editor') return undefined;
    revealField(jumpKey);
    const el = document.getElementById(`field-${jumpKey}`);
    if (!el) return undefined;
    el.scrollIntoView({ behavior: 'smooth', block: 'center' });
    el.classList.add('cms-flash');
    const timer = setTimeout(() => { el.classList.remove('cms-flash'); setJumpKey(null); }, 1700);
    return () => clearTimeout(timer);
  }, [jumpKey, mode, sectionId, tabId]);

  /* ── content changes (the preview pane forwards every change to the frame) ── */
  const handleDraftChange = (sec, key, value) => {
    // a person being edited stays listed, even while their boxes are empty
    const person = FIELDS[key]?.person;
    if (person) setOpenedPeople((list) => (list.includes(person) ? list : [...list, person]));
    updateContentDraft(sec, key, value);
  };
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

  const handleResetImage = (key) => handleDraftChange(FIELDS[key].section, key, '');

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
    setOpenPage(nextSection);
    setTarget(sectionTarget(nextSection, t, projectsApi?.items));
  };

  // Clicking a page opens or closes its list of parts; opening another page goes to its first part.
  const togglePage = (page) => {
    if (page.tabs.length > 1 && openPage === page.id) setOpenPage(null);
    else if (page.id === sectionId) setOpenPage(page.id);
    else openSection(page.id);
  };

  const jumpTo = (field) => {
    if (field.editor.global) {
      setMode('global');
      return;
    }
    setMode('editor');
    openSection(field.editor.section, field.editor.tab);
    setTarget((t) => ({ ...t, anchor: '' })); // the preview goes to the item itself, not the top of the part
    setJumpKey(field.key);
  };

  // the dashboard's "Open" on a waiting change: go to that box once
  useEffect(() => {
    if (openKey && FIELDS[openKey]) jumpTo(FIELDS[openKey]);
    if (openKey) onOpened();
  }, [openKey]); // eslint-disable-line react-hooks/exhaustive-deps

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

  // Team places are listed once they hold something, or after "Add team member" is pressed.
  const personFields = (n) => EDITOR_SECTIONS.flatMap((s) => s.tabs.flatMap((t) => t.fields)).filter((f) => f.person === n);
  const personInUse = (n) => openedPeople.includes(n) || personFields(n).some((f) => f.def || readValue(siteContent, f.key, 'editor'));
  const listedImages = IMAGE_FIELDS.filter((f) => !f.person || personInUse(f.person));
  const galleryImages = listedImages;

  const people = [...new Set(tab.fields.filter((f) => f.person).map((f) => f.person))];
  const nextPerson = people.find((n) => !personInUse(n));
  // the people on screen, in the order the website shows them
  const shownPeople = teamOrder(readValue(siteContent, 'about.team_order', 'editor')).filter((n) => people.includes(n) && personInUse(n));
  const saveOrder = (list) => {
    // nothing needs saving while people are still in the order they were added
    const asAdded = list.every((n, i) => i === 0 || n > list[i - 1]);
    updateContentDraft(storeSectionFor('about.team_order'), 'about.team_order', asAdded ? '' : list.join(','));
  };
  const movePerson = (n, step) => {
    const list = [...shownPeople];
    const from = list.indexOf(n);
    [list[from], list[from + step]] = [list[from + step], list[from]];
    saveOrder(list);
  };
  const addPerson = (n) => {
    setOpenedPeople((list) => [...list, n]);
    saveOrder([...shownPeople, n]); // new people go to the end
  };
  const removePerson = (n) => {
    personFields(n).forEach((f) => updateContentDraft(storeSectionFor(f.key), f.key, ''));
    setOpenedPeople((list) => list.filter((x) => x !== n));
    saveOrder(shownPeople.filter((x) => x !== n));
  };
  // ── search: every box on the site, by its name, the box it sits in, or its words ──
  const oneLine = (text) => String(text || '').replace(/\s+/g, ' ').trim();
  const searchIndex = useMemo(() => {
    const rows = [];
    for (const s of EDITOR_SECTIONS) {
      for (const t of s.tabs) {
        for (const b of t.boxes) {
          for (const f of b.fields) {
            if (f.shared || f.card === 'hidden' || (f.person && !personInUse(f.person))) continue;
            rows.push({ key: f.key, label: f.label, tabKey: `${s.id}/${t.id}`, where: `${s.label}${s.tabs.length > 1 ? ` › ${t.label}` : ''}`, box: b.title, words: f.type === 'image' ? '' : String(readValue(siteContent, f.key, 'draft') || ''), src: f.type === 'image' ? String(readValue(siteContent, f.key, 'draft') || f.def || '') : '' });
          }
        }
      }
    }
    for (const g of GLOBAL_GROUPS) for (const f of g.fields) rows.push({ key: f.key, label: f.label, where: 'Global & SEO', box: g.label, words: String(readValue(siteContent, f.key, 'draft') || '') });
    return rows;
  }, [siteContent, openedPeople]); // eslint-disable-line react-hooks/exhaustive-deps
  const results = useMemo(() => {
    const terms = query.toLowerCase().split(/\s+/).filter(Boolean);
    if (query.trim().length < 2) return [];
    return searchIndex.filter((r) => { const hay = `${r.label} ${r.box} ${r.where} ${r.words}`.toLowerCase(); return terms.every((t) => hay.includes(t)); }).slice(0, 10);
  }, [query, searchIndex]);
  // A click in the preview: find the box whose words or picture were clicked and open it.
  const handlePreviewClick = ({ texts = [], images = [], direct }) => {
    const plain = (s) => String(s || '').replace(/\*/g, '').replace(/\s+/g, ' ').trim().toLowerCase();
    const here = `${sectionId}/${tab.id}`;
    const best = (rows) => rows.find((r) => r.tabKey === here) || rows[0];
    const path = (u) => { if (!u) return ''; if (u.startsWith('data:')) return u; try { return decodeURIComponent(new URL(u, window.location.origin).pathname); } catch { return u; } };
    const byImage = (list) => { for (const src of list) { const hit = best(searchIndex.filter((r) => r.src && path(r.src) === path(src))); if (hit) return hit; } return null; };
    let hit = direct ? byImage(images.slice(0, 1)) : null;
    if (!hit) {
      for (const words of texts) { // the clicked element first, then what holds it
        const w = plain(words);
        hit = best(searchIndex.filter((r) => !r.src && plain(r.words) === w && w));
        if (hit) break;
      }
    }
    if (!hit) {
      for (const words of texts.slice(0, 3)) { // a line made of several boxes (for example a tile's name and line)
        const w = plain(words);
        const inside = searchIndex.filter((r) => !r.src && plain(r.words).length >= 4 && w.includes(plain(r.words))).sort((a, b) => plain(b.words).length - plain(a.words).length);
        hit = best(inside.filter((r) => plain(r.words).length === plain(inside[0]?.words).length));
        if (hit) break;
      }
    }
    if (!hit) hit = byImage(images);
    if (!hit) return;
    const field = FIELDS[hit.key];
    if (!field) return;
    if (!field.editor.global && field.editor.section === sectionId && field.editor.tab === tab.id && mode === 'editor') setJumpKey(hit.key); // same part: do not move the preview
    else jumpTo(field);
    if (field.editor.global) setTimeout(() => document.getElementById(`group-${field.editor.global}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 60);
  };
  const pickResult = (r) => {
    setQuery('');
    setSearchOpen(false);
    jumpTo(FIELDS[r.key]);
    if (FIELDS[r.key]?.editor.global) setTimeout(() => document.getElementById(`group-${FIELDS[r.key].editor.global}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 60);
  };

  // inside a person's own card the labels do not need to say which person
  const shortLabel = (f) => (f.type === 'image' ? 'Photo' : f.label.replace(/^Person \d+: /, '').replace(/^./, (ch) => ch.toUpperCase()));

  return (
    <div className="cms">
      <div className="portal-page-header" style={{ marginBottom: 0 }}>
        <div>
          <h1>Website Content</h1>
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

        <div className="cms-search">
          <Search size={14} aria-hidden="true" />
          <input
            type="search" placeholder="Search every box…" aria-label="Search every box" value={query}
            onChange={(e) => { setQuery(e.target.value); setSearchOpen(true); }}
            onFocus={() => setSearchOpen(true)}
            onBlur={() => setTimeout(() => setSearchOpen(false), 150)}
            onKeyDown={(e) => { if (e.key === 'Escape') { setQuery(''); setSearchOpen(false); } else if (e.key === 'Enter' && results[0]) pickResult(results[0]); }}
          />
          {searchOpen && query.trim().length >= 2 && (
            <ul className="cms-search-results" role="listbox">
              {results.length === 0 && <li className="cms-search-none">No box matches "{query.trim()}".</li>}
              {results.map((r) => (
                <li key={r.key}>
                  <button type="button" onMouseDown={(e) => e.preventDefault()} onClick={() => pickResult(r)}>
                    <strong>{r.label}</strong>
                    <span>{r.where} · {r.box}</span>
                    {r.words && <em>{oneLine(r.words).slice(0, 80)}</em>}
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="cms-bar-actions">
          <button type="button" className={`cms-counter p-badge ${changes.length ? 'p-badge-amber' : 'p-badge-green'}`} onClick={() => setChangesOpen(true)} title="Review unpublished changes">
            <span className="p-badge-dot" /> {changes.length ? `${changes.length} unpublished change${changes.length === 1 ? '' : 's'}` : 'All changes published'}
          </button>
          <button type="button" className="p-btn p-btn-secondary" onClick={() => setPreviewOpen(!previewOpen)} aria-pressed={previewOpen}>
            {previewOpen ? <EyeOff size={14} /> : <Eye size={14} />} {previewOpen ? 'Hide preview' : 'Show preview'}
          </button>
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
        <div className={`cms-grid ${previewOpen && mode !== 'gallery' ? 'preview-open' : ''} ${mode === 'gallery' ? 'is-gallery' : ''}`}>
          {/* ── Left: sections / filters / groups ── */}
          {mode !== 'gallery' && <nav className="cms-panel cms-nav" aria-label="Content navigation">
            {mode === 'editor' && (
              <>
                {EDITOR_SECTIONS.map((s) => {
                  const many = s.tabs.length > 1;
                  const open = many && openPage === s.id;
                  const current = s.id === sectionId;
                  return (
                    <div className="cms-page" key={s.id}>
                      <button type="button" className={current ? (many ? 'is-current' : 'is-active') : ''} aria-expanded={many ? open : undefined} onClick={() => togglePage(s)}>
                        {s.label}{many && <ChevronDown size={13} aria-hidden="true" />}
                      </button>
                      {open && (
                        <div className="cms-subnav">
                          {s.tabs.map((t) => (
                            <button key={t.id} type="button" className={current && t.id === tab.id ? 'is-active' : ''} onClick={() => openSection(s.id, t.id)}>{t.label}</button>
                          ))}
                        </div>
                      )}
                    </div>
                  );
                })}
              </>
            )}
            {mode === 'global' && (
              <>
                {GLOBAL_GROUPS.map((g) => (
                  <button key={g.id} type="button" onClick={() => openGlobalGroup(g)}>{g.label}</button>
                ))}
              </>
            )}
          </nav>}

          {/* ── Middle: editor ── */}
          <section className="cms-panel cms-editor" key={`${mode}-${sectionId}-${tab.id}`} onFocus={(e) => { const box = e.target.closest?.('[id^="field-"]'); if (box && mode === 'editor') revealField(box.id.slice(6)); }}>
            {mode === 'editor' && (
              <>
                <header>
                  <h2>{section.tabs.length > 1 ? `${section.label} › ${tab.label}` : section.label}</h2>
                </header>
                {tab.boxes.map(({ title, fields }) => {
                  const shown = fields.filter((f) => !f.person && f.card !== 'hidden');
                  return shown.length === 0 ? null : (
                    <div className="cms-card" key={title}>
                      <h3>{title}</h3>
                      <div className="cms-stack">{shown.map(control)}</div>
                    </div>
                  );
                })}
                {shownPeople.map((n, i) => (
                  <div className="cms-card" key={`person-${n}`}>
                    <h3>{readValue(siteContent, `about.team${n}_name`, 'draft') || 'New person'}</h3>
                    {shownPeople.length > 1 && (
                      <div style={{ display: 'flex', gap: 8, marginBottom: 12 }}>
                        <button type="button" className="p-btn p-btn-secondary p-btn-sm" disabled={i === 0} onClick={() => movePerson(n, -1)}><ArrowUp size={12} /> Move up</button>
                        <button type="button" className="p-btn p-btn-secondary p-btn-sm" disabled={i === shownPeople.length - 1} onClick={() => movePerson(n, 1)}><ArrowDown size={12} /> Move down</button>
                      </div>
                    )}
                    <div className="cms-stack">{tab.fields.filter((f) => f.person === n).map((f) => control({ ...f, label: shortLabel(f) }))}</div>
                    {/* the first place has built-in text, so it is edited rather than removed */}
                    {!tab.fields.some((f) => f.person === n && f.def) && (
                      <button type="button" className="p-btn p-btn-secondary p-btn-sm" style={{ alignSelf: 'flex-start', marginTop: 12 }} onClick={() => removePerson(n)}>Remove this person</button>
                    )}
                  </div>
                ))}
                {people.length > 0 && (
                  <div className="cms-card">
                    {nextPerson
                      ? <button type="button" className="p-btn p-btn-primary p-btn-sm" style={{ alignSelf: 'flex-start' }} onClick={() => addPerson(nextPerson)}>Add team member</button>
                      : <p className="cms-help">All {people.length} team places are in use.</p>}
                  </div>
                )}
              </>
            )}

            {mode === 'gallery' && (
              <>
                <header>
                  <h2>Media Gallery</h2>
                </header>
                {[...new Set(galleryImages.map((f) => `${FIELDS[f.key].editor.sectionLabel} · ${FIELDS[f.key].editor.tabLabel}`))].map((where) => (
                  <div className="cms-gallery-group" key={where}>
                    <h3>{where}</h3>
                    <div className="cms-media">
                      {galleryImages.filter((f) => `${FIELDS[f.key].editor.sectionLabel} · ${FIELDS[f.key].editor.tabLabel}` === where).map((field) => {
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
                  </div>
                ))}
              </>
            )}

            {mode === 'global' && (
              <>
                <header>
                  <h2>Global &amp; SEO</h2>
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
          {previewOpen && mode !== 'gallery' && (
            <div className="cms-panel cms-preview">
              <div className="cms-preview-bar">
                <span>Preview</span>
                <div className="cms-segment" aria-label="Preview width">
                  {Object.entries(DEVICES).map(([id, d]) => {
                    const Icon = DEVICE_ICONS[id];
                    return (
                      <button key={id} type="button" className={device === id ? 'is-active' : ''} onClick={() => setDevice(id)} title={`${d.label}: ${d.width} × ${d.height} screen`}>
                        <Icon size={13} /> {d.label}
                      </button>
                    );
                  })}
                </div>
              </div>
              <PreviewPane content={siteContent} target={target} device={device} onPick={handlePreviewClick} reveal={reveal} />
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
