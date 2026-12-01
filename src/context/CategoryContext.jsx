import React, { createContext, useContext, useState, useEffect } from 'react';
import { getCategories, saveCategory as persistCategory, setCategoryColor } from '../lib/repositories/categoryRepository.js';

const CategoryContext = createContext(null);

export const DEFAULT_CATEGORIES = [
  { id: 'cat_mining', name: 'Mining & Energy', color: '#FFC247' }, // Amber
  { id: 'cat_defense', name: 'Defence', color: '#FF5C6C' }, // Coral red
  { id: 'cat_environmental', name: 'Environmental Monitoring', color: '#3DE0FF' }, // Bright cyan
  { id: 'cat_collaboration', name: 'Cross-sector & Research', color: '#A78BFA' }, // Violet
];

// Databases set up earlier still hold the first colours, which look dull on the dark map: show the new ones instead.
const EARLIER_COLORS = { '#EAB308': '#FFC247', '#DC2626': '#FF5C6C', '#16A34A': '#3DE0FF', '#2563EB': '#A78BFA' };
const refreshed = (list) => list.map((category) => ({ ...category, color: EARLIER_COLORS[String(category.color).toUpperCase()] || category.color }));

export const PRESET_COLORS = [
  '#F59E0B', // Gold / Amber
  '#EF4444', // Signal Red
  '#10B981', // Emerald Green
  '#3B82F6', // Cobalt Blue
  '#8B5CF6', // Vivid Purple
  '#06B6D4', // Cyan / Teal
  '#F97316', // Aerospace Orange
  '#EC4899', // Magenta / Pink
  '#84CC16', // Radar Lime
  '#64748B', // Slate / Neutral
];

// Helper to normalize legacy sector keys (e.g. 'mining', 'defense', 'env', 'collab') to category ID
export function normalizeCategoryId(keyOrId, categories = DEFAULT_CATEGORIES) {
  if (!keyOrId) return categories[0]?.id || 'cat_mining';
  const str = String(keyOrId).toLowerCase().trim();
  
  // Direct match by ID
  const direct = categories.find(c => c.id.toLowerCase() === str);
  if (direct) return direct.id;

  // Legacy mappings
  if (str === 'mining') return 'cat_mining';
  if (str === 'defense' || str === 'defence') return 'cat_defense';
  if (str === 'env' || str === 'environmental') return 'cat_environmental';
  if (str === 'collab' || str === 'collaboration') return 'cat_collaboration';

  // Fallback by name contains
  const byName = categories.find(c => c.name.toLowerCase().includes(str) || str.includes(c.name.toLowerCase()));
  if (byName) return byName.id;

  return categories[0]?.id || 'cat_mining';
}

export function CategoryProvider({ children }) {
  const [categories, setCategories] = useState(() => {
    try {
      const saved = localStorage.getItem('3xmag_categories');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) return refreshed(parsed);
      }
    } catch (e) {
      console.warn('Failed to load saved categories:', e);
    }
    return DEFAULT_CATEGORIES;
  });

  useEffect(() => {
    // Initial fetch from Supabase
    let isMounted = true;
    getCategories().then(dbCategories => {
      if (isMounted && dbCategories && dbCategories.length > 0) {
        setCategories(refreshed(dbCategories));
      }
    });
    return () => { isMounted = false; };
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem('3xmag_categories', JSON.stringify(categories));
    } catch (e) {
      console.warn('Failed to persist categories:', e);
    }
  }, [categories]);

  const addCategory = (name, color) => {
    if (!name || !name.trim()) return null;
    const cleanName = name.trim();
    const cleanColor = color || PRESET_COLORS[categories.length % PRESET_COLORS.length];
    const newId = 'cat_' + Date.now().toString(36) + Math.random().toString(36).substring(2, 5);
    const newCat = { id: newId, name: cleanName, color: cleanColor };
    setCategories(prev => [...prev, newCat]);
    persistCategory(newCat);
    return newCat;
  };

  const updateCategory = (id, updates) => {
    setCategories(prev => prev.map(cat => {
      if (cat.id === id) {
        const next = {
          ...cat,
          ...(updates.name ? { name: updates.name.trim() } : {}),
          ...(updates.color ? { color: updates.color } : {}),
        };
        if (updates.color) {
          setCategoryColor(id, updates.color);
        }
        return next;
      }
      return cat;
    }));
  };

  const deleteCategory = (id) => {
    setCategories(prev => {
      if (prev.length <= 1) return prev; // Keep at least one category
      return prev.filter(c => c.id !== id);
    });
  };

  const getCategoryById = (keyOrId) => {
    const id = normalizeCategoryId(keyOrId, categories);
    return categories.find(c => c.id === id) || categories[0] || DEFAULT_CATEGORIES[0];
  };

  const getCategoryColor = (keyOrId) => {
    return getCategoryById(keyOrId)?.color || '#2563EB';
  };

  const getCategoryName = (keyOrId) => {
    return getCategoryById(keyOrId)?.name || 'General';
  };

  return (
    <CategoryContext.Provider value={{
      categories,
      addCategory,
      updateCategory,
      deleteCategory,
      getCategoryById,
      getCategoryColor,
      getCategoryName,
    }}>
      {children}
    </CategoryContext.Provider>
  );
}

export function useCategories() {
  const context = useContext(CategoryContext);
  if (!context) {
    throw new Error('useCategories must be used within a CategoryProvider');
  }
  return context;
}

