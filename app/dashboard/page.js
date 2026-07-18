// src/app/dashboard/page.js
"use client";

import { useState, useEffect, useCallback } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { supabase } from "@/lib/supabase/client";
import { getCurrentProfile } from "@/lib/auth/auth-service";
import styles from "./DashboardPage.module.css";

export default function DashboardPage() {
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [profile, setProfile] = useState(null);
  const [stats, setStats] = useState({
    totalOrders: 0,
    pendingOrders: 0,
    completedOrders: 0,
    totalRevenue: 0,
    totalProducts: 0,
    totalCategories: 0,
    totalBranches: 0,
  });
  const [recentOrders, setRecentOrders] = useState([]);

  // Helper to format currency
  const formatCurrency = (amount) => `PKR ${amount.toLocaleString()}`;

  // Fetch profile and data
  useEffect(() => {
    const loadData = async () => {
      setLoading(true);
      setError(null);
      try {
        // 1. Get profile and check role
        const profileRes = await getCurrentProfile();
        if (!profileRes.success || !profileRes.data) {
          router.push("/login?redirect=/dashboard");
          return;
        }
        const userProfile = profileRes.data;
        setProfile(userProfile);
        const role = userProfile.role;
        const branchId = userProfile.branch_id; // manager's branch

        // 2. Build queries based on role
        let ordersQuery = supabase.from("orders").select("*");
        if (role === "manager" && branchId) {
          ordersQuery = ordersQuery.eq("branch_id", branchId);
        }

        // Total orders & stats
        const { data: orders, error: ordersError } = await ordersQuery;
        if (ordersError) throw ordersError;

        const totalOrders = orders?.length || 0;
        const pendingOrders = orders?.filter(o => o.status === "pending").length || 0;
        const completedOrders = orders?.filter(o => o.status === "delivered").length || 0;
        const totalRevenue = orders?.reduce((sum, o) => sum + (o.total || 0), 0) || 0;

        // Products count
        let productsQuery = supabase.from("products").select("id", { count: "exact", head: true });
        if (role === "manager" && branchId) {
          // For manager, we need to count products that are available at their branch? Or just all active products? Usually products are global, but manager may only see products assigned to branch. For simplicity, we'll count all active products.
          // Better: count products that are active (no branch restriction for manager overview)
          productsQuery = productsQuery.eq("is_active", true);
        } else {
          productsQuery = productsQuery.eq("is_active", true);
        }
        const { count: totalProducts, error: productsError } = await productsQuery;
        if (productsError) throw productsError;

        // Categories count
        const { count: totalCategories, error: categoriesError } = await supabase
          .from("categories")
          .select("id", { count: "exact", head: true });
        if (categoriesError) throw categoriesError;

        // Branches count (admin only sees all branches; manager sees 1)
        let totalBranches = 0;
        if (role === "admin") {
          const { count, error: branchesError } = await supabase
            .from("branches")
            .select("id", { count: "exact", head: true });
          if (branchesError) throw branchesError;
          totalBranches = count || 0;
        } else {
          totalBranches = 1; // manager only works in one branch
        }

        setStats({
          totalOrders,
          pendingOrders,
          completedOrders,
          totalRevenue,
          totalProducts: totalProducts || 0,
          totalCategories: totalCategories || 0,
          totalBranches,
        });

        // Recent orders (latest 10)
        let recentQuery = supabase
          .from("orders")
          .select(`
            id,
            order_number,
            customer_name,
            status,
            total,
            created_at,
            branches (name)
          `)
          .order("created_at", { ascending: false })
          .limit(10);
        if (role === "manager" && branchId) {
          recentQuery = recentQuery.eq("branch_id", branchId);
        }
        const { data: recent, error: recentError } = await recentQuery;
        if (recentError) throw recentError;
        setRecentOrders(recent || []);
      } catch (err) {
        console.error("Dashboard error:", err);
        setError(err.message || "Failed to load dashboard data.");
      } finally {
        setLoading(false);
      }
    };
    loadData();
  }, [router]);

  // Loading skeletons
  if (loading) {
    return (
      <div className={styles.container}>
        <div className={styles.cardsGrid}>
          {[...Array(7)].map((_, i) => (
            <div key={i} className={styles.skeletonCard} />
          ))}
        </div>
        <div className={styles.skeletonTable} />
      </div>
    );
  }

  if (error) {
    return (
      <div className={styles.container}>
        <div className={styles.errorState}>
          <p>{error}</p>
          <button onClick={() => window.location.reload()} className={styles.retryBtn}>
            Retry
          </button>
        </div>
      </div>
    );
  }

  if (!profile) return null;

  const role = profile.role;

  return (
    <div className={styles.container}>
      <div className={styles.cardsGrid}>
        <div className={styles.card}>
          <div className={styles.cardTitle}>Total Orders</div>
          <div className={styles.cardValue}>{stats.totalOrders}</div>
        </div>
        <div className={styles.card}>
          <div className={styles.cardTitle}>Pending Orders</div>
          <div className={styles.cardValue}>{stats.pendingOrders}</div>
        </div>
        <div className={styles.card}>
          <div className={styles.cardTitle}>Completed Orders</div>
          <div className={styles.cardValue}>{stats.completedOrders}</div>
        </div>
        <div className={styles.card}>
          <div className={styles.cardTitle}>Total Revenue</div>
          <div className={styles.cardValue}>{formatCurrency(stats.totalRevenue)}</div>
        </div>
        <div className={styles.card}>
          <div className={styles.cardTitle}>Products</div>
          <div className={styles.cardValue}>{stats.totalProducts}</div>
        </div>
        <div className={styles.card}>
          <div className={styles.cardTitle}>Categories</div>
          <div className={styles.cardValue}>{stats.totalCategories}</div>
        </div>
        <div className={styles.card}>
          <div className={styles.cardTitle}>Branches</div>
          <div className={styles.cardValue}>{stats.totalBranches}</div>
        </div>
      </div>

      <div className={styles.section}>
        <div className={styles.sectionHeader}>
          <h2 className={styles.sectionTitle}>Recent Orders</h2>
          <Link href="/dashboard/orders" className={styles.viewAllLink}>View All →</Link>
        </div>
        <div className={styles.tableWrapper}>
          <table className={styles.table}>
            <thead>
              <tr>
                <th>Order #</th>
                <th>Customer</th>
                <th>Branch</th>
                <th>Status</th>
                <th>Total</th>
                <th>Date</th>
              </tr>
            </thead>
            <tbody>
              {recentOrders.length === 0 ? (
                <tr>
                  <td colSpan="6" className={styles.emptyRow}>No orders yet</td>
                </tr>
              ) : (
                recentOrders.map((order) => (
                  <tr key={order.id} className={styles.row}>
                    <td>{order.order_number}</td>
                    <td>{order.customer_name || "Guest"}</td>
                    <td>{order.branches?.name || "—"}</td>
                    <td>
                      <span className={`${styles.statusBadge} ${styles[order.status]}`}>
                        {order.status?.replace(/_/g, " ")}
                      </span>
                    </td>
                    <td>{formatCurrency(order.total)}</td>
                    <td>{new Date(order.created_at).toLocaleDateString()}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      <div className={styles.quickActions}>
        <h2 className={styles.sectionTitle}>Quick Actions</h2>
        <div className={styles.actionsGrid}>
          <Link href="/dashboard/products/new" className={styles.actionCard}>
            <div className={styles.actionIcon}>➕</div>
            <span>Create Product</span>
          </Link>
          <Link href="/dashboard/categories" className={styles.actionCard}>
            <div className={styles.actionIcon}>🏷️</div>
            <span>Manage Categories</span>
          </Link>
          <Link href="/dashboard/branches" className={styles.actionCard}>
            <div className={styles.actionIcon}>🏢</div>
            <span>Manage Branches</span>
          </Link>
          <Link href="/dashboard/orders" className={styles.actionCard}>
            <div className={styles.actionIcon}>📋</div>
            <span>View Orders</span>
          </Link>
        </div>
      </div>
    </div>
  );
}