"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCartStore } from "@/store/cart-store";
import { Trash2, Plus, Minus, ShoppingBag } from "lucide-react";
import styles from "./CartPage.module.css";

export default function CartPage() {
  const router = useRouter();
  const { items, updateQty, removeItem, clearCart, getTotal } = useCartStore();
  const [isClient, setIsClient] = useState(false);

  useEffect(() => {
    setIsClient(true);
  }, []);

  // Calculate subtotal – handles both product (size.price) and deal (price)
  const subtotal = getTotal ? getTotal() : items.reduce((sum, item) => sum + ((item.size?.price ?? item.price ?? 0) * item.quantity), 0);
  
  const deliveryFee = subtotal > 0 ? 100 : 0;
  const grandTotal = subtotal + deliveryFee;

  const handleQuantityChange = (key, newQty) => {
    if (newQty < 1) {
      removeItem(key);
    } else if (updateQty) {
      updateQty(key, newQty);
    } else {
      console.warn("updateQty not implemented in store");
    }
  };

  const handleClearCart = () => {
    if (confirm("Are you sure you want to clear your cart?")) {
      clearCart();
    }
  };

  const handleCheckout = () => {
    if (items.length === 0) {
      alert("Your cart is empty. Add some items first.");
      return;
    }
    router.push("/checkout");
  };

  if (!isClient) {
    return (
      <div className={styles.container}>
        <div className={styles.loading}>Loading cart...</div>
      </div>
    );
  }

  if (items.length === 0) {
    return (
      <div className={styles.container}>
        <div className={styles.emptyState}>
          <ShoppingBag size={64} className={styles.emptyIcon} />
          <h2>Your cart is empty</h2>
          <p>Looks like you haven't added anything yet.</p>
          <Link href="/menu" className={styles.shopBtn}>Browse Menu</Link>
        </div>
      </div>
    );
  }

  return (
    <div className={styles.container}>
      <h1 className={styles.title}>Your Cart</h1>

      <div className={styles.cartLayout}>
        <div className={styles.itemsList}>
          {items.map((item) => {
            const itemPrice = item.size?.price ?? item.price ?? 0;
            return (
              <div key={item.key} className={styles.cartItem}>
                <div className={styles.itemInfo}>
                  <div className={styles.itemDetails}>
                    <h3 className={styles.itemName}>{item.name}</h3>
                    {item.size && (
                      <p className={styles.itemSize}>Size: {item.size.name}</p>
                    )}
                    {item.addons && item.addons.length > 0 && (
                      <p className={styles.itemAddons}>
                        Add‑ons: {item.addons.map(a => a.name).join(", ")}
                      </p>
                    )}
                    <p className={styles.itemPrice}>
                      PKR {itemPrice.toFixed(0)} each
                    </p>
                  </div>
                  <div className={styles.itemActions}>
                    <div className={styles.quantityControl}>
                      <button
                        onClick={() => handleQuantityChange(item.key, item.quantity - 1)}
                        aria-label="Decrease quantity"
                      >
                        <Minus size={16} />
                      </button>
                      <span>{item.quantity}</span>
                      <button
                        onClick={() => handleQuantityChange(item.key, item.quantity + 1)}
                        aria-label="Increase quantity"
                      >
                        <Plus size={16} />
                      </button>
                    </div>
                    <button
                      onClick={() => removeItem(item.key)}
                      className={styles.removeBtn}
                      aria-label="Remove item"
                    >
                      <Trash2 size={18} />
                    </button>
                  </div>
                </div>
                <div className={styles.itemTotal}>
                  PKR {(itemPrice * item.quantity).toFixed(0)}
                </div>
              </div>
            );
          })}
        </div>

        <div className={styles.summaryCard}>
          <h2 className={styles.summaryTitle}>Order Summary</h2>
          <div className={styles.summaryRow}>
            <span>Subtotal</span>
            <span>PKR {subtotal.toFixed(0)}</span>
          </div>
          <div className={styles.summaryRow}>
            <span>Delivery Fee</span>
            <span>PKR {deliveryFee.toFixed(0)}</span>
          </div>
          <div className={styles.summaryRow}>
            <span>Tax (est.)</span>
            <span>PKR 0</span>
          </div>
          <div className={`${styles.summaryRow} ${styles.grandTotal}`}>
            <span>Grand Total</span>
            <span>PKR {grandTotal.toFixed(0)}</span>
          </div>
          <button onClick={handleCheckout} className={styles.checkoutBtn}>
            Proceed to Checkout
          </button>
          <button onClick={handleClearCart} className={styles.clearCartBtn}>
            Clear Cart
          </button>
        </div>
      </div>
    </div>
  );
}