"use client";

import { useState, useEffect, useRef, useCallback } from "react";
import { supabase } from "@/lib/supabase/client";
import { useCartStore } from "@/store/cart-store";
import { X, Plus, Minus } from "lucide-react";
import styles from "./ProductModal.module.css";

export default function ProductModal({ product, onClose }) {
  const addItem = useCartStore((state) => state.addItem);

  const [sizes, setSizes] = useState([]);
  const [addons, setAddons] = useState([]);
  const [selectedSize, setSelectedSize] = useState(null);
  const [selectedAddons, setSelectedAddons] = useState([]);
  const [quantity, setQuantity] = useState(1);
  const [notes, setNotes] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const modalRef = useRef(null);
  const firstFocusableRef = useRef(null);
  const lastFocusableRef = useRef(null);

  useEffect(() => {
    const fetchData = async () => {
      setLoading(true);
      setError(null);
      try {
        // 1. Fetch sizes
        const { data: sizesData, error: sizesError } = await supabase
          .from("product_sizes")
          .select("*")
          .eq("product_id", product.id)
          .eq("is_active", true)
          .order("sort_order");

        if (sizesError) {
          console.error("Sizes error:", sizesError);
          throw new Error("Failed to load sizes");
        }
        setSizes(sizesData || []);
        if (sizesData?.length) setSelectedSize(sizesData[0]);

        // 2. Fetch all active add-ons (global)
        const { data: addonsData, error: addonsError } = await supabase
          .from("addons")
          .select("*")
          .eq("is_active", true)
          .order("name");

        if (addonsError) {
          console.error("Addons error:", addonsError);
          setAddons([]);
        } else {
          setAddons(addonsData || []);
        }
      } catch (err) {
        console.error("ProductModal error:", err);
        setError(err.message || "Failed to load product options.");
      } finally {
        setLoading(false);
      }
    };
    fetchData();
  }, [product.id]);

  const totalPrice = (() => {
    const sizePrice = selectedSize?.price || 0;
    const addonsPrice = selectedAddons.reduce((sum, a) => sum + a.price, 0);
    return (sizePrice + addonsPrice) * quantity;
  })();

  const handleAddToCart = () => {
    if (!selectedSize) {
      alert("Please select a size");
      return;
    }
    addItem(product, selectedSize, quantity, selectedAddons, notes);
    onClose();
  };

  const toggleAddon = (addon) => {
    setSelectedAddons((prev) =>
      prev.find((a) => a.id === addon.id)
        ? prev.filter((a) => a.id !== addon.id)
        : [...prev, addon]
    );
  };

  const handleKeyDown = useCallback((e) => {
    if (e.key === "Escape") onClose();
    if (e.key === "Tab") {
      const focusable = modalRef.current?.querySelectorAll(
        'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])'
      );
      if (!focusable?.length) return;
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (e.shiftKey && document.activeElement === first) {
        last.focus();
        e.preventDefault();
      } else if (!e.shiftKey && document.activeElement === last) {
        first.focus();
        e.preventDefault();
      }
    }
  }, [onClose]);

  useEffect(() => {
    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [handleKeyDown]);

  useEffect(() => {
    if (modalRef.current && firstFocusableRef.current && !loading) {
      firstFocusableRef.current.focus();
    }
  }, [loading]);

  if (error) {
    return (
      <div className={styles.overlay} onClick={onClose}>
        <div className={styles.modal} onClick={(e) => e.stopPropagation()}>
          <div className={styles.errorState}>
            <p>{error}</p>
            <button onClick={onClose}>Close</button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className={styles.overlay} onClick={onClose}>
      <div
        className={styles.modal}
        ref={modalRef}
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-labelledby="modal-title"
      >
        <button
          className={styles.closeBtn}
          onClick={onClose}
          aria-label="Close modal"
          ref={firstFocusableRef}
        >
          <X size={24} />
        </button>

        <div className={styles.content}>
          <div className={styles.imageWrapper}>
            <img
              src={product.image || "/product-placeholder.webp"}
              alt={product.name}
              className={styles.image}
            />
          </div>

          <h2 id="modal-title" className={styles.title}>{product.name}</h2>
          <p className={styles.description}>{product.short_description}</p>

          {loading ? (
            <div className={styles.loading}>Loading options...</div>
          ) : (
            <>
              <div className={styles.section}>
                <h3 className={styles.sectionTitle}>Select Size</h3>
                <div className={styles.sizeGroup}>
                  {sizes.map((size) => (
                    <button
                      key={size.id}
                      onClick={() => setSelectedSize(size)}
                      className={`${styles.sizeBtn} ${
                        selectedSize?.id === size.id ? styles.selectedSize : ""
                      }`}
                    >
                      {size.size_name} – PKR {size.price}
                    </button>
                  ))}
                </div>
              </div>

              <div className={styles.section}>
                <h3 className={styles.sectionTitle}>Add‑ons</h3>
                {addons.length === 0 ? (
                  <p className={styles.noAddons}>No add‑ons available</p>
                ) : (
                  <div className={styles.addonGroup}>
                    {addons.map((addon) => (
                      <label key={addon.id} className={styles.addonLabel}>
                        <input
                          type="checkbox"
                          checked={!!selectedAddons.find((a) => a.id === addon.id)}
                          onChange={() => toggleAddon(addon)}
                        />
                        <span>{addon.name} – PKR {addon.price}</span>
                      </label>
                    ))}
                  </div>
                )}
              </div>

              <div className={styles.section}>
                <h3 className={styles.sectionTitle}>Quantity</h3>
                <div className={styles.quantitySelector}>
                  <button
                    onClick={() => setQuantity(Math.max(1, quantity - 1))}
                    aria-label="Decrease quantity"
                  >
                    <Minus size={16} />
                  </button>
                  <span className={styles.quantityValue}>{quantity}</span>
                  <button
                    onClick={() => setQuantity(quantity + 1)}
                    aria-label="Increase quantity"
                  >
                    <Plus size={16} />
                  </button>
                </div>
              </div>

              <div className={styles.section}>
                <h3 className={styles.sectionTitle}>Special instructions (optional)</h3>
                <textarea
                  className={styles.notesInput}
                  placeholder="e.g., extra sauce, no onions..."
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  rows={2}
                />
              </div>

              <div className={styles.footer}>
                <div className={styles.total}>
                  Total: <span>PKR {totalPrice}</span>
                </div>
                <button
                  onClick={handleAddToCart}
                  className={styles.addToCartBtn}
                  ref={lastFocusableRef}
                >
                  Add to Cart – PKR {totalPrice}
                </button>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}