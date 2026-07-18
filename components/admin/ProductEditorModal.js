// src/components/admin/ProductEditorModal.js (final corrected version with branch availability)
"use client";

import { useState, useEffect, useRef } from "react";
import { supabase } from "@/lib/supabase/client";
import { useToast } from "@/components/ui/ToastProvider";
import styles from "./ProductEditorModal.module.css";

export default function ProductEditorModal({ product, onClose, onSave }) {
  const toast = useToast();
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(false);
  const [fetchingData, setFetchingData] = useState(true); // for loading initial data
  const [error, setError] = useState(null);
  const [validationErrors, setValidationErrors] = useState({});

  // Form fields
  const [name, setName] = useState("");
  const [slug, setSlug] = useState("");
  const [description, setDescription] = useState("");
  const [categoryId, setCategoryId] = useState("");
  const [imageUrl, setImageUrl] = useState("");
  const [sortOrder, setSortOrder] = useState("");
  const [isFeatured, setIsFeatured] = useState(false);
  const [isActive, setIsActive] = useState(true);
  const [sizes, setSizes] = useState([]);

  const modalRef = useRef(null);
  const firstInputRef = useRef(null);
  const isEditMode = !!product;

  // Fetch categories
  useEffect(() => {
    const fetchCategories = async () => {
      const { data, error } = await supabase
        .from("categories")
        .select("id, name")
        .order("name");
      if (error) console.error("Categories fetch error", error);
      else setCategories(data || []);
    };
    fetchCategories();
  }, []);

  // Load product data and sizes for edit mode
  useEffect(() => {
    const loadProductData = async () => {
      if (!isEditMode) {
        // Create mode – no need to fetch additional data
        setFetchingData(false);
        return;
      }

      // Basic product fields
      setName(product.name || "");
      setSlug(product.slug || "");
      setDescription(product.description || "");
      setCategoryId(product.category_id || "");
      setImageUrl(""); // images handled separately
      setSortOrder(product.sort_order !== undefined ? String(product.sort_order) : "");
      setIsFeatured(product.is_featured ?? false);
      setIsActive(product.is_active ?? true);

      // Fetch sizes for this product if not already in product object
      let productSizes = [];
      if (product.sizes && Array.isArray(product.sizes)) {
        productSizes = product.sizes;
      } else {
        const { data, error } = await supabase
          .from("product_sizes")
          .select("id, size_name, price")
          .eq("product_id", product.id)
          .order("sort_order", { ascending: true });
        if (error) {
          console.error("Failed to fetch sizes", error);
        } else {
          productSizes = data || [];
        }
      }
      setSizes(
        productSizes.map(s => ({
          id: s.id,
          size_name: s.size_name,
          price: s.price,
          isNew: false,
        }))
      );
      setFetchingData(false);
    };
    loadProductData();
  }, [product, isEditMode]);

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

  // Focus trap and Escape close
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
    if (!name.trim()) errors.name = "Product name is required";
    if (!slug.trim()) errors.slug = "Slug is required";
    if (!categoryId) errors.category = "Category is required";
    if (sizes.length === 0) errors.sizes = "At least one size is required";
    sizes.forEach((size, idx) => {
      if (!size.size_name.trim()) errors[`size_name_${idx}`] = "Size name required";
      if (size.price <= 0 || isNaN(size.price)) errors[`price_${idx}`] = "Price must be positive";
    });
    // Check duplicate size names (case-insensitive)
    const sizeNames = sizes.map(s => s.size_name.toLowerCase());
    if (sizeNames.length !== new Set(sizeNames).size) {
      errors.sizes = "Duplicate size names not allowed";
    }
    setValidationErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const scrollToFirstError = () => {
    const firstErrorField = document.querySelector(`.${styles.inputError}`);
    if (firstErrorField) {
      firstErrorField.scrollIntoView({ behavior: "smooth", block: "center" });
      firstErrorField.focus();
    }
  };

  const handleAddSize = () => {
    setSizes(prev => [
      ...prev,
      { id: Date.now(), size_name: "", price: 0, isNew: true },
    ]);
  };

  const handleSizeChange = (index, field, value) => {
    const updated = [...sizes];
    updated[index][field] = field === "price" ? parseFloat(value) || 0 : value;
    setSizes(updated);
  };

  const handleRemoveSize = (index) => {
    setSizes(prev => prev.filter((_, i) => i !== index));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!validate()) {
      scrollToFirstError();
      return;
    }
    setLoading(true);
    setError(null);
    try {
      let productId;
      if (isEditMode) {
        // Update product (without image_url)
        const { error: updateError } = await supabase
          .from("products")
          .update({
            name,
            slug,
            description,
            category_id: categoryId,
            sort_order: sortOrder ? parseInt(sortOrder) : null,
            is_featured: isFeatured,
            is_active: isActive,
            updated_at: new Date().toISOString(),
          })
          .eq("id", product.id);
        if (updateError) throw updateError;
        productId = product.id;

        // Handle sizes: delete removed, update existing, insert new
        const existingSizeIds = (product.sizes && Array.isArray(product.sizes) ? product.sizes : []).map(s => s.id);
        const currentSizeIds = sizes.filter(s => !s.isNew).map(s => s.id);
        const toDelete = existingSizeIds.filter(id => !currentSizeIds.includes(id));
        if (toDelete.length) {
          const { error: delError } = await supabase
            .from("product_sizes")
            .delete()
            .in("id", toDelete);
          if (delError) throw delError;
        }
        for (const size of sizes) {
          if (size.isNew) {
            const { error: insError } = await supabase
              .from("product_sizes")
              .insert({
                product_id: productId,
                size_name: size.size_name,
                price: size.price,
              });
            if (insError) throw insError;
          } else {
            const { error: updError } = await supabase
              .from("product_sizes")
              .update({
                size_name: size.size_name,
                price: size.price,
              })
              .eq("id", size.id);
            if (updError) throw updError;
          }
        }

        // Handle image: upsert first image (if URL provided)
        if (imageUrl && (imageUrl.startsWith('http://') || imageUrl.startsWith('https://'))) {
          const { data: existing } = await supabase
            .from("product_images")
            .select("id")
            .eq("product_id", productId)
            .order("display_order", { ascending: true })
            .limit(1);
          if (existing && existing.length > 0) {
            const { error: imgUpdate } = await supabase
              .from("product_images")
              .update({ image_url: imageUrl, alt_text: name })
              .eq("id", existing[0].id);
            if (imgUpdate) throw imgUpdate;
          } else {
            const { error: imgInsert } = await supabase
              .from("product_images")
              .insert({
                product_id: productId,
                image_url: imageUrl,
                alt_text: name,
                display_order: 0,
              });
            if (imgInsert) throw imgInsert;
          }
        }
        toast.success("Product updated");
      } else {
        // Create mode
        const { data: newProduct, error: insertError } = await supabase
          .from("products")
          .insert({
            name,
            slug,
            description,
            category_id: categoryId,
            sort_order: sortOrder ? parseInt(sortOrder) : null,
            is_featured: isFeatured,
            is_active: isActive,
            created_at: new Date().toISOString(),
          })
          .select()
          .single();
        if (insertError) throw insertError;
        productId = newProduct.id;

        // Insert sizes
        const sizesToInsert = sizes.map(size => ({
          product_id: productId,
          size_name: size.size_name,
          price: size.price,
        }));
        const { error: sizesError } = await supabase
          .from("product_sizes")
          .insert(sizesToInsert);
        if (sizesError) throw sizesError;

        // Insert image into product_images (if provided)
        if (imageUrl && (imageUrl.startsWith('http://') || imageUrl.startsWith('https://'))) {
          const { error: imgError } = await supabase
            .from("product_images")
            .insert({
              product_id: productId,
              image_url: imageUrl,
              alt_text: name,
              display_order: 0,
            });
          if (imgError) throw imgError;
        }

        // 👇 NEW: Insert availability for all active branches
        const { data: activeBranches, error: branchesError } = await supabase
          .from("branches")
          .select("id")
          .eq("is_active", true);
        if (branchesError) {
          console.error("Failed to fetch active branches:", branchesError);
        } else if (activeBranches && activeBranches.length) {
          const availabilityRecords = activeBranches.map(branch => ({
            branch_id: branch.id,
            product_id: productId,
            is_available: true,
          }));
          const { error: availError } = await supabase
            .from("branch_product_availability")
            .insert(availabilityRecords);
          if (availError) {
            console.error("Failed to set branch availability:", availError);
            // Do not throw – the product is still created, availability missing is not critical.
          }
        }

        toast.success("Product created");
      }
      onSave();
      onClose();
    } catch (err) {
      console.error("Save product error (raw):", err);
      console.error("Save product error (stringified):", JSON.stringify(err, null, 2));
      setError(err.message || "Failed to save product.");
      toast.error("Save failed");
    } finally {
      setLoading(false);
    }
  };

  if (fetchingData) {
    return <div className={styles.modalLoading}>Loading product data...</div>;
  }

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
            {isEditMode ? "Edit Product" : "Create Product"}
          </h2>
          <button onClick={onClose} className={styles.closeBtn} aria-label="Close">
            ✕
          </button>
        </div>

        <form onSubmit={handleSubmit} className={styles.form}>
          <div className={styles.formGrid}>
            <div className={styles.field}>
              <label htmlFor="name">Product Name *</label>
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
              <label htmlFor="category">Category *</label>
              <select
                id="category"
                value={categoryId}
                onChange={(e) => setCategoryId(e.target.value)}
                className={validationErrors.category ? styles.inputError : ""}
              >
                <option value="">Select a category</option>
                {categories.map(cat => (
                  <option key={cat.id} value={cat.id}>{cat.name}</option>
                ))}
              </select>
              {validationErrors.category && <span className={styles.errorText}>{validationErrors.category}</span>}
            </div>

            <div className={styles.field}>
              <label htmlFor="imageUrl">Image URL</label>
              <input
                type="url"
                id="imageUrl"
                value={imageUrl}
                onChange={(e) => setImageUrl(e.target.value)}
                placeholder="https://example.com/image.jpg"
              />
              {imageUrl && (imageUrl.startsWith('http://') || imageUrl.startsWith('https://')) && (
                <div className={styles.imagePreview}>
                  <img
                    src={imageUrl}
                    alt="Preview"
                    onError={(e) => { e.target.src = "/product-placeholder.webp"; e.target.onerror = null; }}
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
                min="0"
                step="1"
              />
            </div>

            <div className={styles.field}>
              <label className={styles.checkboxLabel}>
                <input
                  type="checkbox"
                  checked={isFeatured}
                  onChange={(e) => setIsFeatured(e.target.checked)}
                />
                <span>Featured Product</span>
              </label>
            </div>

            <div className={styles.field}>
              <label className={styles.checkboxLabel}>
                <input
                  type="checkbox"
                  checked={isActive}
                  onChange={(e) => setIsActive(e.target.checked)}
                />
                <span>Active (visible on menu)</span>
              </label>
            </div>
          </div>

          <div className={styles.sizesSection}>
            <label>Sizes *</label>
            {validationErrors.sizes && <span className={styles.errorText}>{validationErrors.sizes}</span>}
            <div className={styles.sizesTable}>
              <div className={styles.sizesHeader}>
                <span>Size Name</span>
                <span>Price (PKR)</span>
                <span></span>
              </div>
              {sizes.map((size, idx) => (
                <div key={size.id || idx} className={styles.sizeRow}>
                  <input
                    type="text"
                    value={size.size_name}
                    onChange={(e) => handleSizeChange(idx, "size_name", e.target.value)}
                    placeholder="e.g., Small, Medium, Large"
                    className={validationErrors[`size_name_${idx}`] ? styles.inputError : ""}
                  />
                  <input
                    type="number"
                    step="1"
                    min="0"
                    value={size.price}
                    onChange={(e) => handleSizeChange(idx, "price", e.target.value)}
                    className={validationErrors[`price_${idx}`] ? styles.inputError : ""}
                  />
                  <button
                    type="button"
                    onClick={() => handleRemoveSize(idx)}
                    className={styles.removeSizeBtn}
                    aria-label="Remove size"
                  >
                    🗑️
                  </button>
                </div>
              ))}
            </div>
            <button type="button" onClick={handleAddSize} className={styles.addSizeBtn}>
              + Add Size
            </button>
          </div>

          {error && <div className={styles.errorMsg}>{error}</div>}

          <div className={styles.actions}>
            <button type="button" onClick={onClose} className={styles.cancelBtn}>
              Cancel
            </button>
            <button type="submit" disabled={loading} className={styles.saveBtn}>
              {loading ? "Saving..." : (isEditMode ? "Update Product" : "Create Product")}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}