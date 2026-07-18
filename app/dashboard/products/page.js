// src/app/dashboard/products/page.js
"use client";

import { useState, useEffect, useCallback } from "react";
import { useRouter } from "next/navigation";
import { supabase } from "@/lib/supabase/client";
import { getCurrentProfile } from "@/lib/auth/auth-service";
import ProductEditorModal from "@/components/admin/ProductEditorModal";
import styles from "./ProductsPage.module.css";

export default function ProductsPage() {
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [products, setProducts] = useState([]);
  const [totalCount, setTotalCount] = useState(0);
  const [error, setError] = useState(null);
  const [searchTerm, setSearchTerm] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [categoryFilter, setCategoryFilter] = useState("all");
  const [sortBy, setSortBy] = useState("newest");
  const [currentPage, setCurrentPage] = useState(1);
  const [categories, setCategories] = useState([]);
  const [showEditorModal, setShowEditorModal] = useState(false);
  const [selectedProduct, setSelectedProduct] = useState(null);
  const [showImageManager, setShowImageManager] = useState(false);
  const [imageManagerProduct, setImageManagerProduct] = useState(null);
  const [isManagerOrAdmin, setIsManagerOrAdmin] = useState(false);

  const pageSize = 10;

  // Check auth and role
  useEffect(() => {
    const checkAuth = async () => {
      const profile = await getCurrentProfile();
      if (!profile.success || !profile.data) {
        router.push("/login?redirect=/dashboard/products");
        return;
      }
      const role = profile.data.role;
      if (role !== "manager" && role !== "admin") {
        router.push("/");
        return;
      }
      setIsManagerOrAdmin(true);
    };
    checkAuth();
  }, [router]);

  // Fetch categories for filter
  useEffect(() => {
    const fetchCategories = async () => {
      const { data, error } = await supabase
        .from("categories")
        .select("id, name")
        .order("name");
      if (!error) setCategories(data || []);
    };
    fetchCategories();
  }, []);

  // Fetch products with filters, sorting, pagination, and join images/sizes
  const fetchProducts = useCallback(async () => {
    if (!isManagerOrAdmin) return;
    setLoading(true);
    setError(null);
    try {
      // 1. Fetch products (without image_url)
      let query = supabase.from("products").select(`
          id,
          name,
          slug,
          category_id,
          is_active,
          created_at,
          categories (id, name)
        `, { count: "exact" });

      if (searchTerm) {
        query = query.or(`name.ilike.%${searchTerm}%,slug.ilike.%${searchTerm}%,description.ilike.%${searchTerm}%`);
      }
      if (statusFilter === "active") query = query.eq("is_active", true);
      else if (statusFilter === "inactive") query = query.eq("is_active", false);
      if (categoryFilter !== "all") query = query.eq("category_id", categoryFilter);

      switch (sortBy) {
        case "name_asc":
          query = query.order("name", { ascending: true });
          break;
        case "name_desc":
          query = query.order("name", { ascending: false });
          break;
        case "price_asc":
          query = query.order("price", { ascending: true });
          break;
        case "price_desc":
          query = query.order("price", { ascending: false });
          break;
        case "oldest":
          query = query.order("created_at", { ascending: true });
          break;
        default:
          query = query.order("created_at", { ascending: false });
      }
      const from = (currentPage - 1) * pageSize;
      const to = from + pageSize - 1;
      query = query.range(from, to);

      const { data: productsData, error: productsError, count } = await query;
      if (productsError) throw productsError;

      const productIds = productsData.map(p => p.id);

      // 2. Fetch images (first image per product)
      let imagesMap = {};
      if (productIds.length) {
        const { data: images, error: imagesError } = await supabase
          .from("product_images")
          .select("product_id, image_url")
          .in("product_id", productIds)
          .order("display_order", { ascending: true });
        if (!imagesError) {
          const firstImageMap = {};
          images.forEach(img => {
            if (!firstImageMap[img.product_id]) {
              firstImageMap[img.product_id] = img.image_url;
            }
          });
          imagesMap = firstImageMap;
        }
      }

      // 3. Fetch sizes
      let sizesMap = {};
      if (productIds.length) {
        const { data: sizes, error: sizesErr } = await supabase
          .from("product_sizes")
          .select("product_id, price")
          .in("product_id", productIds);
        if (!sizesErr) {
          sizesMap = sizes.reduce((acc, s) => {
            if (!acc[s.product_id]) acc[s.product_id] = [];
            acc[s.product_id].push(s);
            return acc;
          }, {});
        }
      }

      const productsWithDetails = productsData.map(p => ({
        ...p,
        image_url: imagesMap[p.id] || null,
        basePrice: sizesMap[p.id]?.length ? Math.min(...sizesMap[p.id].map(s => s.price)) : 0,
      }));

      setProducts(productsWithDetails);
      setTotalCount(count || 0);
    } catch (err) {
      console.error("Fetch products error (raw):", err);
      console.error("Fetch products error (stringified):", JSON.stringify(err, null, 2));
      setError(err.message || "Failed to load products.");
    } finally {
      setLoading(false);
    }
  }, [isManagerOrAdmin, searchTerm, statusFilter, categoryFilter, sortBy, currentPage, pageSize]);

  useEffect(() => {
    if (isManagerOrAdmin) fetchProducts();
  }, [fetchProducts, isManagerOrAdmin]);

  // Reset page when filters change
  useEffect(() => {
    setCurrentPage(1);
  }, [searchTerm, statusFilter, categoryFilter, sortBy]);

  const handleToggleActive = async (product) => {
    const newStatus = !product.is_active;
    const { error } = await supabase
      .from("products")
      .update({ is_active: newStatus, updated_at: new Date().toISOString() })
      .eq("id", product.id);
    if (error) {
      alert("Failed to update status");
      console.error(error);
    } else {
      fetchProducts();
    }
  };

  // Soft delete: set is_active = false
  const handleSoftDelete = async (product) => {
    if (!confirm(`Move "${product.name}" to trash? (It will be hidden from menu but kept in database)`)) return;
    const { error } = await supabase
      .from("products")
      .update({ is_active: false, updated_at: new Date().toISOString() })
      .eq("id", product.id);
    if (error) {
      alert("Failed to soft delete product");
      console.error(error);
    } else {
      fetchProducts();
    }
  };

  // Permanent delete: remove completely from database
  const handlePermanentDelete = async (product) => {
    if (!confirm(`⚠️ PERMANENT DELETE: This will completely remove "${product.name}" and all its sizes/images. This action cannot be undone. Continue?`)) return;
    try {
      // Delete associated sizes first (foreign key constraint)
      const { error: sizesError } = await supabase
        .from("product_sizes")
        .delete()
        .eq("product_id", product.id);
      if (sizesError) throw sizesError;

      // Delete associated images
      const { error: imagesError } = await supabase
        .from("product_images")
        .delete()
        .eq("product_id", product.id);
      if (imagesError) throw imagesError;

      // Delete the product
      const { error: productError } = await supabase
        .from("products")
        .delete()
        .eq("id", product.id);
      if (productError) throw productError;

      alert(`Product "${product.name}" permanently deleted.`);
      fetchProducts();
    } catch (err) {
      console.error("Permanent delete error:", JSON.stringify(err, null, 2));
      alert("Failed to permanently delete product. Check console for details.");
    }
  };

  const handleDelete = (product) => {
    if (product.is_active === false) {
      // Already inactive – ask for permanent deletion
      handlePermanentDelete(product);
    } else {
      handleSoftDelete(product);
    }
  };

  const handleEdit = (product) => {
    setSelectedProduct(product);
    setShowEditorModal(true);
  };

  const handleCreate = () => {
    setSelectedProduct(null);
    setShowEditorModal(true);
  };

  const handleManageSizes = (product) => {
    setSelectedProduct(product);
    setShowEditorModal(true);
  };

  const handleManageImages = (product) => {
    setImageManagerProduct(product);
    setShowImageManager(true);
  };

  const formatDate = (date) => new Date(date).toLocaleDateString();

  if (!isManagerOrAdmin) return null;

  return (
    <div className={styles.container}>
      <div className={styles.header}>
        <h1 className={styles.title}>Products Management</h1>
        <button onClick={handleCreate} className={styles.createBtn}>+ Add Product</button>
      </div>

      <div className={styles.filtersBar}>
        <div className={styles.searchWrapper}>
          <input
            type="text"
            placeholder="Search by name, slug or description..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className={styles.searchInput}
          />
        </div>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className={styles.filterSelect}
        >
          <option value="all">All Status</option>
          <option value="active">Active</option>
          <option value="inactive">Inactive</option>
        </select>
        <select
          value={categoryFilter}
          onChange={(e) => setCategoryFilter(e.target.value)}
          className={styles.filterSelect}
        >
          <option value="all">All Categories</option>
          {categories.map(cat => (
            <option key={cat.id} value={cat.id}>{cat.name}</option>
          ))}
        </select>
        <select
          value={sortBy}
          onChange={(e) => setSortBy(e.target.value)}
          className={styles.filterSelect}
        >
          <option value="newest">Newest</option>
          <option value="oldest">Oldest</option>
          <option value="name_asc">Name A-Z</option>
          <option value="name_desc">Name Z-A</option>
          <option value="price_asc">Price Low-High</option>
          <option value="price_desc">Price High-Low</option>
        </select>
        <button onClick={fetchProducts} className={styles.refreshBtn}>Refresh</button>
      </div>

      {loading ? (
        <div className={styles.skeletonWrapper}>
          {[...Array(pageSize)].map((_, i) => (
            <div key={i} className={styles.skeletonRow} />
          ))}
        </div>
      ) : error ? (
        <div className={styles.errorState}>
          <p>{error}</p>
          <button onClick={fetchProducts} className={styles.retryBtn}>Retry</button>
        </div>
      ) : products.length === 0 ? (
        <div className={styles.emptyState}>No products found.</div>
      ) : (
        <>
          <div className={styles.tableWrapper}>
            <table className={styles.table}>
              <thead>
                <tr>
                  <th>Image</th>
                  <th>Product Name</th>
                  <th>Category</th>
                  <th>Base Price</th>
                  <th>Status</th>
                  <th>Created</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {products.map((product, idx) => (
                  <tr key={product.id} className={styles.row} style={{ animationDelay: `${idx * 0.02}s` }}>
                    <td className={styles.imageCell}>
                      {product.image_url ? (
                        <img src={product.image_url} alt={product.name} className={styles.productImage} />
                      ) : (
                        <div className={styles.noImage}>No img</div>
                      )}
                    </td>
                    <td className={styles.nameCell}>{product.name}</td>
                    <td>{product.categories?.name || "—"}</td>
                    <td>PKR {product.basePrice}</td>
                    <td>
                      <span className={`${styles.statusBadge} ${product.is_active ? styles.activeBadge : styles.inactiveBadge}`}>
                        {product.is_active ? "Active" : "Inactive"}
                      </span>
                    </td>
                    <td>{formatDate(product.created_at)}</td>
                    <td className={styles.actionsCell}>
                      <button onClick={() => handleEdit(product)} className={styles.actionBtn} title="Edit">✏️</button>
                      <button onClick={() => handleManageSizes(product)} className={styles.actionBtn} title="Manage Sizes">📏</button>
                      <button onClick={() => handleManageImages(product)} className={styles.actionBtn} title="Manage Images">🖼️</button>
                      <button onClick={() => handleToggleActive(product)} className={styles.actionBtn} title={product.is_active ? "Disable" : "Enable"}>
                        {product.is_active ? "🔴" : "🟢"}
                      </button>
                      <button onClick={() => handleDelete(product)} className={`${styles.actionBtn} ${styles.deleteBtn}`} title={product.is_active ? "Soft delete" : "Permanent delete"}>
                        {product.is_active ? "🗑️" : "💀"}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {Math.ceil(totalCount / pageSize) > 1 && (
            <div className={styles.pagination}>
              <button
                onClick={() => setCurrentPage(p => Math.max(1, p - 1))}
                disabled={currentPage === 1}
                className={styles.pageBtn}
              >
                Previous
              </button>
              <span className={styles.pageInfo}>Page {currentPage} of {Math.ceil(totalCount / pageSize)}</span>
              <button
                onClick={() => setCurrentPage(p => Math.min(Math.ceil(totalCount / pageSize), p + 1))}
                disabled={currentPage === Math.ceil(totalCount / pageSize)}
                className={styles.pageBtn}
              >
                Next
              </button>
            </div>
          )}
        </>
      )}

      {showEditorModal && (
        <ProductEditorModal
          product={selectedProduct}
          onClose={() => setShowEditorModal(false)}
          onSave={() => {
            setShowEditorModal(false);
            fetchProducts();
          }}
        />
      )}

      {showImageManager && imageManagerProduct && (
        <ProductImageManager
          product={imageManagerProduct}
          onClose={() => setShowImageManager(false)}
          onSave={() => {
            setShowImageManager(false);
            fetchProducts();
          }}
        />
      )}
    </div>
  );
}

// Product Image Manager Modal (unchanged, but include it)
function ProductImageManager({ product, onClose, onSave }) {
  const [images, setImages] = useState([]);
  const [loading, setLoading] = useState(true);
  const [newImageUrl, setNewImageUrl] = useState("");
  const [newAltText, setNewAltText] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(null);

  useEffect(() => {
    const fetchImages = async () => {
      const { data, error } = await supabase
        .from("product_images")
        .select("*")
        .eq("product_id", product.id)
        .order("display_order", { ascending: true });
      if (error) console.error(error);
      else setImages(data || []);
      setLoading(false);
    };
    fetchImages();
  }, [product.id]);

  const handleAdd = async () => {
    if (!newImageUrl.trim()) return;
    setSaving(true);
    const { error } = await supabase
      .from("product_images")
      .insert({
        product_id: product.id,
        image_url: newImageUrl.trim(),
        alt_text: newAltText.trim() || null,
        display_order: images.length,
      });
    if (error) {
      setError(error.message);
    } else {
      setNewImageUrl("");
      setNewAltText("");
      const { data } = await supabase.from("product_images").select("*").eq("product_id", product.id).order("display_order");
      setImages(data || []);
      setError(null);
    }
    setSaving(false);
  };

  const handleDelete = async (imageId) => {
    if (!confirm("Delete this image?")) return;
    const { error } = await supabase.from("product_images").delete().eq("id", imageId);
    if (error) alert("Failed to delete");
    else setImages(prev => prev.filter(img => img.id !== imageId));
  };

  const handleMoveUp = async (image, idx) => {
    if (idx === 0) return;
    const prev = images[idx - 1];
    await supabase.from("product_images").update({ display_order: prev.display_order }).eq("id", image.id);
    await supabase.from("product_images").update({ display_order: image.display_order }).eq("id", prev.id);
    setImages(prev => {
      const newArr = [...prev];
      [newArr[idx], newArr[idx - 1]] = [newArr[idx - 1], newArr[idx]];
      return newArr;
    });
  };

  const handleMoveDown = async (image, idx) => {
    if (idx === images.length - 1) return;
    const next = images[idx + 1];
    await supabase.from("product_images").update({ display_order: next.display_order }).eq("id", image.id);
    await supabase.from("product_images").update({ display_order: image.display_order }).eq("id", next.id);
    setImages(prev => {
      const newArr = [...prev];
      [newArr[idx], newArr[idx + 1]] = [newArr[idx + 1], newArr[idx]];
      return newArr;
    });
  };

  if (loading) return <div className={styles.modalLoading}>Loading images...</div>;

  return (
    <div className={styles.modalOverlay} onClick={onClose}>
      <div className={styles.modal} onClick={e => e.stopPropagation()}>
        <div className={styles.modalHeader}>
          <h3>Manage Images – {product.name}</h3>
          <button onClick={onClose} className={styles.closeModal}>✕</button>
        </div>
        <div className={styles.modalBody}>
          {error && <div className={styles.errorMsg}>{error}</div>}
          <div className={styles.addImageForm}>
            <input
              type="text"
              placeholder="Image URL"
              value={newImageUrl}
              onChange={e => setNewImageUrl(e.target.value)}
              className={styles.imageUrlInput}
            />
            <input
              type="text"
              placeholder="Alt text"
              value={newAltText}
              onChange={e => setNewAltText(e.target.value)}
              className={styles.altTextInput}
            />
            <button onClick={handleAdd} disabled={saving} className={styles.addImageBtn}>Add</button>
          </div>
          <div className={styles.imageList}>
            {images.length === 0 && <p className={styles.noImages}>No images yet.</p>}
            {images.map((img, idx) => (
              <div key={img.id} className={styles.imageRow}>
                <img src={img.image_url} alt={img.alt_text || "product"} className={styles.thumb} />
                <div className={styles.imageInfo}>
                  <span className={styles.altDisplay}>{img.alt_text || "No alt"}</span>
                  <div className={styles.imageActions}>
                    <button onClick={() => handleMoveUp(img, idx)} disabled={idx === 0}>↑</button>
                    <button onClick={() => handleMoveDown(img, idx)} disabled={idx === images.length - 1}>↓</button>
                    <button onClick={() => handleDelete(img.id)}>🗑️</button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
        <div className={styles.modalFooter}>
          <button onClick={onClose} className={styles.cancelBtn}>Close</button>
          <button onClick={() => { onSave(); onClose(); }} className={styles.saveBtn}>Save & Close</button>
        </div>
      </div>
    </div>
  );
}