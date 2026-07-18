"use client";

import { useState, useEffect, useCallback } from "react";
import { useRouter } from "next/navigation";
import { supabase } from "@/lib/supabase/client";
import { getCurrentProfile } from "@/lib/auth/auth-service";
import styles from "./ReviewsPage.module.css";

export default function ReviewsPage() {
  const router = useRouter();
  const [profile, setProfile] = useState(null);
  const [reviews, setReviews] = useState([]);
  const [totalCount, setTotalCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [searchTerm, setSearchTerm] = useState("");
  const [ratingFilter, setRatingFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all"); // all, featured, hidden
  const [currentPage, setCurrentPage] = useState(1);
  const [stats, setStats] = useState({
    averageRating: 0,
    totalReviews: 0,
    counts: { 5: 0, 4: 0, 3: 0, 2: 0, 1: 0 },
  });
  const pageSize = 10;

  // Check role (admin or manager)
  useEffect(() => {
    const loadProfile = async () => {
      const res = await getCurrentProfile();
      if (!res.success || !res.data) {
        router.push("/login?redirect=/dashboard/reviews");
        return;
      }
      const role = res.data.role;
      if (role !== "admin" && role !== "manager") {
        router.push("/");
        return;
      }
      setProfile(res.data);
    };
    loadProfile();
  }, [router]);

  // Fetch statistics
  const fetchStats = useCallback(async () => {
    const { data, error } = await supabase
      .from("reviews")
      .select("rating");
    if (!error && data) {
      const total = data.length;
      const sum = data.reduce((acc, r) => acc + r.rating, 0);
      const avg = total ? (sum / total).toFixed(1) : 0;
      const counts = { 5: 0, 4: 0, 3: 0, 2: 0, 1: 0 };
      data.forEach(r => { if (r.rating >= 1 && r.rating <= 5) counts[r.rating]++; });
      setStats({ averageRating: avg, totalReviews: total, counts });
    }
  }, []);

  // Fetch reviews with filters, search, pagination
  const fetchReviews = useCallback(async () => {
    if (!profile) return;
    setLoading(true);
    setError(null);
    try {
      let query = supabase
        .from("reviews")
        .select(`
          id,
          rating,
          review,
          is_featured,
          is_hidden,
          created_at,
          user_id,
          order_id
        `, { count: "exact" });

      // Search by review text
      if (searchTerm) {
        query = query.ilike("review", `%${searchTerm}%`);
      }

      // Rating filter
      if (ratingFilter !== "all") {
        query = query.eq("rating", parseInt(ratingFilter));
      }

      // Status filter
      if (statusFilter === "featured") {
        query = query.eq("is_featured", true);
      } else if (statusFilter === "hidden") {
        query = query.eq("is_hidden", true);
      }

      // Pagination
      const from = (currentPage - 1) * pageSize;
      const to = from + pageSize - 1;
      query = query.range(from, to).order("created_at", { ascending: false });

      const { data, error, count } = await query;
      if (error) throw error;
      setReviews(data || []);
      setTotalCount(count || 0);
    } catch (err) {
      console.error(err);
      setError(err.message || "Failed to load reviews.");
    } finally {
      setLoading(false);
    }
  }, [profile, searchTerm, ratingFilter, statusFilter, currentPage, pageSize]);

  useEffect(() => {
    if (profile) {
      fetchStats();
      fetchReviews();
    }
  }, [fetchStats, fetchReviews, profile]);

  // Reset page when filters change
  useEffect(() => {
    setCurrentPage(1);
  }, [searchTerm, ratingFilter, statusFilter]);

  // Actions
  const toggleFeatured = async (reviewId, currentFeatured) => {
    const { error } = await supabase
      .from("reviews")
      .update({ is_featured: !currentFeatured })
      .eq("id", reviewId);
    if (!error) fetchReviews();
  };

  const toggleHidden = async (reviewId, currentHidden) => {
    const { error } = await supabase
      .from("reviews")
      .update({ is_hidden: !currentHidden })
      .eq("id", reviewId);
    if (!error) fetchReviews();
  };

  const deleteReview = async (reviewId) => {
    if (!confirm("Are you sure you want to delete this review?")) return;
    const { error } = await supabase.from("reviews").delete().eq("id", reviewId);
    if (!error) {
      fetchReviews();
      fetchStats();
    }
  };

  const formatDate = (date) => new Date(date).toLocaleDateString();

  const renderStars = (rating) => {
    return "★".repeat(rating) + "☆".repeat(5 - rating);
  };

  if (!profile) return null;

  return (
    <div className={styles.container}>
      <h1 className={styles.title}>Review Management</h1>

      {/* Statistics Cards */}
      <div className={styles.statsGrid}>
        <div className={styles.statCard}>
          <div className={styles.statValue}>{stats.averageRating}</div>
          <div className={styles.statLabel}>Average Rating</div>
          <div className={styles.stars}>{renderStars(Math.round(stats.averageRating))}</div>
        </div>
        <div className={styles.statCard}>
          <div className={styles.statValue}>{stats.totalReviews}</div>
          <div className={styles.statLabel}>Total Reviews</div>
        </div>
        {[5,4,3,2,1].map(star => (
          <div key={star} className={styles.statCard}>
            <div className={styles.statValue}>{stats.counts[star]}</div>
            <div className={styles.statLabel}>{star} Star</div>
          </div>
        ))}
      </div>

      {/* Filters Bar */}
      <div className={styles.filtersBar}>
        <div className={styles.searchWrapper}>
          <input
            type="text"
            placeholder="Search review text..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className={styles.searchInput}
          />
        </div>
        <select
          value={ratingFilter}
          onChange={(e) => setRatingFilter(e.target.value)}
          className={styles.filterSelect}
        >
          <option value="all">All Ratings</option>
          <option value="5">5 Stars</option>
          <option value="4">4 Stars</option>
          <option value="3">3 Stars</option>
          <option value="2">2 Stars</option>
          <option value="1">1 Star</option>
        </select>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className={styles.filterSelect}
        >
          <option value="all">All Reviews</option>
          <option value="featured">Featured</option>
          <option value="hidden">Hidden</option>
        </select>
        <button onClick={() => fetchReviews()} className={styles.refreshBtn}>Refresh</button>
      </div>

      {loading ? (
        <div className={styles.skeletonList}>
          {[...Array(5)].map((_, i) => (
            <div key={i} className={styles.skeletonRow} />
          ))}
        </div>
      ) : error ? (
        <div className={styles.errorState}>
          <p>{error}</p>
          <button onClick={fetchReviews} className={styles.retryBtn}>Retry</button>
        </div>
      ) : reviews.length === 0 ? (
        <div className={styles.emptyState}>No reviews found.</div>
      ) : (
        <>
          <div className={styles.reviewsList}>
            {reviews.map((review) => (
              <div key={review.id} className={`${styles.reviewCard} ${review.is_hidden ? styles.hiddenCard : ""}`}>
                <div className={styles.reviewHeader}>
                  <div className={styles.stars}>{renderStars(review.rating)}</div>
                  <div className={styles.badges}>
                    {review.is_featured && <span className={styles.featuredBadge}>Featured</span>}
                    {review.is_hidden && <span className={styles.hiddenBadge}>Hidden</span>}
                  </div>
                </div>
                <p className={styles.reviewText}>{review.review || "No review text"}</p>
                <div className={styles.reviewFooter}>
                  <span className={styles.date}>{formatDate(review.created_at)}</span>
                  <div className={styles.actions}>
                    <button
                      onClick={() => toggleFeatured(review.id, review.is_featured)}
                      className={styles.actionBtn}
                      title={review.is_featured ? "Unfeature" : "Feature"}
                    >
                      {review.is_featured ? "⭐ Featured" : "☆ Feature"}
                    </button>
                    <button
                      onClick={() => toggleHidden(review.id, review.is_hidden)}
                      className={styles.actionBtn}
                      title={review.is_hidden ? "Unhide" : "Hide"}
                    >
                      {review.is_hidden ? "👁️ Unhide" : "🙈 Hide"}
                    </button>
                    <button
                      onClick={() => deleteReview(review.id)}
                      className={`${styles.actionBtn} ${styles.deleteBtn}`}
                      title="Delete"
                    >
                      🗑️ Delete
                    </button>
                  </div>
                </div>
              </div>
            ))}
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
    </div>
  );
}