"use client";

import { useState, useEffect, useRef } from "react";
import { supabase } from "@/lib/supabase/client";
import { useToast } from "@/components/ui/ToastProvider";
import styles from "./OrderDetailsDrawer.module.css";

const statusOptions = [
  "pending",
  "confirmed",
  "preparing",
  "out_for_delivery",
  "delivered",
  "cancelled",
];

const statusLabels = {
  pending: "Pending",
  confirmed: "Confirmed",
  preparing: "Preparing",
  out_for_delivery: "Out for Delivery",
  delivered: "Delivered",
  cancelled: "Cancelled",
};

export default function OrderDetailsDrawer({ order, isOpen, onClose, onStatusChange }) {
  const toast = useToast();
  const drawerRef = useRef(null);
  const [orderData, setOrderData] = useState(null);
  const [items, setItems] = useState([]);
  const [timeline, setTimeline] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [updating, setUpdating] = useState(false);
  const [newTimelineNote, setNewTimelineNote] = useState("");

  // Fetch order items and timeline when order changes
  useEffect(() => {
    if (!order || !isOpen) return;
    const fetchDetails = async () => {
      setLoading(true);
      setError(null);
      try {
        // Fetch order items – join products, product_sizes, and deals
        const { data: itemsData, error: itemsError } = await supabase
          .from("order_items")
          .select(`
            id,
            quantity,
            unit_price,
            total_price,
            special_instructions,
            product_id,
            deal_id,
            product_size_id,
            products (id, name, short_description),
            product_sizes (size_name),
            deals (id, title, description)
          `)
          .eq("order_id", order.id);
        if (itemsError) throw itemsError;
        setItems(itemsData || []);

        // Fetch timeline
        const { data: timelineData, error: timelineError } = await supabase
          .from("order_timeline")
          .select("*")
          .eq("order_id", order.id)
          .order("created_at", { ascending: true });
        if (timelineError) throw timelineError;
        setTimeline(timelineData || []);
        setOrderData(order);
      } catch (err) {
        console.error(err);
        setError(err.message || "Failed to load order details.");
      } finally {
        setLoading(false);
      }
    };
    fetchDetails();
  }, [order, isOpen]);

  // Realtime subscriptions (unchanged)
  useEffect(() => {
    if (!order || !isOpen) return;
    const channel = supabase
      .channel(`order-${order.id}`)
      .on(
        "postgres_changes",
        {
          event: "UPDATE",
          schema: "public",
          table: "orders",
          filter: `id=eq.${order.id}`,
        },
        (payload) => {
          setOrderData(payload.new);
          toast.info("Order status updated");
        }
      )
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "order_items",
          filter: `order_id=eq.${order.id}`,
        },
        () => {
          supabase
            .from("order_items")
            .select(`
              id,
              quantity,
              unit_price,
              total_price,
              special_instructions,
              product_id,
              deal_id,
              product_size_id,
              products (id, name, short_description),
              product_sizes (size_name),
              deals (id, title, description)
            `)
            .eq("order_id", order.id)
            .then(({ data }) => setItems(data || []));
        }
      )
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "order_timeline",
          filter: `order_id=eq.${order.id}`,
        },
        (payload) => {
          setTimeline(prev => [...prev, payload.new]);
          toast.info("New timeline entry");
        }
      )
      .subscribe();

    return () => supabase.removeChannel(channel);
  }, [order, isOpen, toast]);

  // Handle status change (unchanged)
  const handleStatusChange = async (newStatus) => {
    if (!orderData || newStatus === orderData.status) return;
    setUpdating(true);
    try {
      const { error } = await supabase
        .from("orders")
        .update({ status: newStatus, updated_at: new Date().toISOString() })
        .eq("id", orderData.id);
      if (error) throw error;
      await supabase.from("order_timeline").insert({
        order_id: orderData.id,
        status: newStatus,
        note: `Status changed to ${statusLabels[newStatus]}`,
      });
      toast.success(`Order status updated to ${statusLabels[newStatus]}`);
      if (onStatusChange) onStatusChange(orderData.id, newStatus);
    } catch (err) {
      console.error(err);
      toast.error("Failed to update status");
    } finally {
      setUpdating(false);
    }
  };

  // Add custom timeline note (unchanged)
  const handleAddTimelineNote = async () => {
    if (!newTimelineNote.trim()) return;
    setUpdating(true);
    try {
      const { error } = await supabase.from("order_timeline").insert({
        order_id: orderData.id,
        status: orderData.status,
        note: newTimelineNote.trim(),
      });
      if (error) throw error;
      setNewTimelineNote("");
      toast.success("Note added");
    } catch (err) {
      console.error(err);
      toast.error("Failed to add note");
    } finally {
      setUpdating(false);
    }
  };

  // Close on Escape key
  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === "Escape" && isOpen) onClose();
    };
    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [isOpen, onClose]);

  useEffect(() => {
    if (isOpen && drawerRef.current) drawerRef.current.focus();
  }, [isOpen]);

  if (!isOpen) return null;

  const formatDate = (date) => new Date(date).toLocaleString();
  const formatCurrency = (amount) => `PKR ${amount?.toLocaleString() || 0}`;

  // Calculate subtotal from items if database subtotal is zero or missing
  const computedSubtotal = items.reduce((sum, item) => sum + (item.total_price || 0), 0);
  const subtotal = (orderData?.subtotal && orderData.subtotal !== 0) ? orderData.subtotal : computedSubtotal;
  const deliveryFee = orderData?.delivery_fee || 100;
  const grandTotal = orderData?.total || (subtotal + deliveryFee);

  return (
    <div className={styles.overlay} onClick={onClose}>
      <div
        ref={drawerRef}
        className={styles.drawer}
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
        tabIndex={-1}
      >
        <div className={styles.header}>
          <h2 className={styles.title}>Order Details</h2>
          <button onClick={onClose} className={styles.closeBtn}>✕</button>
        </div>

        {loading ? (
          <div className={styles.loading}>Loading order details...</div>
        ) : error ? (
          <div className={styles.errorState}>
            <p>{error}</p>
            <button onClick={() => window.location.reload()} className={styles.retryBtn}>Retry</button>
          </div>
        ) : !orderData ? (
          <div className={styles.empty}>No order data</div>
        ) : (
          <div className={styles.content}>
            {/* Order Information (unchanged) */}
            <div className={styles.section}>
              <h3>Order Information</h3>
              <div className={styles.infoGrid}>
                <div className={styles.infoItem}>
                  <span className={styles.label}>Order Number</span>
                  <span>{orderData.order_number}</span>
                </div>
                <div className={styles.infoItem}>
                  <span className={styles.label}>Status</span>
                  <select
                    value={orderData.status}
                    onChange={(e) => handleStatusChange(e.target.value)}
                    disabled={updating}
                    className={`${styles.statusSelect} ${styles[orderData.status]}`}
                  >
                    {statusOptions.map(s => <option key={s} value={s}>{statusLabels[s]}</option>)}
                  </select>
                </div>
                <div className={styles.infoItem}>
                  <span className={styles.label}>Customer</span>
                  <span>{orderData.customer_name}</span>
                </div>
                <div className={styles.infoItem}>
                  <span className={styles.label}>Phone</span>
                  <span>{orderData.customer_phone}</span>
                </div>
                <div className={styles.infoItem}>
                  <span className={styles.label}>Address</span>
                  <span>{orderData.address}, {orderData.city}</span>
                </div>
                <div className={styles.infoItem}>
                  <span className={styles.label}>Branch</span>
                  <span>{orderData.branches?.name || orderData.branch_id}</span>
                </div>
                <div className={styles.infoItem}>
                  <span className={styles.label}>Payment Method</span>
                  <span>Cash on Delivery</span>
                </div>
                <div className={styles.infoItem}>
                  <span className={styles.label}>Order Notes</span>
                  <span>{orderData.notes || "—"}</span>
                </div>
              </div>
            </div>

            {/* Order Items (shows name + description) */}
            <div className={styles.section}>
              <h3>Order Items</h3>
              <div className={styles.itemsTable}>
                <div className={styles.itemsHeader}>
                  <span>Item</span>
                  <span>Details</span>
                  <span>Qty</span>
                  <span>Price</span>
                  <span>Total</span>
                </div>
                {items.map((item) => {
                  let name = "";
                  let description = "";
                  let size = "";
                  if (item.product_id && item.products) {
                    name = item.products.name;
                    description = item.products.short_description || "";
                    size = item.product_sizes?.size_name || "";
                  } else if (item.deal_id && item.deals) {
                    name = item.deals.title;
                    description = item.deals.description || "";
                  } else {
                    name = "Unknown item";
                  }
                  return (
                    <div key={item.id} className={styles.itemRow}>
                      <div className={styles.itemInfo}>
                        <strong>{name}</strong>
                        {description && <p className={styles.itemDesc}>{description}</p>}
                        {size && <span className={styles.itemSize}>Size: {size}</span>}
                      </div>
                      <span>{item.quantity}</span>
                      <span>{formatCurrency(item.unit_price)}</span>
                      <span>{formatCurrency(item.total_price)}</span>
                    </div>
                  );
                })}
              </div>
              <div className={styles.totals}>
                <div className={styles.totalRow}>
                  <span>Subtotal</span>
                  <span>{formatCurrency(subtotal)}</span>
                </div>
                <div className={styles.totalRow}>
                  <span>Delivery Fee</span>
                  <span>{formatCurrency(deliveryFee)}</span>
                </div>
                <div className={`${styles.totalRow} ${styles.grandTotal}`}>
                  <span>Grand Total</span>
                  <span>{formatCurrency(grandTotal)}</span>
                </div>
              </div>
            </div>

            {/* Timeline (unchanged) */}
            <div className={styles.section}>
              <h3>Timeline</h3>
              <div className={styles.timeline}>
                {timeline.map((entry) => (
                  <div key={entry.id} className={styles.timelineEntry}>
                    <div className={styles.timelineDot} />
                    <div className={styles.timelineContent}>
                      <div className={styles.timelineHeader}>
                        <span className={styles.timelineStatus}>
                          {statusLabels[entry.status] || entry.status}
                        </span>
                        <span className={styles.timelineDate}>{formatDate(entry.created_at)}</span>
                      </div>
                      <p className={styles.timelineNote}>{entry.note || "—"}</p>
                    </div>
                  </div>
                ))}
              </div>
              <div className={styles.addNote}>
                <textarea
                  placeholder="Add a note (e.g., customer called, delay reason)..."
                  value={newTimelineNote}
                  onChange={(e) => setNewTimelineNote(e.target.value)}
                  rows={2}
                  className={styles.noteInput}
                />
                <button
                  onClick={handleAddTimelineNote}
                  disabled={updating || !newTimelineNote.trim()}
                  className={styles.addNoteBtn}
                >
                  Add Note
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}