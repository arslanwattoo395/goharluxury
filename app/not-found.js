// src/app/not-found.js
"use client";

import Link from "next/link";
import { useEffect, useRef } from "react";
import styles from "./not-found.module.css";

export default function NotFound() {
  const containerRef = useRef(null);

  // Mouse parallax effect (subtle)
  useEffect(() => {
    const handleMouseMove = (e) => {
      if (!containerRef.current) return;
      const x = (e.clientX / window.innerWidth - 0.5) * 20;
      const y = (e.clientY / window.innerHeight - 0.5) * 20;
      containerRef.current.style.transform = `translate(${x}px, ${y}px)`;
    };
    window.addEventListener("mousemove", handleMouseMove);
    return () => window.removeEventListener("mousemove", handleMouseMove);
  }, []);

  return (
    <div className={styles.wrapper}>
      <div className={styles.space} ref={containerRef}>
        {/* Stars */}
        <div className={styles.stars}>
          {[...Array(50)].map((_, i) => (
            <div key={i} className={styles.star} style={{
              top: `${Math.random() * 100}%`,
              left: `${Math.random() * 100}%`,
              animationDelay: `${Math.random() * 5}s`,
              animationDuration: `${2 + Math.random() * 3}s`
            }} />
          ))}
        </div>

        {/* Wormhole (spinning rings) */}
        <div className={styles.wormhole}>
          <div className={styles.ring}></div>
          <div className={styles.ring}></div>
          <div className={styles.ring}></div>
        </div>

        {/* Floating pizza slices */}
        <div className={styles.pizzaSlice1}>🍕</div>
        <div className={styles.pizzaSlice2}>🍕</div>
        <div className={styles.pizzaSlice3}>🍕</div>
        <div className={styles.pizzaSlice4}>🍕</div>

        {/* Lost delivery scooter */}
        <div className={styles.scooter}>
          <div className={styles.scooterBody}>🛵</div>
          <div className={styles.deliveryBox}>📦</div>
          <div className={styles.floatingCrumbs}>🍞✨</div>
        </div>

        {/* Floating particles (crumbs) */}
        <div className={styles.crumbs}>
          {[...Array(20)].map((_, i) => (
            <div key={i} className={styles.crumb} style={{
              left: `${Math.random() * 100}%`,
              animationDelay: `${Math.random() * 10}s`,
              animationDuration: `${3 + Math.random() * 5}s`
            }}>🍪</div>
          ))}
        </div>

        {/* Main message */}
        <div className={styles.message}>
          <h1 className={styles.glitch} data-text="404">404</h1>
          <h2 className={styles.subtitle}>Looks like this pizza took a wrong turn</h2>
          <p className={styles.description}>
            You’ve discovered a secret Pizza Bank dimension.<br />
            The delivery scooter fell into a wormhole… but don’t worry,<br />
            we’ll help you get back to safety.
          </p>
          <div className={styles.buttons}>
            <Link href="/" className={styles.btn}>🍕 Go Home</Link>
            <Link href="/menu" className={styles.btn}>📋 Browse Menu</Link>
            <Link href="/deals" className={styles.btn}>🔥 View Deals</Link>
            <Link href="/branches" className={styles.btn}>📍 Find Branches</Link>
          </div>
        </div>
      </div>
    </div>
  );
}