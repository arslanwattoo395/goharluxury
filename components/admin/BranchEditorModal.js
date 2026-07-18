"use client";

import { useState, useEffect, useRef } from "react";
import { supabase } from "@/lib/supabase/client";
import { useToast } from "@/components/ui/ToastProvider";
import styles from "./BranchEditorModal.module.css";

export default function BranchEditorModal({ branch, onClose, onSave }) {
  const toast = useToast();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [validationErrors, setValidationErrors] = useState({});

  // Form fields
  const [name, setName] = useState("");
  const [code, setCode] = useState("");
  const [slug, setSlug] = useState("");
  const [city, setCity] = useState("");
  const [address, setAddress] = useState("");
  const [phone, setPhone] = useState("");
  const [whatsapp, setWhatsapp] = useState("");
  const [email, setEmail] = useState("");
  const [mapUrl, setMapUrl] = useState("");
  const [coverImage, setCoverImage] = useState("");
  const [deliveryRadius, setDeliveryRadius] = useState("");
  const [managerName, setManagerName] = useState("");
  const [isActive, setIsActive] = useState(true);

  const modalRef = useRef(null);
  const firstInputRef = useRef(null);
  const isEditMode = !!branch;

  // Load branch data when in edit mode
  useEffect(() => {
    if (branch) {
      setName(branch.name || "");
      setCode(branch.code || "");
      setSlug(branch.slug || "");
      setCity(branch.city || "");
      setAddress(branch.address || "");
      setPhone(branch.phone || "");
      setWhatsapp(branch.whatsapp || "");
      setEmail(branch.email || "");
      setMapUrl(branch.map_url || "");
      setCoverImage(branch.cover_image || "");
      setDeliveryRadius(branch.delivery_radius !== undefined ? String(branch.delivery_radius) : "");
      setManagerName(branch.manager_name || "");
      setIsActive(branch.is_active ?? true);
    } else {
      // Reset for create mode
      setName("");
      setCode("");
      setSlug("");
      setCity("");
      setAddress("");
      setPhone("");
      setWhatsapp("");
      setEmail("");
      setMapUrl("");
      setCoverImage("");
      setDeliveryRadius("");
      setManagerName("");
      setIsActive(true);
    }
  }, [branch]);

  // Auto‑generate slug from name (only for create mode, or if slug empty)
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
    if (!name.trim()) errors.name = "Branch name is required";
    if (!code.trim()) errors.code = "Branch code is required";
    if (!slug.trim()) errors.slug = "Slug is required";
    if (!city.trim()) errors.city = "City is required";
    if (!address.trim()) errors.address = "Address is required";
    if (!phone.trim()) errors.phone = "Phone number is required";
    if (deliveryRadius && (isNaN(parseFloat(deliveryRadius)) || parseFloat(deliveryRadius) <= 0)) {
      errors.deliveryRadius = "Delivery radius must be a positive number";
    }
    // Uniqueness checks (client-side quick validation, server will enforce)
    // We'll rely on Supabase unique constraints, but we can warn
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
        code,
        slug,
        city,
        address,
        phone,
        whatsapp: whatsapp || null,
        email: email || null,
        map_url: mapUrl || null,
        cover_image: coverImage || null,
        delivery_radius: deliveryRadius ? parseFloat(deliveryRadius) : null,
        manager_name: managerName || null,
        is_active: isActive,
        updated_at: new Date().toISOString(),
      };
      if (isEditMode) {
        const { error: updateError } = await supabase
          .from("branches")
          .update(data)
          .eq("id", branch.id);
        if (updateError) throw updateError;
        toast.success("Branch updated successfully");
      } else {
        data.created_at = new Date().toISOString();
        const { error: insertError } = await supabase
          .from("branches")
          .insert([data]);
        if (insertError) throw insertError;
        toast.success("Branch created successfully");
      }
      onSave(); // refresh parent list
      onClose();
    } catch (err) {
      console.error("Save branch error:", err);
      let msg = err.message || "Failed to save branch.";
      if (err.message?.includes("duplicate key")) {
        if (err.message.includes("code")) msg = "Branch code already exists";
        else if (err.message.includes("slug")) msg = "Slug already exists";
      }
      setError(msg);
      toast.error(msg);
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
            {isEditMode ? "Edit Branch" : "Create Branch"}
          </h2>
          <button onClick={onClose} className={styles.closeBtn} aria-label="Close">
            ✕
          </button>
        </div>

        <form onSubmit={handleSubmit} className={styles.form}>
          <div className={styles.formGrid}>
            <div className={styles.field}>
              <label htmlFor="name">Branch Name *</label>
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
              <label htmlFor="code">Branch Code *</label>
              <input
                type="text"
                id="code"
                value={code}
                onChange={(e) => setCode(e.target.value)}
                className={validationErrors.code ? styles.inputError : ""}
                placeholder="e.g., ISL001"
              />
              {validationErrors.code && <span className={styles.errorText}>{validationErrors.code}</span>}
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
              <label htmlFor="city">City *</label>
              <input
                type="text"
                id="city"
                value={city}
                onChange={(e) => setCity(e.target.value)}
                className={validationErrors.city ? styles.inputError : ""}
              />
              {validationErrors.city && <span className={styles.errorText}>{validationErrors.city}</span>}
            </div>

            <div className={styles.field}>
              <label htmlFor="address">Address *</label>
              <textarea
                id="address"
                rows={2}
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                className={validationErrors.address ? styles.inputError : ""}
              />
              {validationErrors.address && <span className={styles.errorText}>{validationErrors.address}</span>}
            </div>

            <div className={styles.field}>
              <label htmlFor="phone">Phone *</label>
              <input
                type="tel"
                id="phone"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                className={validationErrors.phone ? styles.inputError : ""}
              />
              {validationErrors.phone && <span className={styles.errorText}>{validationErrors.phone}</span>}
            </div>

            <div className={styles.field}>
              <label htmlFor="whatsapp">WhatsApp</label>
              <input
                type="tel"
                id="whatsapp"
                value={whatsapp}
                onChange={(e) => setWhatsapp(e.target.value)}
              />
            </div>

            <div className={styles.field}>
              <label htmlFor="email">Email</label>
              <input
                type="email"
                id="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
            </div>

            <div className={styles.field}>
              <label htmlFor="mapUrl">Google Maps URL</label>
              <input
                type="url"
                id="mapUrl"
                value={mapUrl}
                onChange={(e) => setMapUrl(e.target.value)}
                placeholder="https://maps.google.com/..."
              />
            </div>

            <div className={styles.field}>
              <label htmlFor="coverImage">Cover Image URL</label>
              <input
                type="url"
                id="coverImage"
                value={coverImage}
                onChange={(e) => setCoverImage(e.target.value)}
                placeholder="https://example.com/branch.jpg"
              />
              {coverImage && (
                <div className={styles.imagePreview}>
                  <img
                    src={coverImage}
                    alt="Preview"
                    onError={(e) => { e.target.src = "/branch-placeholder.webp"; e.target.onerror = null; }}
                  />
                </div>
              )}
            </div>

            <div className={styles.field}>
              <label htmlFor="deliveryRadius">Delivery Radius (km)</label>
              <input
                type="number"
                id="deliveryRadius"
                value={deliveryRadius}
                onChange={(e) => setDeliveryRadius(e.target.value)}
                step="0.5"
                min="0"
                placeholder="e.g., 5"
              />
              {validationErrors.deliveryRadius && <span className={styles.errorText}>{validationErrors.deliveryRadius}</span>}
            </div>

            <div className={styles.field}>
              <label htmlFor="managerName">Manager Name</label>
              <input
                type="text"
                id="managerName"
                value={managerName}
                onChange={(e) => setManagerName(e.target.value)}
              />
            </div>

            <div className={styles.field}>
              <label className={styles.checkboxLabel}>
                <input
                  type="checkbox"
                  checked={isActive}
                  onChange={(e) => setIsActive(e.target.checked)}
                />
                <span>Active (branch operational)</span>
              </label>
            </div>
          </div>

          {error && <div className={styles.errorMsg}>{error}</div>}

          <div className={styles.actions}>
            <button type="button" onClick={onClose} className={styles.cancelBtn}>
              Cancel
            </button>
            <button type="submit" disabled={loading} className={styles.saveBtn}>
              {loading ? "Saving..." : (isEditMode ? "Update Branch" : "Create Branch")}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}