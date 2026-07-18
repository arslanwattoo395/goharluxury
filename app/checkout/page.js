"use client";

import { useState, useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import { useCartStore } from "@/store/cart-store";
import { useBranchStore } from "@/store/branch-store";
import { createOrder } from "@/lib/orders/create-order";
import { useToast } from "@/components/ui/ToastProvider";
import { getCurrentUser } from "@/lib/auth/auth-service";
import { supabase } from "@/lib/supabase/client";
import styles from "./CheckoutPage.module.css";
import PageLoader from "@/components/ui/PageLoader";

export default function CheckoutPage() {
  const router = useRouter();
  const toast = useToast();
  const { items, getTotal, clearCart } = useCartStore();
  const selectedBranch = useBranchStore((state) => state.selectedBranch);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [user, setUser] = useState(null);
  const [authResolved, setAuthResolved] = useState(false);
  const redirectingRef = useRef(false);
  const isPlacingOrderRef = useRef(false);   // 👈 prevents empty‑cart redirect during checkout

  const [formData, setFormData] = useState({
    name: "",
    phone: "",
    address: "",
    city: "",
    notes: "",
  });
  const [formErrors, setFormErrors] = useState({});

  // Auth check
  useEffect(() => {
    let isMounted = true;

    const checkAuth = async () => {
      const userResult = await getCurrentUser();
      if (isMounted) {
        setUser(userResult.success ? userResult.data : null);
        setAuthResolved(true);
      }
    };
    checkAuth();

    const { data: listener } = supabase.auth.onAuthStateChange((_event, session) => {
      if (isMounted) setUser(session?.user || null);
    });

    return () => {
      isMounted = false;
      listener?.subscription.unsubscribe();
    };
  }, []);

  // Redirect to login if not authenticated
  useEffect(() => {
    if (authResolved && !user && !redirectingRef.current) {
      redirectingRef.current = true;
      toast.error("Please login to place an order");
      router.push("/login?redirect=/checkout");
    }
  }, [authResolved, user, router, toast]);

  // Redirect to cart if empty – but only if we are NOT placing an order
  useEffect(() => {
    if (authResolved && items.length === 0 && !isPlacingOrderRef.current) {
      router.push("/cart");
    }
  }, [items, authResolved, router]);

  const subtotal = getTotal ? getTotal() : items.reduce((sum, i) => sum + (i.size?.price || 0) * i.quantity, 0);
  const deliveryFee = subtotal > 0 ? 100 : 0;
  const grandTotal = subtotal + deliveryFee;

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
    if (formErrors[name]) setFormErrors((prev) => ({ ...prev, [name]: "" }));
  };

  const validateForm = () => {
    const errors = {};
    if (!formData.name.trim()) errors.name = "Name is required";
    if (!formData.phone.trim()) errors.phone = "Phone number is required";
    if (!formData.address.trim()) errors.address = "Delivery address is required";
    if (!formData.city.trim()) errors.city = "City is required";
    setFormErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!user) {
      toast.error("You must be logged in to place an order");
      router.push("/login?redirect=/checkout");
      return;
    }
    if (!validateForm()) return;
    if (!selectedBranch) {
      toast.error("Please select a branch before checkout");
      router.push("/");
      return;
    }
    if (items.length === 0) {
      toast.error("Your cart is empty");
      router.push("/cart");
      return;
    }

    setLoading(true);
    setError(null);
    isPlacingOrderRef.current = true;   // 🔒 prevent empty‑cart redirect

    try {
      const order = await createOrder({
        branch: selectedBranch,
        user: user,
        items,
        subtotal,
        deliveryFee,
        total: grandTotal,
        address: formData.address,
        phone: formData.phone,
        name: formData.name,
        city: formData.city,
        notes: formData.notes,
      });

      if (order && order.id) {
        clearCart();                     // now cart becomes empty, but flag prevents redirect
        toast.success("Order placed successfully!");
        await router.push(`/order/${order.id}`);
      } else {
        throw new Error("Order creation failed");
      }
    } catch (err) {
      console.error("Checkout error:", err);
      setError(err.message || "Failed to place order. Please try again.");
      toast.error("Order failed. Please try again.");
      isPlacingOrderRef.current = false; // allow redirect on failure
    } finally {
      setLoading(false);
      isPlacingOrderRef.current = false; // reset after success/failure
    }
  };

  // Wait for auth to resolve
  if (!authResolved) return <PageLoader mode="checkout" fullscreen />;
  if (!user) return null;
  if (items.length === 0) return <div className={styles.container}>Your cart is empty. Redirecting...</div>;

  return (
    <div className={styles.container}>
      <div className={styles.checkoutLayout}>
        <div className={styles.formSection}>
          <h1 className={styles.title}>Checkout</h1>
          <form onSubmit={handleSubmit} className={styles.form}>
            <div className={styles.formGroup}>
              <label htmlFor="name">Full Name *</label>
              <input
                type="text"
                id="name"
                name="name"
                value={formData.name}
                onChange={handleChange}
                className={formErrors.name ? styles.inputError : ""}
                placeholder="John Doe"
                disabled={loading}
              />
              {formErrors.name && <span className={styles.errorMsg}>{formErrors.name}</span>}
            </div>

            <div className={styles.formGroup}>
              <label htmlFor="phone">Phone Number *</label>
              <input
                type="tel"
                id="phone"
                name="phone"
                value={formData.phone}
                onChange={handleChange}
                className={formErrors.phone ? styles.inputError : ""}
                placeholder="03XX 1234567"
                disabled={loading}
              />
              {formErrors.phone && <span className={styles.errorMsg}>{formErrors.phone}</span>}
            </div>

            <div className={styles.formGroup}>
              <label htmlFor="city">City *</label>
              <input
                type="text"
                id="city"
                name="city"
                value={formData.city}
                onChange={handleChange}
                className={formErrors.city ? styles.inputError : ""}
                placeholder="Karachi, Lahore..."
                disabled={loading}
              />
              {formErrors.city && <span className={styles.errorMsg}>{formErrors.city}</span>}
            </div>

            <div className={styles.formGroup}>
              <label htmlFor="address">Delivery Address *</label>
              <textarea
                id="address"
                name="address"
                rows={3}
                value={formData.address}
                onChange={handleChange}
                className={formErrors.address ? styles.inputError : ""}
                placeholder="House #, Street, Area"
                disabled={loading}
              />
              {formErrors.address && <span className={styles.errorMsg}>{formErrors.address}</span>}
            </div>

            <div className={styles.formGroup}>
              <label htmlFor="notes">Special Instructions (optional)</label>
              <textarea
                id="notes"
                name="notes"
                rows={2}
                value={formData.notes}
                onChange={handleChange}
                placeholder="Any special requests?"
                disabled={loading}
              />
            </div>

            <div className={styles.paymentMethod}>
              <h3>Payment Method</h3>
              <label className={styles.radioLabel}>
                <input type="radio" name="payment" value="cod" defaultChecked disabled={loading} />
                Cash on Delivery
              </label>
            </div>

            {error && <div className={styles.apiError}>{error}</div>}

            <button type="submit" className={styles.submitBtn} disabled={loading}>
              {loading ? "Placing Order..." : "Place Order"}
            </button>
          </form>
        </div>

        <div className={styles.summarySection}>
          <div className={styles.summaryCard}>
            <h2 className={styles.summaryTitle}>Order Summary</h2>
            <div className={styles.itemsPreview}>
              {items.map((item) => (
                <div key={item.key} className={styles.summaryItem}>
                  <div>
                    <span className={styles.summaryItemName}>{item.name}</span>
                    {item.size && <span className={styles.summaryItemSize}> ({item.size.name})</span>}
                    {item.addons && item.addons.length > 0 && (
                      <span className={styles.summaryItemAddons}> + {item.addons.map(a => a.name).join(", ")}</span>
                    )}
                  </div>
                  <div className={styles.summaryItemQty}>x{item.quantity}</div>
                  <div className={styles.summaryItemPrice}>PKR {((item.size?.price || 0) * item.quantity).toFixed(0)}</div>
                </div>
              ))}
            </div>
            <div className={styles.summaryRow}>
              <span>Subtotal</span>
              <span>PKR {subtotal.toFixed(0)}</span>
            </div>
            <div className={styles.summaryRow}>
              <span>Delivery Fee</span>
              <span>PKR {deliveryFee.toFixed(0)}</span>
            </div>
            <div className={`${styles.summaryRow} ${styles.grandTotal}`}>
              <span>Grand Total</span>
              <span>PKR {grandTotal.toFixed(0)}</span>
            </div>
            <div className={styles.branchInfo}>
              <p>Branch: <strong>{selectedBranch?.name || "Not selected"}</strong></p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}