/**
 * The live website preview. The site runs in a same-origin frame and is driven by postMessage:
 *   3XMAG_CMS_PREVIEW_UPDATE  every content change (drafts)
 *   3XMAG_CMS_NAVIGATE        open a page and scroll to a section
 *   3XMAG_CMS_REVEAL         scroll to the words or picture of the box being edited
 * and the frame answers with 3XMAG_PREVIEW_CLICK (what was clicked) so the editor can open that box.
 */
import React, { useCallback, useEffect, useRef, useState } from 'react';

export const DEVICES = {
  desktop: { label: 'Desktop', width: 1440, height: 900 },
  tablet: { label: 'Tablet', width: 768, height: 1024 },
  mobile: { label: 'Mobile', width: 375, height: 812 },
};

export default function PreviewPane({ content, target, device, records, onPick, reveal }) {
  const frameRef = useRef(null);
  const stageRef = useRef(null);
  const [stage, setStage] = useState({ width: 0, height: 0 });

  // Kept in refs so the "preview is ready" listener always sends the latest values.
  const contentRef = useRef(content);
  const targetRef = useRef(target);
  const recordsRef = useRef(records);
  const pickRef = useRef(onPick);
  pickRef.current = onPick;

  const post = useCallback((message) => {
    frameRef.current?.contentWindow?.postMessage(message, window.location.origin);
  }, []);
  const sendContent = useCallback(() => post({ type: '3XMAG_CMS_PREVIEW_UPDATE', payload: contentRef.current }), [post]);
  const sendTarget = useCallback(() => {
    const { route, anchor, slug } = targetRef.current;
    post({ type: '3XMAG_CMS_NAVIGATE', route, sectionId: anchor, slug });
  }, [post]);
  // Projects / case studies as they would look once published (record previews only).
  const sendRecords = useCallback(() => {
    if (recordsRef.current) post({ type: '3XMAG_CMS_RECORDS', records: recordsRef.current });
  }, [post]);
  const recordsKey = JSON.stringify(records ?? null);
  useEffect(() => { recordsRef.current = records; sendRecords(); }, [recordsKey, sendRecords]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => { contentRef.current = content; sendContent(); }, [content, sendContent]);
  // scroll the page to the item of the box being edited
  useEffect(() => { if (reveal) post({ type: '3XMAG_CMS_REVEAL', kind: reveal.kind, value: reveal.value, within: reveal.within }); }, [reveal, post]);
  useEffect(() => { targetRef.current = target; sendTarget(); }, [target, sendTarget]);

  useEffect(() => {
    const onMessage = (e) => {
      if (e.origin !== window.location.origin || e.source !== frameRef.current?.contentWindow) return;
      if (e.data?.type === '3XMAG_PREVIEW_READY') { sendContent(); sendRecords(); sendTarget(); }
      if (e.data?.type === '3XMAG_PREVIEW_CLICK') pickRef.current?.(e.data);
    };
    window.addEventListener('message', onMessage);
    return () => window.removeEventListener('message', onMessage);
  }, [sendContent, sendRecords, sendTarget]);

  useEffect(() => {
    const el = stageRef.current;
    if (!el) return undefined;
    const observer = new ResizeObserver(([entry]) => setStage({ width: entry.contentRect.width, height: entry.contentRect.height }));
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  // The page is laid out on a screen of the chosen device's size, then shrunk as a whole to fit the pane. Both the
  // width and the height matter: screen-height sections would stretch if the frame simply filled the pane.
  const { width, height } = DEVICES[device];
  const scale = stage.width && stage.height ? Math.min(1, stage.width / width, stage.height / height) : 1;

  return (
    <div className="cms-stage" ref={stageRef}>
      <div className="cms-device" style={{ width: width * scale, height: height * scale }}>
        <iframe ref={frameRef} src="/?preview=true" title="Live website preview" style={{ width, height, transform: `scale(${scale})`, transformOrigin: 'top left' }} onLoad={() => { sendContent(); sendRecords(); sendTarget(); }} />
      </div>
    </div>
  );
}
