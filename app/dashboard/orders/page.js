"use client";

import { useState, useEffect, useCallback } from "react";
import { useRouter } from "next/navigation";
import { supabase } from "@/lib/supabase/client";
import { getCurrentProfile } from "@/lib/auth/auth-service";
import OrderDetailsDrawer from "@/components/admin/OrderDetailsDrawer";
import styles from "./OrdersPage.module.css";

const statusOptions = [
  "pending",
  "confirmed",
  "preparing",
  "out_for_delivery",
  "delivered",
  "cancelled",
];

// Helper to format date as YYYY-MM-DD for input[type="date"]
const formatDateForInput = (date) => date.toISOString().split("T")[0];

// Helper to set date range presets
const getDateRange = (preset) => {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const yesterday = new Date(today);
  yesterday.setDate(today.getDate() - 1);
  const startOfWeek = new Date(today);
  startOfWeek.setDate(today.getDate() - today.getDay()); // Sunday
  const startOfMonth = new Date(today.getFullYear(), today.getMonth(), 1);
  const sevenDaysAgo = new Date(today);
  sevenDaysAgo.setDate(today.getDate() - 6);
  sevenDaysAgo.setHours(0, 0, 0, 0);
  const thirtyDaysAgo = new Date(today);
  thirtyDaysAgo.setDate(today.getDate() - 29);
  thirtyDaysAgo.setHours(0, 0, 0, 0);
  const endOfToday = new Date(today);
  endOfToday.setHours(23, 59, 59, 999);

  switch (preset) {
    case "today":
      return { startDate: today, endDate: endOfToday };
    case "yesterday":
      return { startDate: yesterday, endDate: new Date(yesterday.getTime() + 24 * 60 * 60 * 1000 - 1) };
    case "thisWeek":
      return { startDate: startOfWeek, endDate: endOfToday };
    case "thisMonth":
      return { startDate: startOfMonth, endDate: endOfToday };
    case "last7days":
      return { startDate: sevenDaysAgo, endDate: endOfToday };
    case "last30days":
      return { startDate: thirtyDaysAgo, endDate: endOfToday };
    default:
      return { startDate: null, endDate: null };
  }
};

export default function OrdersPage() {
  const router = useRouter();
  const [profile, setProfile] = useState(null);
  const [orders, setOrders] = useState([]);
  const [totalCount, setTotalCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [searchTerm, setSearchTerm] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [sortBy, setSortBy] = useState("newest");
  const [currentPage, setCurrentPage] = useState(1);
  const [selectedOrder, setSelectedOrder] = useState(null);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const pageSize = 15;

  // 1. Load profile and check role
  useEffect(() => {
    const loadProfile = async () => {
      const res = await getCurrentProfile();
      if (!res.success || !res.data) {
        router.push("/login?redirect=/dashboard/orders");
        return;
      }
      const role = res.data.role;
      if (role !== "manager" && role !== "admin") {
        router.push("/");
        return;
      }
      setProfile(res.data);
    };
    loadProfile();
  }, [router]);

  // 2. Fetch orders with filters, search, sorting, pagination, date range
  const fetchOrders = useCallback(async () => {
    if (!profile) return;
    setLoading(true);
    setError(null);
    try {
      let query = supabase
        .from("orders")
        .select(
          `
          id,
          order_number,
          customer_name,
          customer_phone,
          status,
          total,
          created_at,
          branches (id, name)
        `,
          { count: "exact" }
        );

      // Role‑based branch filter
      if (profile.role === "manager" && profile.branch_id) {
        query = query.eq("branch_id", profile.branch_id);
      }

      // Search by order number, customer name, or phone
      if (searchTerm) {
        query = query.or(
          `order_number.ilike.%${searchTerm}%,customer_name.ilike.%${searchTerm}%,customer_phone.ilike.%${searchTerm}%`
        );
      }

      // Status filter
      if (statusFilter !== "all") {
        query = query.eq("status", statusFilter);
      }

      // Date range filter
      if (startDate && endDate) {
        // endDate should be inclusive, so add one day
        const end = new Date(endDate);
        end.setDate(end.getDate() + 1);
        query = query.gte("created_at", startDate).lt("created_at", end.toISOString());
      } else if (startDate) {
        query = query.gte("created_at", startDate);
      } else if (endDate) {
        const end = new Date(endDate);
        end.setDate(end.getDate() + 1);
        query = query.lt("created_at", end.toISOString());
      }

      // Sorting
      switch (sortBy) {
        case "oldest":
          query = query.order("created_at", { ascending: true });
          break;
        case "total_high":
          query = query.order("total", { ascending: false });
          break;
        case "total_low":
          query = query.order("total", { ascending: true });
          break;
        default: // newest
          query = query.order("created_at", { ascending: false });
      }

      // Pagination
      const from = (currentPage - 1) * pageSize;
      const to = from + pageSize - 1;
      const { data, error, count } = await query.range(from, to);
      if (error) throw error;
      setOrders(data || []);
      setTotalCount(count || 0);
    } catch (err) {
      console.error("Orders fetch error:", err);
      setError(err.message || "Failed to load orders.");
    } finally {
      setLoading(false);
    }
  }, [profile, searchTerm, statusFilter, sortBy, currentPage, pageSize, startDate, endDate]);

  useEffect(() => {
    if (profile) fetchOrders();
  }, [fetchOrders, profile]);

  // Reset page when filters change
  useEffect(() => {
    setCurrentPage(1);
  }, [searchTerm, statusFilter, sortBy, startDate, endDate]);

  // 3. Realtime subscription with sound on new orders
  useEffect(() => {
    if (!profile) return;
    let channel;
    const setupRealtime = async () => {
      const filter = profile.role === "manager" && profile.branch_id
        ? `branch_id=eq.${profile.branch_id}`
        : undefined;
      channel = supabase
        .channel("orders-realtime")
        .on(
          "postgres_changes",
          {
            event: "INSERT",
            schema: "public",
            table: "orders",
            filter,
          },
          (payload) => {
            // Play sound for new order
            const audio = new Audio("/sounds/new-order.mp3");
            audio.play().catch(e => console.warn("Audio play failed:", e));
            // Refresh orders list
            fetchOrders();
          }
        )
        .on(
          "postgres_changes",
          {
            event: "UPDATE",
            schema: "public",
            table: "orders",
            filter,
          },
          () => {
            fetchOrders();
          }
        )
        .subscribe();
    };
    setupRealtime();
    return () => {
      if (channel) supabase.removeChannel(channel);
    };
  }, [profile, fetchOrders]);

  const handleStatusChange = async (orderId, newStatus) => {
    try {
      const { error } = await supabase
        .from("orders")
        .update({ status: newStatus, updated_at: new Date().toISOString() })
        .eq("id", orderId);
      if (error) throw error;
      // Add timeline entry
      await supabase.from("order_timeline").insert({
        order_id: orderId,
        status: newStatus,
        note: `Status changed to ${newStatus}`,
      });
    } catch (err) {
      console.error(err);
      alert("Failed to update order status");
    }
  };

  const handleCancel = async (orderId) => {
    if (!confirm("Cancel this order?")) return;
    await handleStatusChange(orderId, "cancelled");
  };

  const openDetails = (order) => {
    setSelectedOrder(order);
    setDrawerOpen(true);
  };

  const closeDrawer = () => {
    setDrawerOpen(false);
    setSelectedOrder(null);
  };

  const formatDate = (date) => new Date(date).toLocaleString();
  const formatCurrency = (amount) => `PKR ${amount?.toLocaleString() || 0}`;

  // Quick date presets
  const setDatePreset = (preset) => {
    const range = getDateRange(preset);
    if (range.startDate && range.endDate) {
      setStartDate(formatDateForInput(range.startDate));
      setEndDate(formatDateForInput(range.endDate));
    }
  };

  const clearDateFilter = () => {
    setStartDate("");
    setEndDate("");
  };

  if (!profile) return null;

  return (
    <div className={styles.container}>
      <div className={styles.header}>
        <h1 className={styles.title}>Orders Management</h1>
      </div>

      <div className={styles.filtersBar}>
        <div className={styles.searchWrapper}>
          <input
            type="text"
            placeholder="Search by order #, customer or phone..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className={styles.searchInput}
            aria-label="Search orders"
          />
        </div>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className={styles.filterSelect}
        >
          <option value="all">All Status</option>
          {statusOptions.map((s) => (
            <option key={s} value={s}>
              {s.replace(/_/g, " ")}
            </option>
          ))}
        </select>
        <select
          value={sortBy}
          onChange={(e) => setSortBy(e.target.value)}
          className={styles.filterSelect}
        >
          <option value="newest">Newest First</option>
          <option value="oldest">Oldest First</option>
          <option value="total_high">Highest Total</option>
          <option value="total_low">Lowest Total</option>
        </select>
        <div className={styles.dateRange}>
          <input
            type="date"
            value={startDate}
            onChange={(e) => setStartDate(e.target.value)}
            className={styles.dateInput}
            placeholder="Start Date"
          />
          <span> – </span>
          <input
            type="date"
            value={endDate}
            onChange={(e) => setEndDate(e.target.value)}
            className={styles.dateInput}
            placeholder="End Date"
          />
          <div className={styles.datePresets}>
            <button onClick={() => setDatePreset("today")} className={styles.presetBtn}>Today</button>
            <button onClick={() => setDatePreset("yesterday")} className={styles.presetBtn}>Yesterday</button>
            <button onClick={() => setDatePreset("thisWeek")} className={styles.presetBtn}>This Week</button>
            <button onClick={() => setDatePreset("thisMonth")} className={styles.presetBtn}>This Month</button>
            <button onClick={() => setDatePreset("last7days")} className={styles.presetBtn}>Last 7 Days</button>
            <button onClick={() => setDatePreset("last30days")} className={styles.presetBtn}>Last 30 Days</button>
            <button onClick={clearDateFilter} className={styles.presetBtn}>Clear</button>
          </div>
        </div>
        <button onClick={() => fetchOrders()} className={styles.refreshBtn}>
          Refresh
        </button>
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
          <button onClick={fetchOrders} className={styles.retryBtn}>
            Retry
          </button>
        </div>
      ) : orders.length === 0 ? (
        <div className={styles.emptyState}>No orders found.</div>
      ) : (
        <>
          <div className={styles.tableWrapper}>
            <table className={styles.table}>
              <thead>
                <tr>
                  <th>Order #</th>
                  <th>Customer</th>
                  <th>Branch</th>
                  <th>Status</th>
                  <th>Total</th>
                  <th>Created</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {orders.map((order) => (
                  <tr key={order.id} className={styles.row}>
                    <td>{order.order_number}</td>
                    <td>
                      {order.customer_name}
                      <br />
                      <span className={styles.phone}>{order.customer_phone}</span>
                    </td>
                    <td>{order.branches?.name || "—"}</td>
                    <td>
                      <select
                        value={order.status}
                        onChange={(e) => handleStatusChange(order.id, e.target.value)}
                        className={`${styles.statusSelect} ${styles[order.status]}`}
                      >
                        {statusOptions.map((s) => (
                          <option key={s} value={s}>
                            {s.replace(/_/g, " ")}
                          </option>
                        ))}
                      </select>
                    </td>
                    <td>{formatCurrency(order.total)}</td>
                    <td>{formatDate(order.created_at)}</td>
                    <td className={styles.actionsCell}>
                      <button
                        onClick={() => openDetails(order)}
                        className={styles.actionBtn}
                        title="View Details"
                      >
                        👁️
                      </button>
                      {order.status !== "cancelled" && order.status !== "delivered" && (
                        <button
                          onClick={() => handleCancel(order.id)}
                          className={styles.cancelBtn}
                          title="Cancel Order"
                        >
                          ❌
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {Math.ceil(totalCount / pageSize) > 1 && (
            <div className={styles.pagination}>
              <button
                onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                disabled={currentPage === 1}
                className={styles.pageBtn}
              >
                Previous
              </button>
              <span className={styles.pageInfo}>
                Page {currentPage} of {Math.ceil(totalCount / pageSize)}
              </span>
              <button
                onClick={() =>
                  setCurrentPage((p) =>
                    Math.min(Math.ceil(totalCount / pageSize), p + 1)
                  )
                }
                disabled={currentPage === Math.ceil(totalCount / pageSize)}
                className={styles.pageBtn}
              >
                Next
              </button>
            </div>
          )}
        </>
      )}

      <OrderDetailsDrawer
        order={selectedOrder}
        isOpen={drawerOpen}
        onClose={closeDrawer}
        onStatusChange={handleStatusChange}
      />
    </div>
  );
}