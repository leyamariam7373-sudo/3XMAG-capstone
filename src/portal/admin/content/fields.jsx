/** Form controls of the content manager: one for images, one for text. */
import React, { useRef, useState } from 'react';
import { UploadCloud, Trash2, ImageOff } from 'lucide-react';

/** Image dropzone: thumbnail (click to replace), drag and drop, upload button, size hint and SEO alt text. */
export function ImageField({ field, item, onImageUpload, onAltChange, onReset, footer }) {
  const inputRef = useRef(null);
  const [dragging, setDragging] = useState(false);
  const value = item?.draft ?? '';
  const unpublished = item && (item.draft !== item.published || item.alt !== item.publishedAlt);
  const altId = `alt-${field.key}`;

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
        {value ? (
          <img src={value} alt={item?.alt || field.alt} />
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
            <Trash2 size={13} /> Remove image
          </button>
        )}
      </div>
      <p className="cms-help">{field.hint}. JPG, PNG, WebP or SVG up to 10 MB.{field.note ? ` ${field.note}` : ''}
        {!value && (field.def ? ' While empty, the website shows its built-in image.' : ' While empty, nothing is shown on the website.')}</p>

      <label className="cms-help" htmlFor={altId}>SEO alt text</label>
      <input
        id={altId}
        type="text"
        className="p-input cms-input-sm"
        placeholder={field.alt || 'Describe the image for SEO'}
        value={item?.alt ?? ''}
        onChange={(e) => onAltChange(field.section, field.key, e.target.value)}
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
  const over = field.max && value.length > field.max;
  // sized to the text, or to the placeholder while empty
  const shown = value || field.def || '';
  const rows = field.list ? Math.max(4, shown.split('\n').length + 1) : Math.min(7, Math.max(2, Math.ceil(shown.length / 70)));

  return (
    <div className="cms-text" id={`field-${field.key}`}>
      <div className="cms-field-head">
        <label className="p-label" htmlFor={id}>{field.label}</label>
        {unpublished && <span className="cms-dot" title="Unpublished change">Draft</span>}
      </div>
      {multiline ? (
        <textarea id={id} rows={rows} className="p-textarea" value={value} placeholder={field.def || field.suggestion || 'Enter description...'} onChange={(e) => onChange(field.section, field.key, e.target.value)} />
      ) : (
        <input id={id} type="text" className="p-input" value={value} placeholder={field.def || field.suggestion || 'Enter text...'} onChange={(e) => onChange(field.section, field.key, e.target.value)} />
      )}
      <div className="cms-field-foot">
        <span className="cms-help">
          {field.help}
          {!field.def && !value && ' Optional: hidden on the website while empty.'}
          {field.def && !value && ' Empty: the website shows the greyed text.'}
        </span>
        <span className={`cms-help ${over ? 'is-over' : ''}`}>
          {field.max ? `${value.length} / ${field.max} recommended` : `${value.length} characters`}
          {value !== '' && (
            <button type="button" className="cms-link" onClick={() => onChange(field.section, field.key, '')}>Clear</button>
          )}
        </span>
      </div>
    </div>
  );
}
