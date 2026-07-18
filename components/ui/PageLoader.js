"use client";

import { useEffect, useState } from "react";
import styles from "./PageLoader.module.css";

const loaderVariants = {
  menu: "🍕 Assembling your pizza...",
  deals: "🔥 Cooking hot deals...",
  branch: "📍 Locating nearest branch...",
  search: "🔍 Searching for deliciousness...",
  checkout: "🛵 Preparing your order...",
  generic: "Loading Pizza Bank...",
};

export default function PageLoader({ 
  mode = "generic", 
  fullscreen = true, 
  inline = false,
  customMessage = null,
  size = "medium" // small, medium, large
}) {
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);

  if (!mounted) return null;

  const message = customMessage || loaderVariants[mode] || loaderVariants.generic;
  const wrapperClass = fullscreen ? styles.fullscreen : inline ? styles.inline : styles.container;

  return (
    <div className={`${wrapperClass} ${styles[size]}`} role="status" aria-live="polite">
      <div className={styles.loaderScene}>
        {/* Animated pizza base */}
        <div className={styles.pizzaBase}>
          <div className={styles.dough}></div>
          <div className={styles.sauce}></div>
          <div className={styles.cheese}></div>
          {[...Array(6)].map((_, i) => (
            <div key={i} className={`${styles.topping} ${styles[`topping${i+1}`]}`} />
          ))}
        </div>
        {/* Oven glow / heat waves */}
        <div className={styles.ovenGlow}></div>
        {/* Delivery scooter (for checkout mode) */}
        {mode === "checkout" && (
          <div className={styles.scooter}>
            <span className={styles.scooterIcon}>🛵</span>
            <span className={styles.scooterSmoke}>💨💨💨</span>
          </div>
        )}
      </div>
      <p className={styles.message}>{message}</p>
    </div>
  );
}