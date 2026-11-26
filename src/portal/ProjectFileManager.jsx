
import React, { useEffect, useState } from 'react';
import { supabase, isSupabaseConfigured } from '../lib/supabase';

const BUCKET = 'project-files';
const MAX_BYTES = 20 * 1024 * 1024;

const TYPES = [
  'pdf',
  'csv',
  'kml',
  'kmz',
  'zip',
  'png',
  'jpg',
  'jpeg',
  'txt',
];

const CATEGORIES = [
  ['raw_data', 'Raw Survey Data'],
  ['processed_grids', 'Processed Grids'],
  ['kmz_kml', 'KMZ / KML Boundaries'],
  ['reports', 'Survey Reports'],
  ['imagery', 'Imagery'],
];

const UUID =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export default function ProjectFileManager({
  projectId,
  projectTitle,
  onClose,
  readOnly = false,
}) {
  const [items, setItems] = useState([]);
  const [category, setCategory] = useState('reports');
  const [file, setFile] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');

  const [user, setUser] = useState(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [activeProjectId, setActiveProjectId] = useState(null);
  const [projectLoading, setProjectLoading] = useState(true);

  const validProject = UUID.test(String(activeProjectId || ''));

  useEffect(() => {
    let cancelled = false;

    const resolveProject = async () => {
      setActiveProjectId(null);
      setProjectLoading(true);
      setItems([]);
      setError('');
      setMessage('');

      if (!isSupabaseConfigured || !supabase) {
        if (!cancelled) {
          setError('Supabase is not configured.');
          setProjectLoading(false);
        }
        return;
      }

      if (UUID.test(String(projectId || ''))) {
        if (!cancelled) {
          setActiveProjectId(projectId);
          setProjectLoading(false);
        }
        return;
      }

      const title = String(projectTitle || '').trim();
      if (!title) {
        if (!cancelled) {
          setError('Project title is missing.');
          setProjectLoading(false);
        }
        return;
      }

      const { data, error: lookupError } = await supabase
        .from('projects')
        .select('id, title')
        .eq('title', title);

      if (cancelled) return;

      if (lookupError) {
        setError(`Unable to find project: ${lookupError.message}`);
      } else if (!data || data.length === 0) {
        setError(`No matching Supabase project found for "${title}".`);
      } else if (data.length > 1) {
        setError(`Multiple Supabase projects match "${title}". A unique project ID is required.`);
      } else {
        setActiveProjectId(data[0].id);
      }
      setProjectLoading(false);
    };

    resolveProject();
    return () => { cancelled = true; };
  }, [projectId, projectTitle]);

  useEffect(() => {
    if (!isSupabaseConfigured || !supabase) {
      setAuthLoading(false);
      return;
    }

    let mounted = true;

    const checkSession = async () => {
      const { data, error: sessionError } =
        await supabase.auth.getSession();

      if (!mounted) return;

      if (sessionError) {
        setError(sessionError.message);
      }

      setUser(data?.session?.user || null);
      setAuthLoading(false);
    };

    checkSession();

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      if (mounted) {
        setUser(session?.user || null);
      }
    });

    return () => {
      mounted = false;
      subscription.unsubscribe();
    };
  }, []);

  const reload = async () => {
    if (
      !isSupabaseConfigured ||
      !supabase ||
      !validProject ||
      !user
    ) {
      setItems([]);
      return;
    }

    const { data, error: queryError } = await supabase
      .from('project_files')
      .select(
        'id, project_id, name, category, storage_path, size_bytes, format, version, is_ready, created_at'
      )
      .eq('project_id', activeProjectId)
      .order('created_at', { ascending: false });

    if (queryError) {
      setError(queryError.message);
      setItems([]);
    } else {
      setItems(data || []);
      setError('');
    }
  };

  useEffect(() => {
    setItems([]);
    setError('');

    if (user && validProject && !projectLoading) {
      reload();
    }
  }, [activeProjectId, user?.id, projectLoading]);

  const signIn = async (event) => {
    event.preventDefault();

    if (!supabase || busy) return;

    setBusy(true);
    setError('');
    setMessage('');

    try {
      const { data, error: signInError } =
        await supabase.auth.signInWithPassword({
          email: email.trim(),
          password,
        });

      if (signInError) {
        throw signInError;
      }

      if (!data?.user) {
        throw new Error('Sign-in failed.');
      }

      setUser(data.user);
      setPassword('');
      setMessage('Signed in successfully.');
    } catch (err) {
      setError(err.message || 'Unable to sign in.');
    } finally {
      setBusy(false);
    }
  };

  const signOut = async () => {
    if (!supabase || busy) return;

    setBusy(true);
    setError('');
    setMessage('');

    const { error: signOutError } =
      await supabase.auth.signOut();

    if (signOutError) {
      setError(signOutError.message);
    } else {
      setUser(null);
      setItems([]);
      setFile(null);
      setPassword('');
      setMessage('Signed out successfully.');
    }

    setBusy(false);
  };

  const upload = async (event) => {
    event.preventDefault();

    if (
      !file ||
      !validProject ||
      !user ||
      busy ||
      readOnly
    ) {
      return;
    }

    const ext = file.name.split('.').pop().toLowerCase();

    if (!TYPES.includes(ext)) {
      setError('Unsupported file format.');
      return;
    }

    if (file.size > MAX_BYTES) {
      setError('Maximum file size is 20 MB.');
      return;
    }

    setBusy(true);
    setError('');
    setMessage('');

    let path = null;
    let uploadedSuccessfully = false;

    try {
      const { data: authData, error: authError } =
        await supabase.auth.getUser();

      if (authError || !authData?.user) {
        throw new Error(
          'Sign in with an authorized Supabase account to upload.'
        );
      }

      path = `${activeProjectId}/${crypto.randomUUID()}.${ext}`;

      const { error: uploadError } = await supabase.storage
        .from(BUCKET)
        .upload(path, file, {
          upsert: false,
          contentType:
            file.type || 'application/octet-stream',
        });

      if (uploadError) {
        throw uploadError;
      }

      uploadedSuccessfully = true;

      const { error: saveError } = await supabase
        .from('project_files')
        .insert({
          project_id: activeProjectId,
          name: file.name,
          category,
          storage_path: path,
          size_bytes: file.size,
          format: ext,
          version: 1,
          is_ready: true,
          uploaded_by: authData.user.id,
        });

      if (saveError) {
        throw saveError;
      }

      uploadedSuccessfully = false;

      setFile(null);
      event.target.reset();

      await reload();

      setMessage('File uploaded successfully.');
    } catch (err) {
      if (path && uploadedSuccessfully) {
        const { error: cleanupError } =
          await supabase.storage
            .from(BUCKET)
            .remove([path]);

        if (cleanupError) {
          setError(
            `${err.message}. Storage cleanup also failed: ${cleanupError.message}`
          );
        } else {
          setError(err.message || 'Upload failed.');
        }
      } else {
        setError(err.message || 'Upload failed.');
      }
    } finally {
      setBusy(false);
    }
  };

  const download = async (item) => {
    if (!user) {
      setError('Please sign in to download files.');
      return;
    }

    setError('');
    setMessage('');

    const { data, error: downloadError } =
      await supabase.storage
        .from(BUCKET)
        .download(item.storage_path);

    if (downloadError) {
      setError(downloadError.message);
      return;
    }

    const url = URL.createObjectURL(data);
    const link = document.createElement('a');

    link.href = url;
    link.download = item.name;

    document.body.appendChild(link);
    link.click();
    link.remove();

    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const remove = async (item) => {
    if (!user || readOnly || busy) return;

    if (!window.confirm(`Delete ${item.name}?`)) {
      return;
    }

    setBusy(true);
    setError('');
    setMessage('');

    try {
      const { error: storageError } =
        await supabase.storage
          .from(BUCKET)
          .remove([item.storage_path]);

      if (storageError) {
        throw storageError;
      }

      const { error: dbError } = await supabase
        .from('project_files')
        .delete()
        .eq('id', item.id)
        .eq('project_id', activeProjectId);

      if (dbError) {
        throw new Error(
          `Storage file removed, but metadata deletion failed: ${dbError.message}`
        );
      }

      await reload();
      setMessage('File deleted successfully.');
    } catch (err) {
      setError(err.message || 'Delete failed.');
    } finally {
      setBusy(false);
    }
  };

  const buttonStyle = {
    padding: '10px 16px',
    borderRadius: 7,
    cursor: 'pointer',
  };

  const inputStyle = {
    padding: 10,
    border: '1px solid #d4d4d8',
    borderRadius: 6,
    width: '100%',
    maxWidth: 320,
  };

  return (
    <section
      style={{
        background: '#fff',
        color: '#18181b',
        border: '1px solid #e4e4e7',
        borderRadius: 12,
        padding: 20,
      }}
    >
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          gap: 12,
          alignItems: 'center',
        }}
      >
        <div>
          <h2 style={{ margin: 0, fontSize: 20 }}>
            Project Files
          </h2>

          <p
            style={{
              margin: '6px 0 0',
              color: '#64748b',
            }}
          >
            {projectTitle}
          </p>
        </div>

        {onClose && (
          <button
            type="button"
            className="p-btn p-btn-secondary"
            onClick={onClose}
          >
            Close
          </button>
        )}
      </div>

      {projectLoading && (
        <p style={{ color: '#64748b', marginTop: 12 }}>
          Finding project in Supabase...
        </p>
      )}

      {!projectLoading && !validProject && !error && (
        <p role="alert" style={{ color: '#b45309' }}>
          A valid Supabase project is required.
        </p>
      )}

      {!isSupabaseConfigured && (
        <p role="alert" style={{ color: '#b91c1c' }}>
          Supabase is not configured.
        </p>
      )}

      {error && (
        <p role="alert" style={{ color: '#b91c1c' }}>
          {error}
        </p>
      )}

      {message && (
        <p role="status" style={{ color: '#047857' }}>
          {message}
        </p>
      )}

      {authLoading && (
        <p style={{ color: '#64748b' }}>
          Checking authentication...
        </p>
      )}

      {!authLoading &&
        isSupabaseConfigured &&
        !user && (
          <div
            style={{
              marginTop: 20,
              padding: 16,
              border: '1px solid #e4e4e7',
              borderRadius: 8,
            }}
          >
            <h3 style={{ marginTop: 0 }}>
              Secure File Access
            </h3>

            <p style={{ color: '#64748b' }}>
              Sign in with your authorized Supabase
              account to manage project files.
            </p>

            <form
              onSubmit={signIn}
              style={{
                display: 'grid',
                gap: 12,
                maxWidth: 350,
              }}
            >
              <div>
                <label
                  htmlFor="project-file-email"
                  style={{ display: 'block', marginBottom: 5 }}
                >
                  Email
                </label>

                <input
                  id="project-file-email"
                  type="email"
                  value={email}
                  onChange={(event) =>
                    setEmail(event.target.value)
                  }
                  placeholder="Email address"
                  autoComplete="username"
                  required
                  style={inputStyle}
                />
              </div>

              <div>
                <label
                  htmlFor="project-file-password"
                  style={{ display: 'block', marginBottom: 5 }}
                >
                  Password
                </label>

                <input
                  id="project-file-password"
                  type="password"
                  value={password}
                  onChange={(event) =>
                    setPassword(event.target.value)
                  }
                  placeholder="Password"
                  autoComplete="current-password"
                  required
                  style={inputStyle}
                />
              </div>

              <button
                type="submit"
                className="p-btn p-btn-primary"
                disabled={busy}
                style={buttonStyle}
              >
                {busy ? 'Signing in...' : 'Sign In'}
              </button>
            </form>
          </div>
        )}

      {!authLoading && user && (
        <div
          style={{
            marginTop: 16,
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: 12,
            flexWrap: 'wrap',
          }}
        >
          <div>
            <strong>Signed in</strong>

            <p
              style={{
                margin: '4px 0',
                color: '#64748b',
                fontSize: 13,
              }}
            >
              {user.email}
            </p>
          </div>

          <button
            type="button"
            className="p-btn p-btn-secondary"
            onClick={signOut}
            disabled={busy}
          >
            Sign Out
          </button>
        </div>
      )}

      {!readOnly &&
        user &&
        validProject &&
        !projectLoading && (
          <form
            onSubmit={upload}
            style={{
              display: 'flex',
              flexWrap: 'wrap',
              gap: 10,
              alignItems: 'center',
              margin: '18px 0',
            }}
          >
            <select
              aria-label="File category"
              value={category}
              onChange={(event) =>
                setCategory(event.target.value)
              }
              style={{
                padding: 10,
                borderRadius: 6,
              }}
            >
              {CATEGORIES.map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </select>

            <input
              aria-label="Choose file"
              type="file"
              accept=".pdf,.csv,.kml,.kmz,.zip,.png,.jpg,.jpeg,.txt"
              onChange={(event) =>
                setFile(event.target.files?.[0] || null)
              }
            />

            <button
              className="p-btn p-btn-primary"
              type="submit"
              disabled={!file || busy}
            >
              {busy ? 'Working...' : 'Upload File'}
            </button>
          </form>
        )}

      {user && validProject && !projectLoading && (
        <div
          style={{
            display: 'grid',
            gap: 8,
            marginTop: 16,
          }}
        >
          {items.length === 0 && (
            <p style={{ color: '#64748b' }}>
              No accessible files found for this project.
            </p>
          )}

          {items.map((item) => (
            <div
              key={item.id}
              style={{
                display: 'flex',
                gap: 12,
                justifyContent: 'space-between',
                alignItems: 'center',
                border: '1px solid #e4e4e7',
                padding: 12,
                borderRadius: 8,
                flexWrap: 'wrap',
              }}
            >
              <div style={{ overflowWrap: 'anywhere' }}>
                <strong>{item.name}</strong>

                <div
                  style={{
                    color: '#64748b',
                    fontSize: 12,
                    marginTop: 4,
                  }}
                >
                  {CATEGORIES.find(
                    (categoryItem) =>
                      categoryItem[0] === item.category
                  )?.[1] || item.category}

                  {' · v'}
                  {item.version}

                  {' · '}

                  {item.size_bytes == null
                    ? 'Unknown size'
                    : `${(
                        item.size_bytes /
                        1024 /
                        1024
                      ).toFixed(2)} MB`}
                </div>
              </div>

              <div
                style={{
                  display: 'flex',
                  gap: 8,
                }}
              >
                <button
                  type="button"
                  className="p-btn p-btn-secondary p-btn-sm"
                  onClick={() => download(item)}
                >
                  Download
                </button>

                {!readOnly && (
                  <button
                    type="button"
                    disabled={busy}
                    className="p-btn p-btn-secondary p-btn-sm"
                    onClick={() => remove(item)}
                  >
                    Delete
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
