import React, { useState, useEffect, useRef } from 'react';
import { useCategories, PRESET_COLORS } from '../../context/CategoryContext';
import { X, Plus, Trash2, Check, AlertCircle, Layers } from 'lucide-react';

export default function CategoryManagerModal({
  isOpen,
  onClose,
  projects = [],
}) {
  const { categories, addCategory, updateCategory, deleteCategory } = useCategories();

  const [newCatName, setNewCatName] = useState('');
  const [newCatColor, setNewCatColor] = useState(PRESET_COLORS[0]);
  const [editingId, setEditingId] = useState(null);
  const [editingName, setEditingName] = useState('');
  const [errorMessage, setErrorMessage] = useState('');

  // Active Color Popover state: null or category id
  const [activePopoverCatId, setActivePopoverCatId] = useState(null);
  const popoverRef = useRef(null);

  // Close color popover on click outside
  useEffect(() => {
    const handleClickOutside = (e) => {
      if (popoverRef.current && !popoverRef.current.contains(e.target)) {
        setActivePopoverCatId(null);
      }
    };
    if (activePopoverCatId) {
      document.addEventListener('mousedown', handleClickOutside);
    }
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [activePopoverCatId]);

  if (!isOpen) return null;

  // Count assigned projects for each category
  const getAssignedCount = (catId) => {
    return projects.filter(p => {
      const pCat = p.categoryId || p.sector;
      return pCat === catId || (catId === 'cat_mining' && pCat === 'mining') ||
             (catId === 'cat_defense' && pCat === 'defense') ||
             (catId === 'cat_environmental' && pCat === 'env') ||
             (catId === 'cat_collaboration' && pCat === 'collab');
    }).length;
  };

  const handleAddCategory = (e) => {
    e.preventDefault();
    setErrorMessage('');
    if (!newCatName.trim()) {
      setErrorMessage('Please provide a category name.');
      return;
    }
    const exists = categories.some(
      c => c.name.toLowerCase() === newCatName.trim().toLowerCase()
    );
    if (exists) {
      setErrorMessage('A category with this name already exists.');
      return;
    }
    addCategory(newCatName.trim(), newCatColor);
    setNewCatName('');
    setNewCatColor(PRESET_COLORS[(categories.length + 1) % PRESET_COLORS.length]);
  };

  const handleStartEdit = (cat) => {
    setEditingId(cat.id);
    setEditingName(cat.name);
  };

  const handleSaveEdit = (catId) => {
    if (editingName.trim()) {
      updateCategory(catId, { name: editingName.trim() });
    }
    setEditingId(null);
  };

  const handleDelete = (catId) => {
    const count = getAssignedCount(catId);
    if (count > 0) {
      setErrorMessage(`Cannot delete category with ${count} assigned project(s). Reassign them first.`);
      setTimeout(() => setErrorMessage(''), 4000);
      return;
    }
    if (categories.length <= 1) {
      setErrorMessage('You must keep at least one category.');
      setTimeout(() => setErrorMessage(''), 4000);
      return;
    }
    deleteCategory(catId);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-xs p-4"
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 99999,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: 'rgba(0, 0, 0, 0.45)',
        backdropFilter: 'blur(4px)',
        padding: '1rem',
      }}
      onClick={onClose}
    >
      <div
        className="bg-white rounded-2xl border border-zinc-200 shadow-2xl max-w-lg w-full overflow-hidden"
        style={{
          backgroundColor: '#FFFFFF',
          borderRadius: '16px',
          border: '1px solid #E4E4E7',
          maxWidth: '560px',
          width: '100%',
          maxHeight: '90vh',
          display: 'flex',
          flexDirection: 'column',
          overflow: 'hidden',
          boxShadow: '0 20px 25px -5px rgba(0, 0, 0, 0.1), 0 8px 10px -6px rgba(0, 0, 0, 0.1)'
        }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div style={{ padding: '16px 20px', borderBottom: '1px solid #F1F5F9', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <div style={{ width: '28px', height: '28px', borderRadius: '8px', background: '#F4F4F5', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <Layers size={15} className="text-zinc-700" />
            </div>
            <div>
              <h3 style={{ fontSize: '0.95rem', fontWeight: 600, color: '#18181B', margin: 0 }}>
                Manage Map Categories &amp; Colors
              </h3>
              <p style={{ fontSize: '0.72rem', color: '#71717A', margin: 0 }}>
                Configure sectors and assign uniform pin colors across the public map
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 text-zinc-400 hover:text-zinc-700 rounded-lg hover:bg-zinc-100 transition-colors bg-transparent border-none cursor-pointer"
          >
            <X size={16} />
          </button>
        </div>

        {/* Modal Body */}
        <div style={{ padding: '18px 20px', overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: '16px' }}>
          {errorMessage && (
            <div style={{ background: '#FEF2F2', border: '1px solid #FECACA', color: '#B91C1C', padding: '8px 12px', borderRadius: '8px', fontSize: '0.76rem', display: 'flex', alignItems: 'center', gap: '6px' }}>
              <AlertCircle size={14} color="#DC2626" />
              <span>{errorMessage}</span>
            </div>
          )}

          {/* Add Category Form */}
          <form
            onSubmit={handleAddCategory}
            style={{
              background: '#F8FAFC',
              border: '1px solid #E2E8F0',
              borderRadius: '12px',
              padding: '14px',
              display: 'flex',
              flexDirection: 'column',
              gap: '10px',
            }}
          >
            <span style={{ fontSize: '0.74rem', fontWeight: 600, color: '#334155', textTransform: 'uppercase', letterSpacing: '0.04em' }}>
              Create New Category
            </span>

            <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
              <input
                type="text"
                value={newCatName}
                onChange={(e) => setNewCatName(e.target.value)}
                placeholder="e.g. Infrastructure & Energy, UXO Safety..."
                className="p-input"
                style={{ flex: 1, fontSize: '0.8rem', padding: '6px 10px' }}
              />

              {/* Color swatch button for new category */}
              <div style={{ display: 'flex', alignItems: 'center', gap: '6px', background: '#FFFFFF', border: '1px solid #CBD5E1', borderRadius: '8px', padding: '3px 8px' }}>
                <span
                  style={{
                    width: '18px',
                    height: '18px',
                    borderRadius: '50%',
                    backgroundColor: newCatColor,
                    display: 'inline-block',
                    boxShadow: '0 1px 2px rgba(0,0,0,0.1)'
                  }}
                />
                <span style={{ fontSize: '0.72rem', fontFamily: 'monospace', fontWeight: 600, color: '#334155' }}>
                  {newCatColor.toUpperCase()}
                </span>
              </div>

              <button
                type="submit"
                className="p-btn p-btn-primary"
                style={{ padding: '6px 12px', fontSize: '0.76rem', display: 'flex', alignItems: 'center', gap: '5px', flexShrink: 0 }}
              >
                <Plus size={13} /> Add
              </button>
            </div>

            {/* Preset Color Swatches */}
            <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
              <span style={{ fontSize: '0.68rem', color: '#64748B' }}>Preset colors:</span>
              {PRESET_COLORS.map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => setNewCatColor(c)}
                  style={{
                    width: '18px',
                    height: '18px',
                    borderRadius: '50%',
                    background: c,
                    border: newCatColor.toLowerCase() === c.toLowerCase() ? '2px solid #0F172A' : '1px solid rgba(0,0,0,0.15)',
                    cursor: 'pointer',
                    padding: 0,
                    transition: 'transform 0.1s ease',
                  }}
                  title={c}
                />
              ))}
            </div>
          </form>

          {/* Current Categories List */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
            <span style={{ fontSize: '0.74rem', fontWeight: 600, color: '#334155', textTransform: 'uppercase', letterSpacing: '0.04em' }}>
              Active Categories ({categories.length})
            </span>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
              {categories.map((cat) => {
                const count = getAssignedCount(cat.id);
                const isEditing = editingId === cat.id;
                const isPopoverOpen = activePopoverCatId === cat.id;

                return (
                  <div
                    key={cat.id}
                    style={{
                      position: 'relative',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      padding: '8px 12px',
                      borderRadius: '10px',
                      border: '1px solid #E2E8F0',
                      background: '#FFFFFF',
                      gap: '10px',
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flex: 1, minWidth: 0 }}>
                      {/* Interactive Color Swatch Popover Trigger */}
                      <div style={{ position: 'relative' }}>
                        <button
                          type="button"
                          onClick={() => setActivePopoverCatId(isPopoverOpen ? null : cat.id)}
                          style={{
                            width: '26px',
                            height: '26px',
                            borderRadius: '50%',
                            backgroundColor: cat.color,
                            border: '2px solid #FFFFFF',
                            boxShadow: `0 0 0 1px rgba(0,0,0,0.15), 0 1px 3px rgba(0,0,0,0.1)`,
                            cursor: 'pointer',
                            padding: 0,
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            transition: 'transform 0.15s ease',
                          }}
                          className="hover:scale-105"
                          title={`Click to pick preset color for ${cat.name}`}
                        />

                        {/* Floating Preset Color Popover */}
                        {isPopoverOpen && (
                          <div
                            ref={popoverRef}
                            className="absolute z-50 mt-2 p-3 bg-white rounded-xl border border-zinc-200 shadow-xl w-60 animate-in fade-in zoom-in-95 duration-100"
                            style={{
                              position: 'absolute',
                              top: '100%',
                              left: 0,
                              zIndex: 100,
                              marginTop: '8px',
                              padding: '12px',
                              backgroundColor: '#FFFFFF',
                              borderRadius: '12px',
                              border: '1px solid #E4E4E7',
                              boxShadow: '0 10px 25px -5px rgba(0, 0, 0, 0.15), 0 8px 10px -6px rgba(0, 0, 0, 0.1)',
                              width: '240px',
                            }}
                            onClick={(e) => e.stopPropagation()}
                          >
                            <div className="text-xs font-semibold text-zinc-700 mb-2.5" style={{ fontSize: '0.75rem', fontWeight: 600, color: '#3F3F46', marginBottom: '10px' }}>
                              Choose Sector Color
                            </div>
                            
                            {/* 5-Column Grid of 10 Distinct Map Presets */}
                            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(5, 1fr)', gap: '8px' }}>
                              {PRESET_COLORS.map((preset) => {
                                const isSelected = cat.color.toLowerCase() === preset.toLowerCase();
                                return (
                                  <button
                                    key={preset}
                                    type="button"
                                    onClick={() => {
                                      updateCategory(cat.id, { color: preset });
                                      setActivePopoverCatId(null);
                                    }}
                                    className="w-7 h-7 rounded-full transition-transform hover:scale-110 shadow-xs flex items-center justify-center cursor-pointer border-none"
                                    style={{
                                      width: '28px',
                                      height: '28px',
                                      borderRadius: '50%',
                                      backgroundColor: preset,
                                      border: isSelected ? '2px solid #18181B' : '1px solid rgba(0,0,0,0.1)',
                                      cursor: 'pointer',
                                      display: 'flex',
                                      alignItems: 'center',
                                      justifyContent: 'center',
                                      padding: 0,
                                      boxShadow: '0 1px 2px rgba(0,0,0,0.05)',
                                      transition: 'transform 0.1s ease',
                                    }}
                                    title={preset}
                                  >
                                    {isSelected && <Check size={14} color="#FFFFFF" strokeWidth={3} />}
                                  </button>
                                );
                              })}
                            </div>
                          </div>
                        )}
                      </div>

                      {/* Name / Inline Edit */}
                      {isEditing ? (
                        <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flex: 1 }}>
                          <input
                            type="text"
                            value={editingName}
                            onChange={(e) => setEditingName(e.target.value)}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') handleSaveEdit(cat.id);
                              if (e.key === 'Escape') setEditingId(null);
                            }}
                            autoFocus
                            className="p-input"
                            style={{ fontSize: '0.78rem', padding: '4px 8px', flex: 1 }}
                          />
                          <button
                            type="button"
                            onClick={() => handleSaveEdit(cat.id)}
                            className="p-btn p-btn-primary p-btn-sm"
                            style={{ padding: '4px 8px', fontSize: '0.7rem' }}
                          >
                            Save
                          </button>
                        </div>
                      ) : (
                        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', minWidth: 0 }}>
                          <span
                            onClick={() => handleStartEdit(cat)}
                            style={{
                              fontSize: '0.82rem',
                              fontWeight: 600,
                              color: '#18181B',
                              cursor: 'pointer',
                              overflow: 'hidden',
                              textOverflow: 'ellipsis',
                              whiteSpace: 'nowrap',
                            }}
                            title="Click to edit name"
                          >
                            {cat.name}
                          </span>
                          <span style={{ fontSize: '0.68rem', fontFamily: 'monospace', color: '#64748B' }}>
                            {cat.color.toUpperCase()}
                          </span>
                        </div>
                      )}
                    </div>

                    {/* Right side: Project count badge + delete button */}
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexShrink: 0 }}>
                      <span
                        className="p-badge p-badge-gray"
                        style={{ fontSize: '0.66rem', padding: '2px 8px' }}
                        title={`${count} project(s) assigned to this category`}
                      >
                        {count} project{count === 1 ? '' : 's'}
                      </span>

                      <button
                        type="button"
                        onClick={() => handleDelete(cat.id)}
                        disabled={count > 0 || categories.length <= 1}
                        style={{
                          background: 'transparent',
                          border: 'none',
                          color: count > 0 || categories.length <= 1 ? '#CBD5E1' : '#94A3B8',
                          cursor: count > 0 || categories.length <= 1 ? 'not-allowed' : 'pointer',
                          padding: '4px',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          borderRadius: '6px',
                        }}
                        title={
                          count > 0
                            ? 'Cannot delete category with assigned projects'
                            : categories.length <= 1
                            ? 'Must keep at least one category'
                            : `Delete ${cat.name}`
                        }
                      >
                        <Trash2 size={13} />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {/* Footer */}
        <div style={{ padding: '12px 20px', borderTop: '1px solid #F1F5F9', background: '#F8FAFC', display: 'flex', justifyContent: 'flex-end' }}>
          <button
            type="button"
            onClick={onClose}
            className="p-btn p-btn-primary"
            style={{ fontSize: '0.78rem', padding: '6px 16px' }}
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
}
