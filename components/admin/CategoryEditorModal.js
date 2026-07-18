"use client";

import { useState, useEffect, useRef, useCallback } from "react";
import { supabase } from "@/lib/supabase/client";
import styles from "./CategoryEditorModal.module.css";

export default function CategoryEditorModal({ category, onClose, onSave }) {
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [validationErrors, setValidationErrors] = useState({});

  const [name, setName] = useState("");
  const [slug, setSlug] = useState("");
  const [description, setDescription] = useState("");
  const [parentCategoryId, setParentCategoryId] = useState("");
  const [iconName, setIconName] = useState("");
  const [imageUrl, setImageUrl] = useState("");
  const [sortOrder, setSortOrder] = useState("");
  const [isFeatured, setIsFeatured] = useState(false);
  const [isActive, setIsActive] = useState(true);

  const modalRef = useRef(null);
  const firstInputRef = useRef(null);
  const isEditMode = !!category;

  // Fetch all categories for parent dropdown (exclude self when editing)
  useEffect(() => {
    const fetchAllCategories = async () => {
      const { data, error } = await supabase
        .from("categories")
        .select("id, name, parent_category_id")
        .order("name");
      if (error) console.error("Failed to fetch categories", error);
      else setCategories(data || []);
    };
    fetchAllCategories();
  }, []);

  useEffect(() => {
    if (category) {
      setName(category.name || "");
      setSlug(category.slug || "");
      setDescription(category.description || "");
      setParentCategoryId(category.parent_category_id || "");
      setIconName(category.icon_name || "");
      setImageUrl(category.image_url || "");
      setSortOrder(category.sort_order !== undefined ? String(category.sort_order) : "");
      setIsFeatured(category.is_featured ?? false);
      setIsActive(category.is_active ?? true);
    } else {
      // Reset for create mode
      setName("");
      setSlug("");
      setDescription("");
      setParentCategoryId("");
      setIconName("");
      setImageUrl("");
      setSortOrder("");
      setIsFeatured(false);
      setIsActive(true);
    }
  }, [category]);

  // Auto-generate slug from name (only for create mode, or if slug empty)
  useEffect(() => {
    if (!isEditMode && name && !slug) {
      setSlug(
        name
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, "-")
          .replace(/^-|-$/g, "")
      );
    }
  }, [name, slug, isEditMode]);

  // Focus trap & Escape
  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === "Escape") onClose();
      if (e.key === "Tab" && modalRef.current) {
        const focusable = modalRef.current.querySelectorAll(
          "button, input, select, textarea, [tabindex]:not([tabindex='-1'])"
        );
        if (focusable.length) {
          const first = focusable[0];
          const last = focusable[focusable.length - 1];
          if (e.shiftKey && document.activeElement === first) {
            last.focus();
            e.preventDefault();
          } else if (!e.shiftKey && document.activeElement === last) {
            first.focus();
            e.preventDefault();
          }
        }
      }
    };
    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [onClose]);

  useEffect(() => {
    if (firstInputRef.current) firstInputRef.current.focus();
  }, []);

  const validate = () => {
    const errors = {};
    if (!name.trim()) errors.name = "Category name is required";
    if (!slug.trim()) errors.slug = "Slug is required";
    if (slug && slug !== category?.slug) {
      // Check uniqueness (client-side quick check, server will enforce)
      const slugExists = categories.some(c => c.slug === slug && c.id !== category?.id);
      if (slugExists) errors.slug = "Slug must be unique";
    }
    if (sortOrder && (isNaN(parseInt(sortOrder)) || parseInt(sortOrder) < 0)) {
      errors.sortOrder = "Sort order must be a positive number";
    }
    if (parentCategoryId && parentCategoryId === category?.id) {
      errors.parentCategory = "Cannot select itself as parent";
    }
    setValidationErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!validate()) return;

    setLoading(true);
    setError(null);
    try {
      const data = {
        name,
        slug,
        description: description || null,
        parent_category_id: parentCategoryId || null,
        icon_name: iconName || null,
        image_url: imageUrl || null,
        sort_order: sortOrder ? parseInt(sortOrder) : null,
        is_featured: isFeatured,
        is_active: isActive,
        updated_at: new Date().toISOString(),
      };
      if (isEditMode) {
        const { error: updateError } = await supabase
          .from("categories")
          .update(data)
          .eq("id", category.id);
        if (updateError) throw updateError;
      } else {
        data.created_at = new Date().toISOString();
        const { error: insertError } = await supabase
          .from("categories")
          .insert([data]);
        if (insertError) throw insertError;
      }
      onSave(); // notify parent to refresh list
      onClose();
    } catch (err) {
      console.error("Save category error:", err);
      setError(err.message || "Failed to save category.");
    } finally {
      setLoading(false);
    }
  };

  // Filter out the current category from parent dropdown (to prevent self-parent)
  const parentOptions = categories.filter(c => c.id !== category?.id);

  return (
    <div className={styles.overlay} onClick={onClose}>
      <div
        className={styles.modal}
        ref={modalRef}
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-labelledby="modalTitle"
      >
        <div className={styles.header}>
          <h2 id="modalTitle" className={styles.title}>
            {isEditMode ? "Edit Category" : "Create Category"}
          </h2>
          <button onClick={onClose} className={styles.closeBtn} aria-label="Close">
            ✕
          </button>
        </div>

        <form onSubmit={handleSubmit} className={styles.form}>
          <div className={styles.field}>
            <label htmlFor="name">Category Name *</label>
            <input
              ref={firstInputRef}
              type="text"
              id="name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className={validationErrors.name ? styles.inputError : ""}
            />
            {validationErrors.name && <span className={styles.errorText}>{validationErrors.name}</span>}
          </div>

          <div className={styles.field}>
            <label htmlFor="slug">Slug *</label>
            <input
              type="text"
              id="slug"
              value={slug}
              onChange={(e) => setSlug(e.target.value)}
              className={validationErrors.slug ? styles.inputError : ""}
            />
            {validationErrors.slug && <span className={styles.errorText}>{validationErrors.slug}</span>}
          </div>

          <div className={styles.field}>
            <label htmlFor="description">Description</label>
            <textarea
              id="description"
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
            />
          </div>

          <div className={styles.field}>
            <label htmlFor="parent">Parent Category</label>
            <select
              id="parent"
              value={parentCategoryId}
              onChange={(e) => setParentCategoryId(e.target.value)}
            >
              <option value="">No Parent (Root Category)</option>
              {parentOptions.map(cat => (
                <option key={cat.id} value={cat.id}>{cat.name}</option>
              ))}
            </select>
            {validationErrors.parentCategory && <span className={styles.errorText}>{validationErrors.parentCategory}</span>}
          </div>

          <div className={styles.field}>
            <label htmlFor="iconName">Icon Name</label>
            <input
              type="text"
              id="iconName"
              value={iconName}
              onChange={(e) => setIconName(e.target.value)}
              placeholder="e.g., pizza, burger, drink"
            />
          </div>

          <div className={styles.field}>
            <label htmlFor="imageUrl">Image URL</label>
            <input
              type="url"
              id="imageUrl"
              value={imageUrl}
              onChange={(e) => setImageUrl(e.target.value)}
              placeholder="https://example.com/category.jpg"
            />
            {imageUrl && (
              <div className={styles.imagePreview}>
                <img
                  src={imageUrl}
                  alt="Preview"
                  onError={(e) => { e.target.src = "/placeholder-category.webp"; e.target.onerror = null; }}
                />
              </div>
            )}
          </div>

          <div className={styles.field}>
            <label htmlFor="sortOrder">Sort Order</label>
            <input
              type="number"
              id="sortOrder"
              value={sortOrder}
              onChange={(e) => setSortOrder(e.target.value)}
              placeholder="Optional, positive integer"
              step="1"
              min="0"
            />
            {validationErrors.sortOrder && <span className={styles.errorText}>{validationErrors.sortOrder}</span>}
          </div>

          <div className={styles.field}>
            <label className={styles.checkboxLabel}>
              <input
                type="checkbox"
                checked={isFeatured}
                onChange={(e) => setIsFeatured(e.target.checked)}
              />
              <span>Featured Category</span>
            </label>
          </div>

          <div className={styles.field}>
            <label className={styles.checkboxLabel}>
              <input
                type="checkbox"
                checked={isActive}
                onChange={(e) => setIsActive(e.target.checked)}
              />
              <span>Active (visible on website)</span>
            </label>
          </div>

          {error && <div className={styles.errorMsg}>{error}</div>}

          <div className={styles.actions}>
            <button type="button" onClick={onClose} className={styles.cancelBtn}>
              Cancel
            </button>
            <button type="submit" disabled={loading} className={styles.saveBtn}>
              {loading ? "Saving..." : (isEditMode ? "Update Category" : "Create Category")}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}