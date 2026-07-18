"use client";

import { useState, useEffect, useCallback } from "react";
import { useRouter } from "next/navigation";
import { supabase } from "@/lib/supabase/client";
import { getCurrentProfile } from "@/lib/auth/auth-service";
import DealsEditorModal from "@/components/admin/DealsEditorModal";
import styles from "./DealsManagement.module.css";

export default function DealsManagementPage() {
  const router = useRouter();
  const [profile, setProfile] = useState(null);
  const [deals, setDeals] = useState([]);
  const [totalCount, setTotalCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [searchTerm, setSearchTerm] = useState("");
  const [statusFilter, setStatusFilter] = useState("all"); // all, active, expired, upcoming
  const [sortBy, setSortBy] = useState("newest");
  const [currentPage, setCurrentPage] = useState(1);
  const [selectedDeal, setSelectedDeal] = useState(null);
  const [showModal, setShowModal] = useState(false);
  const pageSize = 10;

  // Check role
  useEffect(() => {
    const checkAuth = async () => {
      const res = await getCurrentProfile();
      if (!res.success || !res.data) {
        router.push("/login?redirect=/dashboard/deals");
        return;
      }
      if (res.data.role !== "admin" && res.data.role !== "manager") {
        router.push("/");
        return;
      }
      setProfile(res.data);
    };
    checkAuth();
  }, [router]);

  const fetchDeals = useCallback(async () => {
    if (!profile) return;
    setLoading(true);
    setError(null);
    try {
      let query = supabase.from("deals").select("*", { count: "exact" });

      // Search by title
      if (searchTerm) {
        query = query.ilike("title", `%${searchTerm}%`);
      }

      // Filter by status
      const now = new Date().toISOString();
      if (statusFilter === "active") {
        query = query.lte("start_date", now).gte("end_date", now);
      } else if (statusFilter === "expired") {
        query = query.lt("end_date", now);
      } else if (statusFilter === "upcoming") {
        query = query.gt("start_date", now);
      }

      // Sorting
      switch (sortBy) {
        case "title_asc":
          query = query.order("title", { ascending: true });
          break;
        case "title_desc":
          query = query.order("title", { ascending: false });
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

      // Pagination
      const from = (currentPage - 1) * pageSize;
      const to = from + pageSize - 1;
      const { data, error, count } = await query.range(from, to);
      if (error) throw error;
      setDeals(data || []);
      setTotalCount(count || 0);
    } catch (err) {
      console.error(err);
      setError(err.message || "Failed to load deals.");
    } finally {
      setLoading(false);
    }
  }, [profile, searchTerm, statusFilter, sortBy, currentPage, pageSize]);

  useEffect(() => {
    if (profile) fetchDeals();
  }, [fetchDeals, profile]);

  // Reset page when filters change
  useEffect(() => {
    setCurrentPage(1);
  }, [searchTerm, statusFilter, sortBy]);

  const handleToggleFeatured = async (deal) => {
    const { error } = await supabase
      .from("deals")
      .update({ is_featured: !deal.is_featured, updated_at: new Date().toISOString() })
      .eq("id", deal.id);
    if (error) alert("Failed to update featured status");
    else fetchDeals();
  };

  const handleDelete = async (deal) => {
    if (!confirm(`Delete "${deal.title}"?`)) return;
    const { error } = await supabase.from("deals").delete().eq("id", deal.id);
    if (error) alert("Failed to delete deal");
    else fetchDeals();
  };

  const handleEdit = (deal) => {
    setSelectedDeal(deal);
    setShowModal(true);
  };

  const handleCreate = () => {
    setSelectedDeal(null);
    setShowModal(true);
  };

  const formatDate = (date) => new Date(date).toLocaleDateString();
  const now = new Date();

  if (!profile) return null;

  return (
    <div className={styles.container}>
      <div className={styles.header}>
        <h1 className={styles.title}>Deals Management</h1>
        <button onClick={handleCreate} className={styles.createBtn}>+ Add Deal</button>
      </div>

      <div className={styles.filtersBar}>
        <div className={styles.searchWrapper}>
          <input
            type="text"
            placeholder="Search deals by title..."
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
          <option value="all">All Deals</option>
          <option value="active">Active</option>
          <option value="expired">Expired</option>
          <option value="upcoming">Upcoming</option>
        </select>
        <select
          value={sortBy}
          onChange={(e) => setSortBy(e.target.value)}
          className={styles.filterSelect}
        >
          <option value="newest">Newest First</option>
          <option value="oldest">Oldest First</option>
          <option value="title_asc">Title A-Z</option>
          <option value="title_desc">Title Z-A</option>
          <option value="price_asc">Price Low-High</option>
          <option value="price_desc">Price High-Low</option>
        </select>
        <button onClick={fetchDeals} className={styles.refreshBtn}>Refresh</button>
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
          <button onClick={fetchDeals} className={styles.retryBtn}>Retry</button>
        </div>
      ) : deals.length === 0 ? (
        <div className={styles.emptyState}>No deals found.</div>
      ) : (
        <>
          <div className={styles.tableWrapper}>
            <table className={styles.table}>
              <thead>
                <tr>
                  <th>Title</th>
                  <th>Price</th>
                  <th>Original Price</th>
                  <th>Status</th>
                  <th>Featured</th>
                  <th>Start Date</th>
                  <th>End Date</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {deals.map((deal) => {
                  const isActive = new Date(deal.start_date) <= now && new Date(deal.end_date) >= now;
                  return (
                    <tr key={deal.id} className={styles.row}>
                      <td className={styles.titleCell}>{deal.title}</td>
                      <td>PKR {deal.price}</td>
                      <td>{deal.original_price ? `PKR ${deal.original_price}` : "—"}</td>
                      <td>
                        <span className={`${styles.statusBadge} ${isActive ? styles.active : styles.inactive}`}>
                          {isActive ? "Active" : "Inactive"}
                        </span>
                      </td>
                      <td>
                        <button
                          onClick={() => handleToggleFeatured(deal)}
                          className={styles.featuredBtn}
                          title={deal.is_featured ? "Unfeature" : "Feature"}
                        >
                          {deal.is_featured ? "⭐" : "☆"}
                        </button>
                      </td>
                      <td>{formatDate(deal.start_date)}</td>
                      <td>{formatDate(deal.end_date)}</td>
                      <td className={styles.actionsCell}>
                        <button onClick={() => handleEdit(deal)} className={styles.actionBtn}>✏️</button>
                        <button onClick={() => handleDelete(deal)} className={styles.actionBtn}>🗑️</button>
                      </td>
                    </tr>
                  );
                })}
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
        <DealsEditorModal
          deal={selectedDeal}
          onClose={() => setShowModal(false)}
          onSave={() => {
            setShowModal(false);
            fetchDeals();
          }}
        />
      )}
    </div>
  );
}