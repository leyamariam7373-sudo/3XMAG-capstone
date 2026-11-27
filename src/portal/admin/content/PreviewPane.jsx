/**
 * The live website preview. The site runs in a same-origin frame and is driven by postMessage:
 *   3XMAG_CMS_PREVIEW_UPDATE  every content change (drafts)
 *   3XMAG_CMS_NAVIGATE        open a page and scroll to a section
 */
import React, { useCallback, useEffect, useRef, useState } from 'react';

export const DEVICES = {
  desktop: { label: 'Desktop', width: null }, // 100% of the pane
  tablet: { label: 'Tablet', width: 768 },
  mobile: { label: 'Mobile', width: 375 },
};

export default function PreviewPane({ content, target, device, records }) {
  const frameRef = useRef(null);
  const stageRef = useRef(null);
  const [stage, setStage] = useState({ width: 0, height: 0 });

  // Kept in refs so the "preview is ready" listener always sends the latest values.
  const contentRef = useRef(content);
  const targetRef = useRef(target);
  const recordsRef = useRef(records);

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
  useEffect(() => { targetRef.current = target; sendTarget(); }, [target, sendTarget]);

  useEffect(() => {
    const onMessage = (e) => {
      if (e.origin !== window.location.origin || e.source !== frameRef.current?.contentWindow) return;
      if (e.data?.type === '3XMAG_PREVIEW_READY') { sendContent(); sendRecords(); sendTarget(); }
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

  // A device wider than the pane is scaled down to fit, so the page still lays out at its true width.
  const deviceWidth = DEVICES[device].width;
  const scale = deviceWidth && stage.width ? Math.min(1, stage.width / deviceWidth) : 1;
  const frameStyle = deviceWidth
    ? { width: deviceWidth, height: stage.height ? stage.height / scale : '100%', transform: `scale(${scale})`, transformOrigin: 'top left' }
    : { width: '100%', height: '100%' };

  return (
    <div className="cms-stage" ref={stageRef}>
      <div className="cms-device" style={{ width: deviceWidth ? deviceWidth * scale : '100%' }}>
        <iframe ref={frameRef} src="/?preview=true" title="Live website preview" style={frameStyle} onLoad={() => { sendContent(); sendRecords(); sendTarget(); }} />
      </div>
    </div>
  );
}
