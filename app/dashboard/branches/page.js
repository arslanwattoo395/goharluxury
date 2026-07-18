"use client";

import { useState, useEffect, useCallback } from "react";
import { useRouter } from "next/navigation";
import { supabase } from "@/lib/supabase/client";
import { getCurrentProfile } from "@/lib/auth/auth-service";
// Placeholder – implement later
import BranchEditorModal from "@/components/admin/BranchEditorModal";
import styles from "./BranchesPage.module.css";

export default function BranchesPage() {
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [branches, setBranches] = useState([]);
  const [totalCount, setTotalCount] = useState(0);
  const [error, setError] = useState(null);
  const [searchTerm, setSearchTerm] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [sortBy, setSortBy] = useState("name_asc");
  const [currentPage, setCurrentPage] = useState(1);
  const [editingBranch, setEditingBranch] = useState(null);
  const [showModal, setShowModal] = useState(false);
  const [isManagerOrAdmin, setIsManagerOrAdmin] = useState(false);

  const pageSize = 10;

  // Check authentication and role
  useEffect(() => {
    const checkAuth = async () => {
      const profile = await getCurrentProfile();
      if (!profile.success || !profile.data) {
        router.push("/login?redirect=/dashboard/branches");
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

  const fetchBranches = useCallback(async () => {
    if (!isManagerOrAdmin) return;
    setLoading(true);
    setError(null);
    try {
      let query = supabase.from("branches").select("*", { count: "exact" });

      // Search
      if (searchTerm) {
        query = query.or(
          `name.ilike.%${searchTerm}%,code.ilike.%${searchTerm}%,city.ilike.%${searchTerm}%,manager_name.ilike.%${searchTerm}%`
        );
      }
      // Status filter
      if (statusFilter === "active") query = query.eq("is_active", true);
      else if (statusFilter === "inactive") query = query.eq("is_active", false);

      // Sorting
      switch (sortBy) {
        case "name_asc":
          query = query.order("name", { ascending: true });
          break;
        case "name_desc":
          query = query.order("name", { ascending: false });
          break;
        case "city_asc":
          query = query.order("city", { ascending: true });
          break;
        case "newest":
          query = query.order("created_at", { ascending: false });
          break;
        case "oldest":
          query = query.order("created_at", { ascending: true });
          break;
        default:
          query = query.order("name", { ascending: true });
      }

      // Pagination
      const from = (currentPage - 1) * pageSize;
      const to = from + pageSize - 1;
      query = query.range(from, to);

      const { data, error, count } = await query;
      if (error) throw error;
      setBranches(data || []);
      setTotalCount(count || 0);
    } catch (err) {
      console.error("Fetch branches error:", err);
      setError(err.message || "Failed to load branches.");
    } finally {
      setLoading(false);
    }
  }, [isManagerOrAdmin, searchTerm, statusFilter, sortBy, currentPage, pageSize]);

  useEffect(() => {
    if (isManagerOrAdmin) fetchBranches();
  }, [fetchBranches, isManagerOrAdmin]);

  // Reset page when filters change
  useEffect(() => {
    setCurrentPage(1);
  }, [searchTerm, statusFilter, sortBy]);

  const handleToggleActive = async (branch) => {
    const newStatus = !branch.is_active;
    const { error } = await supabase
      .from("branches")
      .update({ is_active: newStatus, updated_at: new Date().toISOString() })
      .eq("id", branch.id);
    if (error) alert("Failed to update status");
    else fetchBranches();
  };

  const handleEdit = (branch) => {
    setEditingBranch(branch);
    setShowModal(true);
  };

  const handleCreate = () => {
    setEditingBranch(null);
    setShowModal(true);
  };

  const formatDate = (date) => new Date(date).toLocaleDateString();

  if (!isManagerOrAdmin) return null;

  return (
    <div className={styles.container}>
      <div className={styles.header}>
        <h1 className={styles.title}>Branches Management</h1>
        <button onClick={handleCreate} className={styles.createBtn}>+ Add Branch</button>
      </div>

      <div className={styles.filtersBar}>
        <div className={styles.searchWrapper}>
          <input
            type="text"
            placeholder="Search by name, code, city or manager..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className={styles.searchInput}
            aria-label="Search branches"
          />
        </div>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className={styles.filterSelect}
        >
          <option value="all">All Branches</option>
          <option value="active">Active</option>
          <option value="inactive">Inactive</option>
        </select>
        <select
          value={sortBy}
          onChange={(e) => setSortBy(e.target.value)}
          className={styles.filterSelect}
        >
          <option value="name_asc">Name (A-Z)</option>
          <option value="name_desc">Name (Z-A)</option>
          <option value="city_asc">City (A-Z)</option>
          <option value="newest">Newest First</option>
          <option value="oldest">Oldest First</option>
        </select>
        <button onClick={fetchBranches} className={styles.refreshBtn}>Refresh</button>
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
          <button onClick={fetchBranches} className={styles.retryBtn}>Retry</button>
        </div>
      ) : branches.length === 0 ? (
        <div className={styles.emptyState}>No branches found.</div>
      ) : (
        <>
          <div className={styles.tableWrapper}>
            <table className={styles.table}>
              <thead>
                <tr>
                  <th>Image</th>
                  <th>Name</th>
                  <th>Code</th>
                  <th>City</th>
                  <th>Phone</th>
                  <th>Manager</th>
                  <th>Radius (km)</th>
                  <th>Status</th>
                  <th>Created</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {branches.map((branch, idx) => (
                  <tr key={branch.id} className={styles.row} style={{ animationDelay: `${idx * 0.02}s` }}>
                    <td className={styles.imageCell}>
                      {branch.cover_image ? (
                        <img src={branch.cover_image} alt={branch.name} className={styles.branchImage} />
                      ) : (
                        <div className={styles.noImage}>No img</div>
                      )}
                    </td>
                    <td className={styles.nameCell}>{branch.name}</td>
                    <td>{branch.code || "—"}</td>
                    <td>{branch.city}</td>
                    <td>{branch.phone || "—"}</td>
                    <td>{branch.manager_name || "—"}</td>
                    <td>{branch.delivery_radius ?? "—"}</td>
                    <td>
                      <span className={`${styles.statusBadge} ${branch.is_active ? styles.activeBadge : styles.inactiveBadge}`}>
                        {branch.is_active ? "Active" : "Inactive"}
                      </span>
                    </td>
                    <td>{formatDate(branch.created_at)}</td>
                    <td className={styles.actionsCell}>
                      <button onClick={() => handleEdit(branch)} className={styles.actionBtn} title="Edit">✏️</button>
                      <button onClick={() => handleToggleActive(branch)} className={styles.actionBtn} title={branch.is_active ? "Disable" : "Enable"}>
                        {branch.is_active ? "🔴" : "🟢"}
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
        <BranchEditorModal
          branch={editingBranch}
          onClose={() => setShowModal(false)}
          onSave={() => {
            setShowModal(false);
            fetchBranches();
          }}
        />
      )}
    </div>
  );
}