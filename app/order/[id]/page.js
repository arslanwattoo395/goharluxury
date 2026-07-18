"use client";

import { useState, useEffect } from "react";
import { useParams } from "next/navigation";
import { supabase } from "@/lib/supabase/client";
import { useOrderRealtime } from "@/hooks/useOrderRealtime";
import styles from "./OrderTracking.module.css";


// Helper function to format dates
const formatDate = (date) => new Date(date).toLocaleString();

// Status steps for visual timeline
const statusSteps = [
  { key: "pending", label: "Order Placed", icon: "📦" },
  { key: "confirmed", label: "Confirmed", icon: "✅" },
  { key: "preparing", label: "Preparing", icon: "🍕" },
  { key: "out_for_delivery", label: "Out for Delivery", icon: "🚚" },
  { key: "delivered", label: "Delivered", icon: "🏠" },
];

export default function OrderTrackingPage() {
  const { id } = useParams();
  const [order, setOrder] = useState(null);
  const [items, setItems] = useState([]);
  const [timeline, setTimeline] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  // Current step index for the visual timeline
  const currentStepIndex = order ? statusSteps.findIndex(s => s.key === order.status) : -1;

  // Fetch order data
  useEffect(() => {
    if (!id) {
      setError("No order ID provided");
      setLoading(false);
      return;
    }

    const fetchData = async () => {
      try {
        // Fetch order with branch details
        const { data: orderData, error: orderError } = await supabase
          .from("orders")
          .select(`*, branches (name, city, address, phone)`)
          .eq("id", id)
          .single();
        if (orderError) throw orderError;
        setOrder(orderData);

        // Fetch order items with product and deal info
        const { data: itemsData, error: itemsError } = await supabase
          .from("order_items")
          .select(`
            id,
            quantity,
            unit_price,
            total_price,
            products (name),
            deals (title, description)
          `)
          .eq("order_id", id);
        if (itemsError) throw itemsError;
        setItems(itemsData || []);

        // Fetch timeline
        const { data: timelineData, error: timelineError } = await supabase
          .from("order_timeline")
          .select("*")
          .eq("order_id", id)
          .order("created_at", { ascending: true });
        if (timelineError) throw timelineError;
        setTimeline(timelineData || []);
      } catch (err) {
        console.error("Tracking page error:", err);
        setError(err.message || "Failed to load order details.");
      } finally {
        setLoading(false);
      }
    };
    fetchData();
  }, [id]);

  // Real‑time updates for order status
  useOrderRealtime(id, (updatedOrder) => {
    setOrder((prev) => ({ ...prev, ...updatedOrder }));
  });

  // Optional: listen to new timeline entries
  useEffect(() => {
    if (!id) return;
    const channel = supabase
      .channel(`timeline-${id}`)
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "order_timeline",
          filter: `order_id=eq.${id}`,
        },
        (payload) => {
          setTimeline((prev) => [...prev, payload.new]);
        }
      )
      .subscribe();
    return () => supabase.removeChannel(channel);
  }, [id]);

  if (loading) return <div className={styles.container}>Loading order...</div>;
  if (error) return <div className={styles.container}>Error: {error}</div>;
  if (!order) return <div className={styles.container}>Order not found.</div>;

  return (
    <div className={styles.container}>
      <div className={styles.header}>
        <h1 className={styles.title}>Track Your Order</h1>
        <p className={styles.orderId}>Order #{order.order_number}</p>
      </div>

      {/* Visual timeline progress */}
      <div className={styles.timelineWrapper}>
        <div className={styles.timeline}>
          {statusSteps.map((step, idx) => (
            <div
              key={step.key}
              className={`${styles.timelineStep} ${
                idx <= currentStepIndex ? styles.completed : ""
              } ${idx === currentStepIndex ? styles.active : ""}`}
            >
              <div className={styles.stepIcon}>{step.icon}</div>
              <div className={styles.stepLabel}>{step.label}</div>
              {idx < statusSteps.length - 1 && <div className={styles.stepLine} />}
            </div>
          ))}
        </div>
      </div>

      {/* Order summary card */}
      <div className={styles.summaryCard}>
        <h2>Order Summary</h2>
        <div className={styles.summaryGrid}>
          <div className={styles.summaryItem}>
            <span>Status</span>
            <strong className={styles.statusBadge}>{order.status?.replace(/_/g, " ")}</strong>
          </div>
          <div className={styles.summaryItem}>
            <span>Total Amount</span>
            <strong>PKR {order.total}</strong>
          </div>
          <div className={styles.summaryItem}>
            <span>Payment Method</span>
            <strong>Cash on Delivery</strong>
          </div>
          <div className={styles.summaryItem}>
            <span>Order Date</span>
            <strong>{formatDate(order.created_at)}</strong>
          </div>
        </div>
      </div>

      {/* Items list */}
      <div className={styles.itemsCard}>
        <h2>Items Ordered</h2>
        <div className={styles.itemsList}>
          {items.map((item) => (
            <div key={item.id} className={styles.itemRow}>
              <div className={styles.itemInfo}>
                <span className={styles.itemName}>
                  {item.products?.name || item.deals?.title || "Item"}
                </span>
                {item.deals?.description && (
                  <span className={styles.itemDesc}> - {item.deals.description}</span>
                )}
                <span className={styles.itemQty}>x{item.quantity}</span>
              </div>
              <div className={styles.itemPrice}>PKR {item.total_price}</div>
            </div>
          ))}
        </div>
        <div className={styles.totalRow}>
          <span>Subtotal</span>
          <span>PKR {order.subtotal}</span>
        </div>
        <div className={styles.totalRow}>
          <span>Delivery Fee</span>
          <span>PKR {order.delivery_fee}</span>
        </div>
        <div className={`${styles.totalRow} ${styles.grandTotal}`}>
          <span>Grand Total</span>
          <span>PKR {order.total}</span>
        </div>
      </div>

      {/* Customer & Branch info */}
      <div className={styles.infoGrid}>
        <div className={styles.infoCard}>
          <h3>Customer Details</h3>
          <p><strong>Name:</strong> {order.customer_name}</p>
          <p><strong>Phone:</strong> {order.customer_phone}</p>
          <p><strong>Address:</strong> {order.address}, {order.city}</p>
        </div>
        <div className={styles.infoCard}>
          <h3>Branch Details</h3>
          <p><strong>Name:</strong> {order.branches?.name}</p>
          <p><strong>City:</strong> {order.branches?.city}</p>
          <p><strong>Address:</strong> {order.branches?.address}</p>
          <p><strong>Phone:</strong> {order.branches?.phone}</p>
        </div>
      </div>

      {/* Timeline entries */}
      <div className={styles.timelineEntries}>
        <h3>Activity Timeline</h3>
        <div className={styles.entries}>
          {timeline.length === 0 ? (
            <p>No timeline events yet.</p>
          ) : (
            timeline.map((entry) => (
              <div key={entry.id} className={styles.entry}>
                <div className={styles.entryIcon}>📌</div>
                <div className={styles.entryContent}>
                  <p className={styles.entryStatus}>{entry.status?.replace(/_/g, " ")}</p>
                  <p className={styles.entryNote}>{entry.note}</p>
                  <p className={styles.entryDate}>{formatDate(entry.created_at)}</p>
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}