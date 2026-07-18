"use client";

import { useState, useEffect, useCallback } from "react";
import { useRouter } from "next/navigation";
import { supabase } from "@/lib/supabase/client";
import { getCurrentProfile } from "@/lib/auth/auth-service";
import CategoryEditorModal from "@/components/admin/CategoryEditorModal";
import styles from "./CategoriesPage.module.css";

export default function CategoriesPage() {
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [categories, setCategories] = useState([]);
  const [totalCount, setTotalCount] = useState(0);
  const [error, setError] = useState(null);
  const [searchTerm, setSearchTerm] = useState("");
  const [filterStatus, setFilterStatus] = useState("all");
  const [filterFeatured, setFilterFeatured] = useState("all");
  const [filterParent, setFilterParent] = useState("all");
  const [sortBy, setSortBy] = useState("sort_order_asc");
  const [currentPage, setCurrentPage] = useState(1);
  const [editingCategory, setEditingCategory] = useState(null);
  const [showModal, setShowModal] = useState(false);
  const [isManagerOrAdmin, setIsManagerOrAdmin] = useState(false);

  const pageSize = 10;

  useEffect(() => {
    const checkAuth = async () => {
      const profile = await getCurrentProfile();
      if (!profile.success || !profile.data) {
        router.push("/login?redirect=/dashboard/categories");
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

  const fetchCategories = useCallback(async () => {
    if (!isManagerOrAdmin) return;
    setLoading(true);
    setError(null);
    try {
      let query = supabase.from("categories").select("*", { count: "exact" });

      if (searchTerm) {
        query = query.or(
          `name.ilike.%${searchTerm}%,slug.ilike.%${searchTerm}%,description.ilike.%${searchTerm}%`
        );
      }
      if (filterStatus === "active") query = query.eq("is_active", true);
      else if (filterStatus === "inactive") query = query.eq("is_active", false);

      if (filterFeatured === "featured") query = query.eq("is_featured", true);
      else if (filterFeatured === "notFeatured") query = query.eq("is_featured", false);

      if (filterParent === "root") query = query.is("parent_category_id", null);
      else if (filterParent === "sub") query = query.not("parent_category_id", "is", null);

      switch (sortBy) {
        case "name_asc":
          query = query.order("name", { ascending: true });
          break;
        case "name_desc":
          query = query.order("name", { ascending: false });
          break;
        case "newest":
          query = query.order("created_at", { ascending: false });
          break;
        case "oldest":
          query = query.order("created_at", { ascending: true });
          break;
        case "sort_order_asc":
          query = query.order("sort_order", { ascending: true, nullsFirst: false });
          break;
        case "featured_first":
          query = query.order("is_featured", { ascending: false }).order("sort_order", { ascending: true });
          break;
        default:
          query = query.order("sort_order", { ascending: true });
      }

      const from = (currentPage - 1) * pageSize;
      const to = from + pageSize - 1;
      query = query.range(from, to);

      const { data, error, count } = await query;
      if (error) throw error;
      setCategories(data || []);
      setTotalCount(count || 0);
    } catch (err) {
      console.error("Fetch categories error:", err);
      setError(err.message || "Failed to load categories.");
    } finally {
      setLoading(false);
    }
  }, [isManagerOrAdmin, searchTerm, filterStatus, filterFeatured, filterParent, sortBy, currentPage, pageSize]);

  useEffect(() => {
    if (isManagerOrAdmin) fetchCategories();
  }, [fetchCategories, isManagerOrAdmin]);

  // Reset page when filters change
  useEffect(() => {
    setCurrentPage(1);
  }, [searchTerm, filterStatus, filterFeatured, filterParent, sortBy]);

  const handleToggleActive = async (category) => {
    const newStatus = !category.is_active;
    const { error } = await supabase
      .from("categories")
      .update({ is_active: newStatus, updated_at: new Date().toISOString() })
      .eq("id", category.id);
    if (error) alert("Failed to update status");
    else fetchCategories();
  };

  const handleToggleFeatured = async (category) => {
    const newFeatured = !category.is_featured;
    const { error } = await supabase
      .from("categories")
      .update({ is_featured: newFeatured, updated_at: new Date().toISOString() })
      .eq("id", category.id);
    if (error) alert("Failed to update featured status");
    else fetchCategories();
  };

  // Soft delete: set is_active = false
  const handleSoftDelete = async (category) => {
    if (!confirm(`Move "${category.name}" to trash? (It will be hidden from the menu but kept in database)`)) return;
    const { error } = await supabase
      .from("categories")
      .update({ is_active: false, updated_at: new Date().toISOString() })
      .eq("id", category.id);
    if (error) {
      alert("Failed to soft delete category");
      console.error(error);
    } else {
      fetchCategories();
    }
  };

  // Permanent delete: remove completely from database
  const handlePermanentDelete = async (category) => {
    // Check if any products reference this category
    const { data: products, error: productCheckError } = await supabase
      .from("products")
      .select("id")
      .eq("category_id", category.id)
      .limit(1);
    if (productCheckError) {
      console.error(productCheckError);
      alert("Could not verify if category has products.");
      return;
    }
    if (products && products.length > 0) {
      alert(`Cannot delete category "${category.name}" because it has products. Reassign or delete those products first.`);
      return;
    }

    if (!confirm(`⚠️ PERMANENT DELETE: This will completely remove "${category.name}" and all its subcategories. This action cannot be undone. Continue?`)) return;
    try {
      // First, handle subcategories – set their parent_category_id to null (or delete them recursively? We'll just set to null to avoid orphaned children)
      const { error: updateChildrenError } = await supabase
        .from("categories")
        .update({ parent_category_id: null })
        .eq("parent_category_id", category.id);
      if (updateChildrenError) throw updateChildrenError;

      // Delete the category
      const { error: deleteError } = await supabase
        .from("categories")
        .delete()
        .eq("id", category.id);
      if (deleteError) throw deleteError;

      alert(`Category "${category.name}" permanently deleted.`);
      fetchCategories();
    } catch (err) {
      console.error("Permanent delete error:", err);
      alert("Failed to permanently delete category. Check console for details.");
    }
  };

  const handleDelete = (category) => {
    if (category.is_active === false) {
      // Already inactive – ask for permanent deletion
      handlePermanentDelete(category);
    } else {
      handleSoftDelete(category);
    }
  };

  const handleEdit = (category) => {
    setEditingCategory(category);
    setShowModal(true);
  };

  const handleCreate = () => {
    setEditingCategory(null);
    setShowModal(true);
  };

  const formatDate = (date) => new Date(date).toLocaleDateString();

  if (!isManagerOrAdmin) return null;

  return (
    <div className={styles.container}>
      <div className={styles.header}>
        <h1 className={styles.title}>Categories Management</h1>
        <button onClick={handleCreate} className={styles.createBtn}>+ Add Category</button>
      </div>

      <div className={styles.filtersBar}>
        <div className={styles.searchWrapper}>
          <input
            type="text"
            placeholder="Search by name, slug or description..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className={styles.searchInput}
            aria-label="Search categories"
          />
        </div>
        <select
          value={filterStatus}
          onChange={(e) => setFilterStatus(e.target.value)}
          className={styles.filterSelect}
        >
          <option value="all">All Status</option>
          <option value="active">Active</option>
          <option value="inactive">Inactive</option>
        </select>
        <select
          value={filterFeatured}
          onChange={(e) => setFilterFeatured(e.target.value)}
          className={styles.filterSelect}
        >
          <option value="all">All Featured</option>
          <option value="featured">Featured</option>
          <option value="notFeatured">Not Featured</option>
        </select>
        <select
          value={filterParent}
          onChange={(e) => setFilterParent(e.target.value)}
          className={styles.filterSelect}
        >
          <option value="all">All Categories</option>
          <option value="root">Root Categories</option>
          <option value="sub">Subcategories</option>
        </select>
        <select
          value={sortBy}
          onChange={(e) => setSortBy(e.target.value)}
          className={styles.filterSelect}
        >
          <option value="sort_order_asc">Sort Order (Asc)</option>
          <option value="name_asc">Name A-Z</option>
          <option value="name_desc">Name Z-A</option>
          <option value="newest">Newest First</option>
          <option value="oldest">Oldest First</option>
          <option value="featured_first">Featured First</option>
        </select>
        <button onClick={fetchCategories} className={styles.refreshBtn}>Refresh</button>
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
          <button onClick={fetchCategories} className={styles.retryBtn}>Retry</button>
        </div>
      ) : categories.length === 0 ? (
        <div className={styles.emptyState}>No categories found.</div>
      ) : (
        <>
          <div className={styles.tableWrapper}>
            <table className={styles.table}>
              <thead>
                <tr>
                  <th>Image</th>
                  <th>Name</th>
                  <th>Slug</th>
                  <th>Parent</th>
                  <th>Description</th>
                  <th>Sort Order</th>
                  <th>Featured</th>
                  <th>Status</th>
                  <th>Created</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {categories.map((cat, idx) => (
                  <tr key={cat.id} className={styles.row} style={{ animationDelay: `${idx * 0.02}s` }}>
                    <td className={styles.imageCell}>
                      {cat.image_url ? (
                        <img src={cat.image_url} alt={cat.name} className={styles.categoryImage} />
                      ) : (
                        <div className={styles.noImage}>No img</div>
                      )}
                    </td>
                    <td className={styles.nameCell}>{cat.name}</td>
                    <td>{cat.slug}</td>
                    <td>{cat.parent_category_id ? "Subcategory" : "Root"}</td>
                    <td className={styles.descCell}>{cat.description?.substring(0, 60) || "—"}</td>
                    <td>{cat.sort_order ?? "—"}</td>
                    <td>
                      <span className={cat.is_featured ? styles.featuredBadge : styles.notFeaturedBadge}>
                        {cat.is_featured ? "Featured" : "No"}
                      </span>
                    </td>
                    <td>
                      <span className={`${styles.statusBadge} ${cat.is_active ? styles.activeBadge : styles.inactiveBadge}`}>
                        {cat.is_active ? "Active" : "Inactive"}
                      </span>
                    </td>
                    <td>{formatDate(cat.created_at)}</td>
                    <td className={styles.actionsCell}>
                      <button onClick={() => handleEdit(cat)} className={styles.actionBtn} title="Edit">✏️</button>
                      <button onClick={() => handleToggleActive(cat)} className={styles.actionBtn} title={cat.is_active ? "Disable" : "Enable"}>
                        {cat.is_active ? "🔴" : "🟢"}
                      </button>
                      <button onClick={() => handleToggleFeatured(cat)} className={styles.actionBtn} title="Toggle Featured">
                        {cat.is_featured ? "⭐" : "☆"}
                      </button>
                      <button onClick={() => handleDelete(cat)} className={styles.actionBtn} title={cat.is_active ? "Soft delete" : "Permanent delete"}>
                        {cat.is_active ? "🗑️" : "💀"}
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

      {showModal && (
        <CategoryEditorModal
          category={editingCategory}
          onClose={() => setShowModal(false)}
          onSave={() => {
            setShowModal(false);
            fetchCategories();
          }}
        />
      )}
    </div>
  );
}