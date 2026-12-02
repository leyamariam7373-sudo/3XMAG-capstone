/** Form controls of the content manager: one for images, one for text. */
import React, { useEffect, useRef, useState } from 'react';
import { UploadCloud, Trash2, ImageOff } from 'lucide-react';

/**
 * A box that is filled in with the built-in wording until something else is saved. Only a change is stored: while the
 * text equals the original, nothing is saved. Emptying the box leaves it empty to type in, and the original returns
 * when the box is left.
 */
function useFilled(saved, original, save) {
  const blank = saved !== '' && saved.trim() === ''; // left empty on purpose (saved as blank space)
  return {
    shown: saved === '' ? original : (blank ? '' : saved),
    emptied: blank && original !== '',
    // emptying a box that has built-in wording keeps it empty on the website; the original returns only on Restore
    onChange: (e) => { const text = e.target.value; save(text === original ? '' : (text === '' && original !== '' ? ' ' : text)); },
    onBlur: () => {},
  };
}

/** Image dropzone: thumbnail (click to replace), drag and drop, upload button, size hint and SEO alt text. */
export function ImageField({ field, item, onImageUpload, onAltChange, onReset, footer }) {
  const inputRef = useRef(null);
  const [dragging, setDragging] = useState(false);
  const value = item?.draft ?? '';
  const unpublished = item && (item.draft !== item.published || item.alt !== item.publishedAlt);
  const altId = `alt-${field.key}`;
  const alt = useFilled(item?.alt ?? '', field.alt || '', (text) => onAltChange(field.section, field.key, text));
  const picture = value || field.def; // what the website is showing now

  const take = (files) => {
    const file = files?.[0];
    if (file) onImageUpload(file, field.section, field.key);
  };

  return (
    <div className="cms-image" id={`field-${field.key}`}>
      <div className="cms-field-head">
        <span className="p-label">{field.label}</span>
        {unpublished && <span className="cms-dot" title="Unpublished change">Draft</span>}
      </div>

      <button
        type="button"
        className={`cms-drop ${dragging ? 'is-dragging' : ''} ${field.gallery === 'brand' ? 'is-logo' : ''}`}
        title="Click to choose a file, or drop one here"
        onClick={() => inputRef.current?.click()}
        onDragOver={(e) => { e.preventDefault(); setDragging(true); }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => { e.preventDefault(); setDragging(false); take(e.dataTransfer.files); }}
      >
        {picture ? (
          <img src={picture} alt={alt.shown} />
        ) : (
          <span className="cms-drop-empty"><ImageOff size={20} /> Not set: click or drop image to upload</span>
        )}
        <span className="cms-drop-overlay"><UploadCloud size={16} /> {dragging ? 'Drop to upload' : 'Click or drop to replace'}</span>
      </button>

      <input
        ref={inputRef}
        type="file"
        accept="image/*"
        style={{ display: 'none' }}
        onChange={(e) => { take(e.target.files); e.target.value = ''; }}
      />

      <div className="cms-image-actions">
        <button type="button" className="p-btn p-btn-secondary p-btn-sm" onClick={() => inputRef.current?.click()}>
          <UploadCloud size={13} /> Upload / Replace
        </button>
        {value !== '' && (
          <button type="button" className="p-btn p-btn-secondary p-btn-sm" onClick={() => onReset(field.key)}>
            <Trash2 size={13} /> {field.def ? 'Use the built-in picture' : 'Remove image'}
          </button>
        )}
      </div>
      <p className="cms-help">{field.hint}. JPG, PNG, WebP or SVG up to 10 MB.{field.note ? ` ${field.note}` : ''}
        {!value && (field.def ? ' This is the built-in picture.' : ' While empty, nothing is shown on the website.')}</p>

      <label className="cms-help" htmlFor={altId}>SEO alt text</label>
      <input
        id={altId}
        type="text"
        className="p-input cms-input-sm"
        value={alt.shown}
        onChange={alt.onChange}
        onBlur={alt.onBlur}
      />
      {footer}
    </div>
  );
}

export function TextField({ field, item, onChange }) {
  const value = item?.draft ?? '';
  const unpublished = item && item.draft !== item.published;
  // Every box in every section wraps and can be dragged taller, and Enter starts a new line. Only web addresses stay on
  // one line, because a line break would break the link.
  const oneLine = field.key.endsWith('_url') || field.key.endsWith('.url');
  const multiline = !oneLine || (field.def || '').length > 55;
  const id = `input-${field.key}`;
  const box = useFilled(value, field.def || '', (text) => onChange(field.section, field.key, text));
  // A text box opens tall enough to show all its words, and grows as they are typed; it can still be dragged taller.
  const areaRef = useRef(null);
  const fit = () => { const el = areaRef.current; if (el) { el.style.height = 'auto'; el.style.height = `${el.scrollHeight + 2}px`; } };
  useEffect(() => { fit(); }, [box.shown, multiline]);
  useEffect(() => { window.addEventListener('resize', fit); return () => window.removeEventListener('resize', fit); }, []);
  const over = field.max && box.shown.length > field.max;
  // sized to the text
  // a short line of wording gets a one-line box (it grows when more lines are typed); longer texts open taller
  // Every box is as small as its words need: one line, growing as lines are added or the words wrap.
  const compact = true;
  const rows = 1;
  // a short hint that used to sit greyed inside an optional box
  const hint = !field.def && field.suggestion && field.suggestion !== 'Optional' ? `${field.suggestion}.` : '';

  return (
    <div className="cms-text" id={`field-${field.key}`}>
      <div className="cms-field-head">
        <label className="p-label" htmlFor={id}>{field.label}</label>
        <span className={`cms-help cms-count ${over ? 'is-over' : ''}`}>
          {unpublished && <span className="cms-dot" title="Unpublished change">Draft</span>}
          {over && `${box.shown.length} / ${field.max}: too long`}
          {value !== '' && (
            <button type="button" className="cms-link" onClick={() => onChange(field.section, field.key, '')}>{field.def ? 'Restore original' : 'Clear'}</button>
          )}
        </span>
      </div>
      {multiline ? (
        <textarea
          ref={areaRef} id={id} rows={rows} className={`p-textarea${compact ? ' is-compact' : ''}`} value={box.shown} onBlur={box.onBlur}
          onChange={oneLine ? (e) => box.onChange({ target: { value: e.target.value.split('\n').join(' ') } }) : box.onChange}
          onKeyDown={oneLine ? (e) => { if (e.key === 'Enter') e.preventDefault(); } : undefined}
        />
      ) : (
        <input id={id} type="text" className="p-input" value={box.shown} onChange={box.onChange} onBlur={box.onBlur} />
      )}
      {(field.help || hint || (!field.def && !value)) && (
        <div className="cms-field-foot">
          <span className="cms-help">
            {field.help}
            {hint && ` ${hint}`}
            {!field.def && !value && ' Optional: hidden on the website while empty.'}
          </span>
        </div>
      )}
    </div>
  );
}
