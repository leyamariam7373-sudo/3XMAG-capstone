/** Form controls of the content manager: one for images, one for text. */
import React, { useRef, useState } from 'react';
import { UploadCloud, Trash2, ImageOff } from 'lucide-react';

/**
 * A box that is filled in with the built-in wording until something else is saved. Only a change is stored: while the
 * text equals the original, nothing is saved. Emptying the box leaves it empty to type in, and the original returns
 * when the box is left.
 */
function useFilled(saved, original, save) {
  const [emptied, setEmptied] = useState(false);
  return {
    shown: saved !== '' ? saved : (emptied ? '' : original),
    emptied: emptied && saved === '' && original !== '',
    onChange: (e) => { setEmptied(e.target.value === ''); save(e.target.value === original ? '' : e.target.value); },
    onBlur: () => setEmptied(false),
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
  const multiline = field.type === 'richtext';
  const id = `input-${field.key}`;
  const box = useFilled(value, field.def || '', (text) => onChange(field.section, field.key, text));
  const over = field.max && box.shown.length > field.max;
  // sized to the text
  const rows = field.list ? Math.max(4, box.shown.split('\n').length + 1) : Math.min(7, Math.max(2, Math.ceil(box.shown.length / 70)));
  // a short hint that used to sit greyed inside an optional box
  const hint = !field.def && field.suggestion && field.suggestion !== 'Optional' ? `${field.suggestion}.` : '';

  return (
    <div className="cms-text" id={`field-${field.key}`}>
      <div className="cms-field-head">
        <label className="p-label" htmlFor={id}>{field.label}</label>
        {unpublished && <span className="cms-dot" title="Unpublished change">Draft</span>}
      </div>
      {multiline ? (
        <textarea id={id} rows={rows} className="p-textarea" value={box.shown} onChange={box.onChange} onBlur={box.onBlur} />
      ) : (
        <input id={id} type="text" className="p-input" value={box.shown} onChange={box.onChange} onBlur={box.onBlur} />
      )}
      <div className="cms-field-foot">
        <span className="cms-help">
          {field.help}
          {hint && ` ${hint}`}
          {!field.def && !value && ' Optional: hidden on the website while empty.'}
          {box.emptied && ' Left empty, the original text comes back.'}
        </span>
        <span className={`cms-help ${over ? 'is-over' : ''}`}>
          {field.max ? `${box.shown.length} / ${field.max} recommended` : `${box.shown.length} characters`}
          {value !== '' && (
            <button type="button" className="cms-link" onClick={() => onChange(field.section, field.key, '')}>{field.def ? 'Restore original' : 'Clear'}</button>
          )}
        </span>
      </div>
    </div>
  );
}
