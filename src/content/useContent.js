import { useContext, useMemo } from 'react';
import { AppContext } from '../context/AppContext';
import { readValue, readAlt, toLines } from './contentModel.js';

/**
 * Read editable website content on a public page.
 *   c.text(key)   string
 *   c.lines(key)  string[] (one per line)
 *   c.image(key)  { src, alt }   src is '' for an optional slot that has no image
 * The admin preview shows drafts; visitors see only published content.
 */
export function useContent() {
  const { liveSiteContent, isPreview } = useContext(AppContext) || {};
  return useMemo(() => {
    const mode = isPreview ? 'draft' : 'published';
    const text = (key) => readValue(liveSiteContent, key, mode);
    return {
      text,
      lines: (key) => toLines(text(key)),
      image: (key) => ({ src: text(key), alt: readAlt(liveSiteContent, key, mode) }),
    };
  }, [liveSiteContent, isPreview]);
}
