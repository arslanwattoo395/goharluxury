"use client";

import { useState, useEffect, useRef } from "react";
import { supabase } from "@/lib/supabase/client";
import { useToast } from "@/components/ui/ToastProvider";
import styles from "./DealsEditorModal.module.css";

export default function DealsEditorModal({ deal, onClose, onSave }) {
  const toast = useToast();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [formData, setFormData] = useState({
    title: "",
    description: "",
    price: "",
    original_price: "",
    image_url: "",
    badge_text: "",
    is_featured: false,
    start_date: "",
    end_date: "",
  });
  const [validationErrors, setValidationErrors] = useState({});
  const modalRef = useRef(null);
  const firstInputRef = useRef(null);
  const isEditMode = !!deal;

  // Pre-fill if editing
  useEffect(() => {
    if (deal) {
      setFormData({
        title: deal.title || "",
        description: deal.description || "",
        price: deal.price !== undefined ? String(deal.price) : "",
        original_price: deal.original_price !== undefined ? String(deal.original_price) : "",
        image_url: deal.image_url || "",
        badge_text: deal.badge_text || "",
        is_featured: deal.is_featured || false,
        start_date: deal.start_date ? deal.start_date.slice(0, 16) : "",
        end_date: deal.end_date ? deal.end_date.slice(0, 16) : "",
      });
    } else {
      // Default dates: start now, end in 30 days
      const now = new Date();
      const end = new Date();
      end.setDate(end.getDate() + 30);
      setFormData({
        title: "",
        description: "",
        price: "",
        original_price: "",
        image_url: "",
        badge_text: "",
        is_featured: false,
        start_date: now.toISOString().slice(0, 16),
        end_date: end.toISOString().slice(0, 16),
      });
    }
  }, [deal]);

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

  const handleChange = (e) => {
    const { name, value, type, checked } = e.target;
    setFormData(prev => ({
      ...prev,
      [name]: type === "checkbox" ? checked : value,
    }));
    if (validationErrors[name]) setValidationErrors(prev => ({ ...prev, [name]: "" }));
  };

  const validate = () => {
    const errors = {};
    if (!formData.title.trim()) errors.title = "Title is required";
    if (!formData.description.trim()) errors.description = "Description is required";
    if (!formData.price) errors.price = "Price is required";
    else if (isNaN(formData.price) || parseFloat(formData.price) <= 0)
      errors.price = "Price must be a positive number";
    if (formData.original_price && (isNaN(formData.original_price) || parseFloat(formData.original_price) <= 0))
      errors.original_price = "Original price must be a positive number";
    if (formData.image_url && !/^https?:\/\//.test(formData.image_url))
      errors.image_url = "Image URL must start with http:// or https://";
    if (!formData.start_date) errors.start_date = "Start date is required";
    if (!formData.end_date) errors.end_date = "End date is required";
    else if (new Date(formData.end_date) <= new Date(formData.start_date))
      errors.end_date = "End date must be after start date";
    setValidationErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!validate()) return;
    setLoading(true);
    setError(null);
    try {
      const payload = {
        title: formData.title.trim(),
        description: formData.description.trim(),
        price: parseFloat(formData.price),
        original_price: formData.original_price ? parseFloat(formData.original_price) : null,
        image_url: formData.image_url || null,
        badge_text: formData.badge_text || null,
        is_featured: formData.is_featured,
        start_date: new Date(formData.start_date).toISOString(),
        end_date: new Date(formData.end_date).toISOString(),
        updated_at: new Date().toISOString(),
      };
      if (isEditMode) {
        const { error } = await supabase
          .from("deals")
          .update(payload)
          .eq("id", deal.id);
        if (error) throw error;
        toast.success("Deal updated");
      } else {
        payload.created_at = new Date().toISOString();
        const { error } = await supabase.from("deals").insert(payload);
        if (error) throw error;
        toast.success("Deal created");
      }
      onSave();
      onClose();
    } catch (err) {
      console.error(err);
      setError(err.message || "Failed to save deal");
      toast.error("Save failed");
    } finally {
      setLoading(false);
    }
  };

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
            {isEditMode ? "Edit Deal" : "Create Deal"}
          </h2>
          <button onClick={onClose} className={styles.closeBtn}>✕</button>
        </div>
        <form onSubmit={handleSubmit} className={styles.form}>
          <div className={styles.field}>
            <label htmlFor="title">Title *</label>
            <input
              ref={firstInputRef}
              type="text"
              id="title"
              name="title"
              value={formData.title}
              onChange={handleChange}
              className={validationErrors.title ? styles.inputError : ""}
            />
            {validationErrors.title && <span className={styles.errorText}>{validationErrors.title}</span>}
          </div>
          <div className={styles.field}>
            <label htmlFor="description">Description *</label>
            <textarea
              id="description"
              name="description"
              rows={4}
              value={formData.description}
              onChange={handleChange}
              className={validationErrors.description ? styles.inputError : ""}
            />
            {validationErrors.description && <span className={styles.errorText}>{validationErrors.description}</span>}
          </div>
          <div className={styles.row}>
            <div className={styles.field}>
              <label htmlFor="price">Price (PKR) *</label>
              <input
                type="number"
                id="price"
                name="price"
                value={formData.price}
                onChange={handleChange}
                step="1"
                min="0"
                className={validationErrors.price ? styles.inputError : ""}
              />
              {validationErrors.price && <span className={styles.errorText}>{validationErrors.price}</span>}
            </div>
            <div className={styles.field}>
              <label htmlFor="original_price">Original Price (PKR)</label>
              <input
                type="number"
                id="original_price"
                name="original_price"
                value={formData.original_price}
                onChange={handleChange}
                step="1"
                min="0"
                className={validationErrors.original_price ? styles.inputError : ""}
              />
              {validationErrors.original_price && <span className={styles.errorText}>{validationErrors.original_price}</span>}
            </div>
          </div>
          <div className={styles.field}>
            <label htmlFor="image_url">Image URL</label>
            <input
              type="url"
              id="image_url"
              name="image_url"
              value={formData.image_url}
              onChange={handleChange}
              placeholder="https://..."
              className={validationErrors.image_url ? styles.inputError : ""}
            />
            {validationErrors.image_url && <span className={styles.errorText}>{validationErrors.image_url}</span>}
            {formData.image_url && (
              <div className={styles.imagePreview}>
                <img src={formData.image_url} alt="Preview" onError={(e) => { e.target.src = "/deal-placeholder.webp"; }} />
              </div>
            )}
          </div>
          <div className={styles.field}>
            <label htmlFor="badge_text">Badge Text (e.g., "🔥 Limited Time")</label>
            <input
              type="text"
              id="badge_text"
              name="badge_text"
              value={formData.badge_text}
              onChange={handleChange}
            />
          </div>
          <div className={styles.field}>
            <label className={styles.checkboxLabel}>
              <input
                type="checkbox"
                name="is_featured"
                checked={formData.is_featured}
                onChange={handleChange}
              />
              <span>Feature this deal (show first in listings)</span>
            </label>
          </div>
          <div className={styles.row}>
            <div className={styles.field}>
              <label htmlFor="start_date">Start Date *</label>
              <input
                type="datetime-local"
                id="start_date"
                name="start_date"
                value={formData.start_date}
                onChange={handleChange}
                className={validationErrors.start_date ? styles.inputError : ""}
              />
              {validationErrors.start_date && <span className={styles.errorText}>{validationErrors.start_date}</span>}
            </div>
            <div className={styles.field}>
              <label htmlFor="end_date">End Date *</label>
              <input
                type="datetime-local"
                id="end_date"
                name="end_date"
                value={formData.end_date}
                onChange={handleChange}
                className={validationErrors.end_date ? styles.inputError : ""}
              />
              {validationErrors.end_date && <span className={styles.errorText}>{validationErrors.end_date}</span>}
            </div>
          </div>
          {error && <div className={styles.errorMsg}>{error}</div>}
          <div className={styles.actions}>
            <button type="button" onClick={onClose} className={styles.cancelBtn}>Cancel</button>
            <button type="submit" disabled={loading} className={styles.saveBtn}>
              {loading ? "Saving..." : (isEditMode ? "Update Deal" : "Create Deal")}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}