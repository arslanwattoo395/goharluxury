"use client";

import { useState, useEffect, useCallback } from "react";
import { supabase } from "@/lib/supabase/client";
import { useToast } from "@/context/ToastContext";
import styles from "./BranchGalleryManager.module.css";

export default function BranchGalleryManager({ branchId }) {
  const toast = useToast();
  const [images, setImages] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [showModal, setShowModal] = useState(false);
  const [editingImage, setEditingImage] = useState(null);
  const [formData, setFormData] = useState({
    image_url: "",
    alt_text: "",
    display_order: 0,
  });
  const [formErrors, setFormErrors] = useState({});
  const [saving, setSaving] = useState(false);

  // Fetch images for this branch
  const fetchImages = useCallback(async () => {
    if (!branchId) return;
    setLoading(true);
    setError(null);
    try {
      const { data, error: fetchError } = await supabase
        .from("branch_images")
        .select("*")
        .eq("branch_id", branchId)
        .order("display_order", { ascending: true });
      if (fetchError) throw fetchError;
      setImages(data || []);
    } catch (err) {
      console.error("Fetch gallery error:", err);
      setError(err.message || "Failed to load gallery images.");
    } finally {
      setLoading(false);
    }
  }, [branchId]);

  useEffect(() => {
    fetchImages();
  }, [fetchImages]);

  // Open modal for adding new image
  const handleAdd = () => {
    setEditingImage(null);
    setFormData({
      image_url: "",
      alt_text: "",
      display_order: images.length,
    });
    setFormErrors({});
    setShowModal(true);
  };

  // Open modal for editing existing image
  const handleEdit = (image) => {
    setEditingImage(image);
    setFormData({
      image_url: image.image_url || "",
      alt_text: image.alt_text || "",
      display_order: image.display_order,
    });
    setFormErrors({});
    setShowModal(true);
  };

  const handleDelete = async (image) => {
    if (!confirm(`Delete image "${image.alt_text || image.image_url}"?`)) return;
    try {
      const { error: delError } = await supabase
        .from("branch_images")
        .delete()
        .eq("id", image.id);
      if (delError) throw delError;
      toast.success("Image deleted");
      fetchImages();
    } catch (err) {
      console.error(err);
      toast.error("Failed to delete image");
    }
  };

  const handleMoveUp = async (image, index) => {
    if (index === 0) return;
    const prevImage = images[index - 1];
    // Swap display_order
    const newOrderPrev = image.display_order;
    const newOrderCurr = prevImage.display_order;
    try {
      // Update both images in a transaction (simplified: sequential updates)
      await supabase.from("branch_images").update({ display_order: newOrderPrev }).eq("id", prevImage.id);
      await supabase.from("branch_images").update({ display_order: newOrderCurr }).eq("id", image.id);
      toast.success("Order updated");
      fetchImages();
    } catch (err) {
      console.error(err);
      toast.error("Failed to update order");
    }
  };

  const handleMoveDown = async (image, index) => {
    if (index === images.length - 1) return;
    const nextImage = images[index + 1];
    const newOrderNext = image.display_order;
    const newOrderCurr = nextImage.display_order;
    try {
      await supabase.from("branch_images").update({ display_order: newOrderNext }).eq("id", nextImage.id);
      await supabase.from("branch_images").update({ display_order: newOrderCurr }).eq("id", image.id);
      toast.success("Order updated");
      fetchImages();
    } catch (err) {
      console.error(err);
      toast.error("Failed to update order");
    }
  };

  const validate = () => {
    const errors = {};
    if (!formData.image_url.trim()) errors.image_url = "Image URL is required";
    if (formData.display_order < 0 || isNaN(formData.display_order))
      errors.display_order = "Display order must be a non‑negative number";
    setFormErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!validate()) return;
    setSaving(true);
    try {
      if (editingImage) {
        const { error: updateError } = await supabase
          .from("branch_images")
          .update({
            image_url: formData.image_url.trim(),
            alt_text: formData.alt_text.trim(),
            display_order: formData.display_order,
          })
          .eq("id", editingImage.id);
        if (updateError) throw updateError;
        toast.success("Image updated");
      } else {
        const { error: insertError } = await supabase
          .from("branch_images")
          .insert({
            branch_id: branchId,
            image_url: formData.image_url.trim(),
            alt_text: formData.alt_text.trim(),
            display_order: formData.display_order,
            created_at: new Date().toISOString(),
          });
        if (insertError) throw insertError;
        toast.success("Image added");
      }
      setShowModal(false);
      fetchImages();
    } catch (err) {
      console.error(err);
      toast.error(err.message || "Failed to save image");
    } finally {
      setSaving(false);
    }
  };

  const handleImageError = (e) => {
    e.target.src = "/branch-placeholder.webp";
  };

  if (loading) {
    return <div className={styles.loading}>Loading gallery...</div>;
  }

  if (error) {
    return (
      <div className={styles.errorState}>
        <p>{error}</p>
        <button onClick={fetchImages} className={styles.retryBtn}>Retry</button>
      </div>
    );
  }

  return (
    <div className={styles.container}>
      <div className={styles.header}>
        <h3 className={styles.title}>Branch Gallery</h3>
        <button onClick={handleAdd} className={styles.addBtn}>+ Add Image</button>
      </div>

      {images.length === 0 ? (
        <div className={styles.empty}>No images yet. Click "Add Image" to upload.</div>
      ) : (
        <div className={styles.grid}>
          {images.map((img, idx) => (
            <div key={img.id} className={styles.card}>
              <div className={styles.imageWrapper}>
                <img
                  src={img.image_url}
                  alt={img.alt_text || "Gallery image"}
                  onError={handleImageError}
                  className={styles.image}
                />
              </div>
              <div className={styles.details}>
                <p className={styles.altText}>{img.alt_text || "No alt text"}</p>
                <p className={styles.order}>Order: {img.display_order}</p>
              </div>
              <div className={styles.actions}>
                <button onClick={() => handleMoveUp(img, idx)} className={styles.moveBtn} title="Move Up" disabled={idx === 0}>↑</button>
                <button onClick={() => handleMoveDown(img, idx)} className={styles.moveBtn} title="Move Down" disabled={idx === images.length - 1}>↓</button>
                <button onClick={() => handleEdit(img)} className={styles.editBtn} title="Edit">✏️</button>
                <button onClick={() => handleDelete(img)} className={styles.deleteBtn} title="Delete">🗑️</button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Modal for add/edit */}
      {showModal && (
        <div className={styles.modalOverlay} onClick={() => setShowModal(false)}>
          <div className={styles.modal} onClick={(e) => e.stopPropagation()}>
            <div className={styles.modalHeader}>
              <h3>{editingImage ? "Edit Image" : "Add Image"}</h3>
              <button onClick={() => setShowModal(false)} className={styles.closeModalBtn}>✕</button>
            </div>
            <form onSubmit={handleSubmit} className={styles.modalForm}>
              <div className={styles.field}>
                <label htmlFor="image_url">Image URL *</label>
                <input
                  type="url"
                  id="image_url"
                  value={formData.image_url}
                  onChange={(e) => setFormData({ ...formData, image_url: e.target.value })}
                  className={formErrors.image_url ? styles.inputError : ""}
                  placeholder="https://example.com/image.jpg"
                />
                {formErrors.image_url && <span className={styles.errorText}>{formErrors.image_url}</span>}
                {formData.image_url && (
                  <div className={styles.preview}>
                    <img src={formData.image_url} alt="Preview" onError={handleImageError} />
                  </div>
                )}
              </div>
              <div className={styles.field}>
                <label htmlFor="alt_text">Alt Text (description)</label>
                <input
                  type="text"
                  id="alt_text"
                  value={formData.alt_text}
                  onChange={(e) => setFormData({ ...formData, alt_text: e.target.value })}
                  placeholder="Branch entrance"
                />
              </div>
              <div className={styles.field}>
                <label htmlFor="display_order">Display Order</label>
                <input
                  type="number"
                  id="display_order"
                  value={formData.display_order}
                  onChange={(e) => setFormData({ ...formData, display_order: parseInt(e.target.value) || 0 })}
                  min="0"
                  step="1"
                />
                {formErrors.display_order && <span className={styles.errorText}>{formErrors.display_order}</span>}
              </div>
              <div className={styles.modalActions}>
                <button type="button" onClick={() => setShowModal(false)} className={styles.cancelBtn}>Cancel</button>
                <button type="submit" disabled={saving} className={styles.saveBtn}>{saving ? "Saving..." : (editingImage ? "Update" : "Add")}</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}