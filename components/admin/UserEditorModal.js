// src/components/admin/UserEditorModal.js (edit-only version)
"use client";

import { useState, useEffect, useRef } from "react";
import { supabase } from "@/lib/supabase/client";
import { useToast } from "@/components/ui/ToastProvider";
import styles from "./UserEditorModal.module.css";

export default function UserEditorModal({ user, onClose, onSave }) {
  const toast = useToast();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [formData, setFormData] = useState({
    full_name: "",
    email: "",
    role: "customer",
    branch_id: "",
    is_active: true,
  });
  const [validationErrors, setValidationErrors] = useState({});
  const [branches, setBranches] = useState([]);
  const modalRef = useRef(null);
  const firstInputRef = useRef(null);
  const isEditMode = !!user;

  // If no user is provided, close the modal (no create mode)
  if (!isEditMode) {
    onClose();
    return null;
  }

  useEffect(() => {
    const fetchBranches = async () => {
      const { data, error } = await supabase
        .from("branches")
        .select("id, name")
        .eq("is_active", true)
        .order("name");
      if (!error) setBranches(data || []);
    };
    fetchBranches();
  }, []);

  useEffect(() => {
    if (user) {
      setFormData({
        full_name: user.full_name || "",
        email: user.email || "",
        role: user.role || "customer",
        branch_id: user.branch_id || "",
        is_active: user.is_active ?? true,
      });
    }
  }, [user]);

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
    if (!formData.full_name.trim()) errors.full_name = "Full name is required";
    if (!formData.email.trim()) errors.email = "Email is required";
    else if (!/^\S+@\S+\.\S+$/.test(formData.email)) errors.email = "Invalid email format";
    if (!formData.role) errors.role = "Role is required";
    setValidationErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const handleChange = (e) => {
    const { name, value, type, checked } = e.target;
    setFormData(prev => ({
      ...prev,
      [name]: type === "checkbox" ? checked : value,
    }));
    if (validationErrors[name]) setValidationErrors(prev => ({ ...prev, [name]: "" }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!validate()) return;
    setLoading(true);
    setError(null);
    try {
      const { error: updateError } = await supabase
        .from("profiles")
        .update({
          full_name: formData.full_name.trim(),
          email: formData.email.trim(),
          role: formData.role,
          branch_id: formData.branch_id || null,
          is_active: formData.is_active,
          updated_at: new Date().toISOString(),
        })
        .eq("id", user.id);
      if (updateError) throw updateError;
      toast.success("User updated");
      onSave();
      onClose();
    } catch (err) {
      console.error(err);
      setError(err.message || "Failed to update user");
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
          <h2 id="modalTitle" className={styles.title}>Edit User</h2>
          <button onClick={onClose} className={styles.closeBtn} aria-label="Close">
            ✕
          </button>
        </div>

        <form onSubmit={handleSubmit} className={styles.form}>
          <div className={styles.field}>
            <label htmlFor="full_name">Full Name *</label>
            <input
              ref={firstInputRef}
              type="text"
              id="full_name"
              name="full_name"
              value={formData.full_name}
              onChange={handleChange}
              className={validationErrors.full_name ? styles.inputError : ""}
            />
            {validationErrors.full_name && <span className={styles.errorText}>{validationErrors.full_name}</span>}
          </div>

          <div className={styles.field}>
            <label htmlFor="email">Email *</label>
            <input
              type="email"
              id="email"
              name="email"
              value={formData.email}
              onChange={handleChange}
              className={validationErrors.email ? styles.inputError : ""}
              disabled
            />
            {validationErrors.email && <span className={styles.errorText}>{validationErrors.email}</span>}
          </div>

          <div className={styles.field}>
            <label htmlFor="role">Role *</label>
            <select
              id="role"
              name="role"
              value={formData.role}
              onChange={handleChange}
              className={validationErrors.role ? styles.inputError : ""}
            >
              <option value="customer">Customer</option>
              <option value="manager">Manager</option>
              <option value="admin">Admin</option>
            </select>
            {validationErrors.role && <span className={styles.errorText}>{validationErrors.role}</span>}
          </div>

          <div className={styles.field}>
            <label htmlFor="branch_id">Assigned Branch</label>
            <select
              id="branch_id"
              name="branch_id"
              value={formData.branch_id}
              onChange={handleChange}
            >
              <option value="">-- No branch assigned --</option>
              {branches.map(b => (
                <option key={b.id} value={b.id}>{b.name}</option>
              ))}
            </select>
            <small className={styles.hint}>Used for manager role (which branch they manage)</small>
          </div>

          <div className={styles.field}>
            <label className={styles.checkboxLabel}>
              <input
                type="checkbox"
                name="is_active"
                checked={formData.is_active}
                onChange={handleChange}
              />
              <span>Account Active</span>
            </label>
          </div>

          {error && <div className={styles.errorMsg}>{error}</div>}

          <div className={styles.actions}>
            <button type="button" onClick={onClose} className={styles.cancelBtn}>
              Cancel
            </button>
            <button type="submit" disabled={loading} className={styles.saveBtn}>
              {loading ? "Saving..." : "Update User"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}