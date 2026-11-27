/**
 * The editing workflow shared by Map Management and Case Studies: select, edit, save the draft, publish,
 * archive, bin, restore and delete. `api` is the matching group from PortalMockStateContext.
 */
import { useEffect, useState } from 'react';

const STATUS_MESSAGE = {
  archived: 'Archived. It is no longer on the website.',
  binned: 'Moved to the bin. It is no longer on the website.',
  draft: 'Restored as a draft. Publish it to put it back on the website.',
};

export function useRecordEditor(api, { toSnapshot, saveProblems, publishProblems, prepare = (r) => r }) {
  const [tab, setTab] = useState('published');
  const [form, setForm] = useState(null);
  const [notice, setNotice] = useState(null); // { text, error }
  const [busy, setBusy] = useState(false);
  const [confirm, setConfirm] = useState(null); // { title, body, label, run }

  const stored = form ? api.items.find((r) => r.id === form.id) || null : null;
  const dirty = Boolean(form) && (!stored || JSON.stringify(toSnapshot(form)) !== JSON.stringify(toSnapshot(stored)));
  const visible = api.items.filter((r) => r.status === tab);
  const counts = api.items.reduce((acc, r) => ({ ...acc, [r.status]: (acc[r.status] || 0) + 1 }), {});

  useEffect(() => {
    if (!notice) return undefined;
    const timer = setTimeout(() => setNotice(null), notice.error ? 9000 : 4000);
    return () => clearTimeout(timer);
  }, [notice]);

  const fail = (text) => { setNotice({ text, error: true }); return null; };

  const run = async (work) => {
    setBusy(true);
    try { return await work(); } finally { setBusy(false); }
  };

  // Saves the draft and returns the stored record, or null after showing why it could not be saved.
  const persist = async (record) => {
    const next = prepare(record);
    const problem = Object.values(saveProblems(next))[0];
    if (problem) return fail(problem);
    const result = await api.save(next);
    if (!result.ok) return fail(result.error);
    setForm(result.record);
    return result.record;
  };

  const save = (record = form, message = 'Draft saved.') => run(async () => {
    const saved = await persist(record);
    if (saved) setNotice({ text: saved.status === 'published' ? 'Changes saved as a draft. Visitors still see the published version.' : message });
    return saved;
  });

  const publish = () => run(async () => {
    const problem = Object.values(publishProblems(form))[0];
    if (problem) return fail(problem);
    const saved = dirty ? await persist(form) : stored;
    if (!saved) return null;
    const result = await api.publish(saved.id);
    if (!result.ok) return fail(result.error);
    setForm(result.record);
    setTab('published');
    setNotice({ text: 'Published. It is now live on the website.' });
    return result.record;
  });

  const setStatus = (status) => run(async () => {
    // keep unsaved edits before taking a record off the website
    const editable = stored && (stored.status === 'draft' || stored.status === 'published');
    if (editable && dirty && !(await persist(form))) return null;
    const result = await api.setStatus(form.id, status);
    if (!result.ok) return fail(result.error);
    setForm(result.record);
    setTab(result.record.status);
    setNotice({ text: STATUS_MESSAGE[status] });
    return result.record;
  });

  const purge = () => setConfirm({
    title: 'Delete permanently?',
    body: `"${form.title}" will be deleted from the database. This cannot be undone.`,
    label: 'Delete permanently',
    run: () => run(async () => {
      const result = await api.purge(form.id);
      if (!result.ok) return fail(result.error);
      setForm(null);
      setNotice({ text: 'Deleted permanently.' });
      return true;
    }),
  });

  const open = (record) => {
    if (!dirty || form?.id === record?.id) { setForm(record ? { ...record } : null); return; }
    setConfirm({
      title: 'Discard unsaved changes?',
      body: `"${form.title || 'Untitled'}" has changes that have not been saved.`,
      label: 'Discard changes',
      run: () => setForm(record ? { ...record } : null),
    });
  };

  const set = (field, value) => setForm((f) => ({ ...f, [field]: value }));

  return {
    tab, setTab, visible, counts, form, setForm, set, stored, dirty, busy,
    notice, setNotice, confirm, setConfirm, open, save, publish, setStatus, purge,
  };
}
