
import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  FolderOpen,
  FolderPlus,
  Upload,
  Download,
  Trash2,
  Pencil,
  Archive,
  ArchiveRestore,
  FileText,
  X,
  Check,
  AlertCircle,
  Plus,
} from 'lucide-react';
import './ProjectFiles.css';

const STORAGE_KEY = '3xmag-project-management-v2';
const MAX_FILE_SIZE = 20 * 1024 * 1024;

const ACCEPTED_EXTENSIONS = [
  '.pdf',
  '.csv',
  '.kml',
  '.kmz',
  '.zip',
];

const defaultProjects = [
  {
    id: 'project-northern-ontario',
    name: 'Northern Ontario Survey',
    description: 'Aeromagnetic survey project.',
    archived: false,
    createdAt: '2026-01-01T00:00:00.000Z',
  },
  {
    id: 'project-environmental',
    name: 'Environmental Mapping',
    description: 'Environmental mapping and GIS project.',
    archived: false,
    createdAt: '2026-01-01T00:00:00.000Z',
  },
];

function loadProjects() {
  try {
    const stored = localStorage.getItem(STORAGE_KEY);

    if (!stored) {
      return defaultProjects;
    }

    const parsed = JSON.parse(stored);

    if (!Array.isArray(parsed)) {
      return defaultProjects;
    }

    return parsed;
  } catch {
    return defaultProjects;
  }
}

function formatSize(bytes) {
  if (bytes < 1024) {
    return `${bytes} B`;
  }

  if (bytes < 1024 * 1024) {
    return `${(bytes / 1024).toFixed(1)} KB`;
  }

  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function createId() {
  if (typeof crypto !== 'undefined' && crypto.randomUUID) {
    return crypto.randomUUID();
  }

  return `${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

function fileToDataUrl(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();

    reader.onload = () => resolve(reader.result);
    reader.onerror = () => reject(new Error('Unable to read file.'));

    reader.readAsDataURL(file);
  });
}

export default function ProjectFiles() {
  const [projects, setProjects] = useState(loadProjects);
  const [selectedProjectId, setSelectedProjectId] = useState('');
  const [files, setFiles] = useState({});
  const [showArchived, setShowArchived] = useState(false);
  const [modalMode, setModalMode] = useState(null);
  const [projectName, setProjectName] = useState('');
  const [projectDescription, setProjectDescription] = useState('');
  const [notice, setNotice] = useState('');
  const [uploading, setUploading] = useState(false);

  const fileInputRef = useRef(null);
  const fileUrlsRef = useRef(new Map());

  const activeProjects = useMemo(
    () => projects.filter((project) => !project.archived),
    [projects]
  );

  const archivedProjects = useMemo(
    () => projects.filter((project) => project.archived),
    [projects]
  );

  const visibleProjects = showArchived
    ? archivedProjects
    : activeProjects;

  useEffect(() => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(projects));
  }, [projects]);

  useEffect(() => {
    const selectedStillVisible = visibleProjects.some(
      (project) => project.id === selectedProjectId
    );

    if (!selectedStillVisible) {
      setSelectedProjectId(visibleProjects[0]?.id || '');
    }
  }, [visibleProjects, selectedProjectId]);

  useEffect(() => {
    return () => {
      fileUrlsRef.current.forEach((url) => {
        URL.revokeObjectURL(url);
      });

      fileUrlsRef.current.clear();
    };
  }, []);

  const selectedProject = projects.find(
    (project) => project.id === selectedProjectId
  );

  const projectFiles = files[selectedProjectId] || [];

  const openAddModal = () => {
    setProjectName('');
    setProjectDescription('');
    setModalMode('add');
    setNotice('');
  };

  const openEditModal = () => {
    if (!selectedProject) {
      return;
    }

    setProjectName(selectedProject.name);
    setProjectDescription(selectedProject.description || '');
    setModalMode('edit');
    setNotice('');
  };

  const closeModal = () => {
    setModalMode(null);
    setProjectName('');
    setProjectDescription('');
  };

  const saveProject = (event) => {
    event.preventDefault();

    const name = projectName.trim();
    const description = projectDescription.trim();

    if (!name) {
      setNotice('Please enter a project name.');
      return;
    }

    const duplicate = projects.some(
      (project) =>
        project.name.toLowerCase() === name.toLowerCase() &&
        (modalMode === 'add' || project.id !== selectedProjectId)
    );

    if (duplicate) {
      setNotice('A project with this name already exists.');
      return;
    }

    if (modalMode === 'add') {
      const newProject = {
        id: createId(),
        name,
        description,
        archived: false,
        createdAt: new Date().toISOString(),
      };

      setProjects((previous) => [...previous, newProject]);
      setShowArchived(false);
      setSelectedProjectId(newProject.id);
      setNotice(`Project "${name}" created successfully.`);
    }

    if (modalMode === 'edit' && selectedProject) {
      setProjects((previous) =>
        previous.map((project) =>
          project.id === selectedProjectId
            ? { ...project, name, description }
            : project
        )
      );

      setNotice(`Project "${name}" updated successfully.`);
    }

    closeModal();
  };

  const archiveProject = () => {
    if (!selectedProject || selectedProject.archived) {
      return;
    }

    const confirmed = window.confirm(
      `Archive "${selectedProject.name}"? Its files will remain available in the archived projects view during this session.`
    );

    if (!confirmed) {
      return;
    }

    setProjects((previous) =>
      previous.map((project) =>
        project.id === selectedProjectId
          ? { ...project, archived: true }
          : project
      )
    );

    setNotice(`"${selectedProject.name}" has been archived.`);
  };

  const restoreProject = () => {
    if (!selectedProject || !selectedProject.archived) {
      return;
    }

    setProjects((previous) =>
      previous.map((project) =>
        project.id === selectedProjectId
          ? { ...project, archived: false }
          : project
      )
    );

    setNotice(`"${selectedProject.name}" has been restored.`);
  };

  const uploadFiles = async (event) => {
    const selectedFiles = Array.from(event.target.files || []);

    if (!selectedProjectId || !selectedFiles.length) {
      return;
    }

    if (selectedProject?.archived) {
      setNotice('Restore this project before uploading files.');
      return;
    }

    setUploading(true);
    setNotice('');

    let uploadedCount = 0;
    const errors = [];
    const newFiles = [];

    for (const file of selectedFiles) {
      const extension = `.${file.name.split('.').pop().toLowerCase()}`;

      if (!ACCEPTED_EXTENSIONS.includes(extension)) {
        errors.push(`${file.name}: unsupported file type.`);
        continue;
      }

      if (file.size > MAX_FILE_SIZE) {
        errors.push(`${file.name}: exceeds the 20 MB limit.`);
        continue;
      }

      try {
        const url = URL.createObjectURL(file);
        const id = createId();

        fileUrlsRef.current.set(id, url);

        newFiles.push({
          id,
          name: file.name,
          size: file.size,
          type: extension,
          uploadedAt: new Date().toISOString(),
          url,
        });

        uploadedCount++;
      } catch {
        errors.push(`${file.name}: unable to upload.`);
      }
    }

    if (newFiles.length) {
      setFiles((previous) => ({
        ...previous,
        [selectedProjectId]: [
          ...(previous[selectedProjectId] || []),
          ...newFiles,
        ],
      }));
    }

    const successMessage = uploadedCount
      ? `${uploadedCount} file(s) added successfully.`
      : '';

    setNotice(
      [successMessage, ...errors].filter(Boolean).join(' ')
    );

    setUploading(false);

    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const downloadFile = (file) => {
    if (!file.url) {
      setNotice('This file is no longer available.');
      return;
    }

    const link = document.createElement('a');
    link.href = file.url;
    link.download = file.name;
    document.body.appendChild(link);
    link.click();
    link.remove();
  };

  const removeFile = (file) => {
    if (selectedProject?.archived) {
      return;
    }

    const confirmed = window.confirm(
      `Remove "${file.name}" from this project?`
    );

    if (!confirmed) {
      return;
    }

    setFiles((previous) => ({
      ...previous,
      [selectedProjectId]: (
        previous[selectedProjectId] || []
      ).filter((item) => item.id !== file.id),
    }));

    const url = fileUrlsRef.current.get(file.id);

    if (url) {
      URL.revokeObjectURL(url);
      fileUrlsRef.current.delete(file.id);
    }

    setNotice(`"${file.name}" removed.`);
  };

  return (
    <main className="pf-page">
      <div className="pf-container">

        <div className="pf-heading">
          <span className="pf-eyebrow">
            3XMAG / CLIENT PORTAL
          </span>

          <h1>PROJECT FILE MANAGEMENT</h1>

          <p>
            Organize survey projects, upload technical documents,
            and manage project files in one workspace.
          </p>
        </div>

        <div className="pf-demo-warning">
          <AlertCircle size={18} />
          <span>
            Frontend demonstration only.
          </span>
        </div>

        <div className="pf-main-grid">

          {/* PROJECT MANAGEMENT */}
          <section className="pf-panel">
            <div className="pf-panel-header">
              <div>
                <span className="pf-section-label">
                  PROJECT WORKSPACE
                </span>

                <h2>Manage Projects</h2>
              </div>

              <FolderOpen size={21} />
            </div>

            <div className="pf-project-tabs">
              <button
                type="button"
                className={!showArchived ? 'active' : ''}
                onClick={() => {
                  setShowArchived(false);
                  setNotice('');
                }}
              >
                Active ({activeProjects.length})
              </button>

              <button
                type="button"
                className={showArchived ? 'active' : ''}
                onClick={() => {
                  setShowArchived(true);
                  setNotice('');
                }}
              >
                Archived ({archivedProjects.length})
              </button>
            </div>

            <label
              className="pf-field-label"
              htmlFor="pf-project-select"
            >
              SELECT PROJECT
            </label>

            <select
              id="pf-project-select"
              className="pf-select"
              value={selectedProjectId}
              onChange={(event) => {
                setSelectedProjectId(event.target.value);
                setNotice('');
              }}
              disabled={!visibleProjects.length}
            >
              {!visibleProjects.length && (
                <option value="">
                  No projects available
                </option>
              )}

              {visibleProjects.map((project) => (
                <option key={project.id} value={project.id}>
                  {project.name}
                </option>
              ))}
            </select>

            {selectedProject && (
              <div className="pf-project-details">
                <span className="pf-detail-label">
                  PROJECT DESCRIPTION
                </span>

                <p>
                  {selectedProject.description ||
                    'No description provided.'}
                </p>

                <span className="pf-project-status">
                  {selectedProject.archived
                    ? 'ARCHIVED PROJECT'
                    : 'ACTIVE PROJECT'}
                </span>
              </div>
            )}

            <button
              type="button"
              className="pf-button pf-button-primary"
              onClick={openAddModal}
            >
              <FolderPlus size={17} />
              ADD NEW PROJECT
            </button>

            {selectedProject && (
              <div className="pf-project-actions">
                <button
                  type="button"
                  className="pf-button pf-button-outline"
                  onClick={openEditModal}
                >
                  <Pencil size={15} />
                  EDIT
                </button>

                {selectedProject.archived ? (
                  <button
                    type="button"
                    className="pf-button pf-button-outline"
                    onClick={restoreProject}
                  >
                    <ArchiveRestore size={15} />
                    RESTORE
                  </button>
                ) : (
                  <button
                    type="button"
                    className="pf-button pf-button-outline"
                    onClick={archiveProject}
                  >
                    <Archive size={15} />
                    ARCHIVE
                  </button>
                )}
              </div>
            )}
          </section>

          {/* FILE MANAGEMENT */}
          <section className="pf-panel">
            <div className="pf-panel-header">
              <div>
                <span className="pf-section-label">
                  PROJECT DOCUMENTS
                </span>

                <h2>Manage Files</h2>
              </div>

              <Upload size={21} />
            </div>

            {selectedProject ? (
              <>
                <div className="pf-current-project">
                  <span>SELECTED PROJECT</span>
                  <strong>{selectedProject.name}</strong>
                </div>

                <div className="pf-upload-area">
                  <Upload size={26} />

                  <h3>Upload Project Documents</h3>

                  <p>
                    PDF, CSV, KML, KMZ or ZIP files.
                    Maximum 20 MB per file.
                  </p>

                  <input
                    ref={fileInputRef}
                    type="file"
                    accept=".pdf,.csv,.kml,.kmz,.zip"
                    multiple
                    onChange={uploadFiles}
                    disabled={
                      selectedProject.archived || uploading
                    }
                    style={{ display: 'none' }}
                  />

                  <button
                    type="button"
                    className="pf-button pf-button-primary"
                    onClick={() => fileInputRef.current?.click()}
                    disabled={
                      selectedProject.archived || uploading
                    }
                  >
                    <Plus size={17} />
                    {uploading
                      ? 'UPLOADING...'
                      : 'CHOOSE FILES'}
                  </button>

                  {selectedProject.archived && (
                    <p className="pf-muted">
                      Restore this project to upload files.
                    </p>
                  )}
                </div>
              </>
            ) : (
              <div className="pf-empty-state">
                <FolderOpen size={30} />

                <p>
                  Create or select a project to manage files.
                </p>
              </div>
            )}
          </section>
        </div>

        {/* FILE LIST */}
        {selectedProject && (
          <section className="pf-panel pf-files-panel">
            <div className="pf-panel-header">
              <div>
                <span className="pf-section-label">
                  FILE LIBRARY
                </span>

                <h2>
                  Project Files ({projectFiles.length})
                </h2>
              </div>

              <FileText size={21} />
            </div>

            {projectFiles.length === 0 ? (
              <div className="pf-empty-state">
                <FolderOpen size={30} />

                <p>No files uploaded for this project yet.</p>
              </div>
            ) : (
              <div className="pf-file-list">
                {projectFiles.map((file) => (
                  <div className="pf-file-item" key={file.id}>
                    <div className="pf-file-info">
                      <FileText size={22} />

                      <div>
                        <strong>{file.name}</strong>

                        <span>
                          {formatSize(file.size)} ·{' '}
                          {file.type.toUpperCase()}
                        </span>
                      </div>
                    </div>

                    <div className="pf-file-actions">
                      <button
                        type="button"
                        onClick={() => downloadFile(file)}
                        title="Download file"
                        aria-label={`Download ${file.name}`}
                      >
                        <Download size={17} />
                      </button>

                      {!selectedProject.archived && (
                        <button
                          type="button"
                          onClick={() => removeFile(file)}
                          title="Remove file"
                          aria-label={`Remove ${file.name}`}
                        >
                          <Trash2 size={17} />
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        )}

        {notice && (
          <div className="pf-notice" role="status">
            <AlertCircle size={17} />
            <span>{notice}</span>

            <button
              type="button"
              onClick={() => setNotice('')}
              aria-label="Dismiss message"
            >
              <X size={16} />
            </button>
          </div>
        )}
      </div>

      {/* ADD / EDIT PROJECT MODAL */}
      {modalMode && (
        <div
          className="pf-modal-backdrop"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) {
              closeModal();
            }
          }}
        >
          <div
            className="pf-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="pf-modal-title"
          >
            <div className="pf-modal-header">
              <h2 id="pf-modal-title">
                {modalMode === 'add'
                  ? 'ADD NEW PROJECT'
                  : 'EDIT PROJECT'}
              </h2>

              <button
                type="button"
                onClick={closeModal}
                aria-label="Close dialog"
              >
                <X size={20} />
              </button>
            </div>

            <form onSubmit={saveProject}>
              <label
                className="pf-field-label"
                htmlFor="pf-project-name"
              >
                PROJECT NAME
              </label>

              <input
                id="pf-project-name"
                className="pf-input"
                type="text"
                value={projectName}
                onChange={(event) =>
                  setProjectName(event.target.value)
                }
                placeholder="Enter project name"
                maxLength={100}
                required
                autoFocus
              />

              <label
                className="pf-field-label"
                htmlFor="pf-project-description"
              >
                PROJECT DESCRIPTION
              </label>

              <textarea
                id="pf-project-description"
                className="pf-textarea"
                value={projectDescription}
                onChange={(event) =>
                  setProjectDescription(event.target.value)
                }
                placeholder="Enter project details"
                rows={4}
                maxLength={500}
              />

              <div className="pf-modal-actions">
                <button
                  type="button"
                  className="pf-button pf-button-outline"
                  onClick={closeModal}
                >
                  CANCEL
                </button>

                <button
                  type="submit"
                  className="pf-button pf-button-primary"
                >
                  <Check size={16} />
                  {modalMode === 'add'
                    ? 'CREATE PROJECT'
                    : 'SAVE CHANGES'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </main>
  );
}
