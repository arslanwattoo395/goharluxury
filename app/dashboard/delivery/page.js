"use client";

import { useState, useEffect, useCallback } from "react";
import { useRouter } from "next/navigation";
import { supabase } from "@/lib/supabase/client";
import { getCurrentProfile } from "@/lib/auth/auth-service";
import { useToast } from "@/components/ui/ToastProvider";
import styles from "./DeliveryPage.module.css";

const statusOrder = ["pending", "confirmed", "preparing", "out_for_delivery", "delivered", "cancelled"];
const statusLabels = {
  pending: "Pending",
  confirmed: "Confirmed",
  preparing: "Preparing",
  out_for_delivery: "Out for Delivery",
  delivered: "Delivered",
  cancelled: "Cancelled",
};

export default function DeliveryPage() {
  const router = useRouter();
  const toast = useToast();
  const [profile, setProfile] = useState(null);
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [filter, setFilter] = useState("active"); // active, preparing, out_for_delivery, delivered_today, cancelled
  const [searchTerm, setSearchTerm] = useState("");
  const [actionLoading, setActionLoading] = useState({});

  useEffect(() => {
    const loadProfile = async () => {
      const res = await getCurrentProfile();
      if (!res.success || !res.data) {
        router.push("/login?redirect=/dashboard/delivery");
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

  const fetchOrders = useCallback(async () => {
    if (!profile) return;
    setLoading(true);
    setError(null);
    try {
      let query = supabase
        .from("orders")
        .select(`
          id,
          order_number,
          customer_name,
          customer_phone,
          address,
          city,
          status,
          created_at,
          branch_id,
          branches (name)
        `)
        .order("created_at", { ascending: false });

      if (profile.role === "manager" && profile.branch_id) {
        query = query.eq("branch_id", profile.branch_id);
      }

      // Apply filters
      if (filter === "active") {
        query = query.in("status", ["pending", "confirmed", "preparing", "out_for_delivery"]);
      } else if (filter === "preparing") {
        query = query.eq("status", "preparing");
      } else if (filter === "out_for_delivery") {
        query = query.eq("status", "out_for_delivery");
      } else if (filter === "delivered_today") {
        const today = new Date().toISOString().split("T")[0];
        query = query.eq("status", "delivered").gte("created_at", today);
      } else if (filter === "cancelled") {
        query = query.eq("status", "cancelled");
      }

      // Search
      if (searchTerm) {
        query = query.or(
          `order_number.ilike.%${searchTerm}%,customer_name.ilike.%${searchTerm}%,customer_phone.ilike.%${searchTerm}%`
        );
      }

      const { data, error } = await query;
      if (error) throw error;
      setOrders(data || []);
    } catch (err) {
      console.error(err);
      setError(err.message || "Failed to load orders.");
    } finally {
      setLoading(false);
    }
  }, [profile, filter, searchTerm]);

  useEffect(() => {
    if (profile) fetchOrders();
  }, [fetchOrders, profile]);

  // Realtime subscription
  useEffect(() => {
    if (!profile) return;
    let filterCondition = "";
    if (profile.role === "manager" && profile.branch_id) {
      filterCondition = `branch_id=eq.${profile.branch_id}`;
    }
    const channel = supabase
      .channel("delivery-ops")
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "orders", filter: filterCondition },
        () => fetchOrders()
      )
      .subscribe();
    return () => supabase.removeChannel(channel);
  }, [profile, fetchOrders]);

  const updateStatus = async (orderId, newStatus) => {
    setActionLoading(prev => ({ ...prev, [orderId]: true }));
    try {
      // Update order status
      const { error: updateError } = await supabase
        .from("orders")
        .update({ status: newStatus, updated_at: new Date().toISOString() })
        .eq("id", orderId);
      if (updateError) throw updateError;

      // Insert timeline entry
      const { error: timelineError } = await supabase
        .from("order_timeline")
        .insert({
          order_id: orderId,
          status: newStatus,
          note: `Status changed to ${statusLabels[newStatus]}`,
        });
      if (timelineError) throw timelineError;

      toast.success(`Order status updated to ${statusLabels[newStatus]}`);
    } catch (err) {
      console.error(err);
      toast.error("Failed to update status");
    } finally {
      setActionLoading(prev => ({ ...prev, [orderId]: false }));
    }
  };

  const getNextActions = (currentStatus) => {
    const idx = statusOrder.indexOf(currentStatus);
    if (idx === -1 || idx >= statusOrder.length - 2) return [];
    const next = statusOrder[idx + 1];
    if (next === "delivered" || next === "cancelled") return [next];
    return [next];
  };

  const formatElapsedTime = (createdAt) => {
    const diff = Date.now() - new Date(createdAt).getTime();
    const minutes = Math.floor(diff / 60000);
    if (minutes < 60) return `${minutes} min ago`;
    const hours = Math.floor(minutes / 60);
    if (hours < 24) return `${hours} hr ago`;
    const days = Math.floor(hours / 24);
    return `${days} day ago`;
  };

  if (!profile) return null;

  return (
    <div className={styles.container}>
      <div className={styles.header}>
        <h1 className={styles.title}>Delivery Operations</h1>
        <div className={styles.filters}>
          <button
            className={`${styles.filterBtn} ${filter === "active" ? styles.active : ""}`}
            onClick={() => setFilter("active")}
          >
            Active Orders
          </button>
          <button
            className={`${styles.filterBtn} ${filter === "preparing" ? styles.active : ""}`}
            onClick={() => setFilter("preparing")}
          >
            Preparing
          </button>
          <button
            className={`${styles.filterBtn} ${filter === "out_for_delivery" ? styles.active : ""}`}
            onClick={() => setFilter("out_for_delivery")}
          >
            Out for Delivery
          </button>
          <button
            className={`${styles.filterBtn} ${filter === "delivered_today" ? styles.active : ""}`}
            onClick={() => setFilter("delivered_today")}
          >
            Delivered Today
          </button>
          <button
            className={`${styles.filterBtn} ${filter === "cancelled" ? styles.active : ""}`}
            onClick={() => setFilter("cancelled")}
          >
            Cancelled
          </button>
        </div>
        <div className={styles.searchWrapper}>
          <input
            type="text"
            placeholder="Search by order #, customer or phone..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className={styles.searchInput}
          />
        </div>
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
          <button onClick={fetchOrders} className={styles.retryBtn}>Retry</button>
        </div>
      ) : orders.length === 0 ? (
        <div className={styles.emptyState}>No orders found.</div>
      ) : (
        <div className={styles.ordersGrid}>
          {orders.map((order) => (
            <div key={order.id} className={styles.orderCard} data-status={order.status}>
              <div className={styles.cardHeader}>
                <div>
                  <span className={styles.orderNumber}>#{order.order_number}</span>
                  <span className={styles.branch}>{order.branches?.name || "Branch"}</span>
                </div>
                <span className={`${styles.statusBadge} ${styles[order.status]}`}>
                  {statusLabels[order.status]}
                </span>
              </div>
              <div className={styles.cardBody}>
                <p><strong>{order.customer_name}</strong> | {order.customer_phone}</p>
                <p className={styles.address}>{order.address}, {order.city}</p>
                <div className={styles.timeInfo}>
                  <span>Ordered: {new Date(order.created_at).toLocaleTimeString()}</span>
                  <span>Elapsed: {formatElapsedTime(order.created_at)}</span>
                </div>
              </div>
              <div className={styles.cardActions}>
                {getNextActions(order.status).map(action => (
                  <button
                    key={action}
                    onClick={() => updateStatus(order.id, action)}
                    disabled={actionLoading[order.id]}
                    className={`${styles.actionBtn} ${styles[action]}`}
                  >
                    {actionLoading[order.id] ? "..." : `Mark ${statusLabels[action]}`}
                  </button>
                ))}
                {order.status !== "cancelled" && order.status !== "delivered" && (
                  <button
                    onClick={() => updateStatus(order.id, "cancelled")}
                    disabled={actionLoading[order.id]}
                    className={`${styles.actionBtn} ${styles.cancelBtn}`}
                  >
                    Cancel Order
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}