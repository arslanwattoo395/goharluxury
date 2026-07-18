"use client";

import { useState, useEffect, useRef } from "react";
import { CheckCircle, XCircle, AlertCircle, Info, ShoppingCart, Package, User, X } from "lucide-react";
import styles from "./Toast.module.css";

const iconMap = {
  success: CheckCircle,
  error: XCircle,
  warning: AlertCircle,
  info: Info,
  cart: ShoppingCart,
  order: Package,
  profile: User,
};

const colorMap = {
  success: "green",
  error: "red",
  warning: "amber",
  info: "blue",
  cart: "orange",
  order: "purple",
  profile: "teal",
};

export default function Toast({ toast, onClose }) {
  const [isVisible, setIsVisible] = useState(true);
  const [progress, setProgress] = useState(100);
  const progressInterval = useRef(null);
  const startTime = useRef(Date.now());
  const remainingTime = useRef(toast.duration);
  const isPaused = useRef(false);

  const Icon = iconMap[toast.type] || Info;
  const color = colorMap[toast.type] || "blue";

  useEffect(() => {
    const interval = setInterval(() => {
      if (!isPaused.current) {
        const elapsed = Date.now() - startTime.current;
        const newProgress = Math.max(0, 100 - (elapsed / toast.duration) * 100);
        setProgress(newProgress);
        if (newProgress <= 0) {
          clearInterval(interval);
        }
      }
    }, 16);
    progressInterval.current = interval;
    return () => clearInterval(interval);
  }, [toast.duration]);

  const handleMouseEnter = () => {
    isPaused.current = true;
  };
  const handleMouseLeave = () => {
    isPaused.current = false;
    startTime.current = Date.now() - (toast.duration * (100 - progress) / 100);
  };

  const handleClose = () => {
    setIsVisible(false);
    setTimeout(onClose, 300); // wait for exit animation
  };

  if (!isVisible) return null;

  return (
    <div
      className={`${styles.toast} ${styles[color]} ${styles.slideIn}`}
      onMouseEnter={handleMouseEnter}
      onMouseLeave={handleMouseLeave}
      role="alert"
      aria-live="assertive"
    >
      <div className={styles.icon}>
        <Icon size={20} />
      </div>
      <div className={styles.content}>
        <strong className={styles.title}>{toast.title}</strong>
        {toast.message && <p className={styles.message}>{toast.message}</p>}
      </div>
      <button className={styles.closeBtn} onClick={handleClose} aria-label="Close">
        <X size={16} />
      </button>
      <div className={styles.progressBar} style={{ width: `${progress}%` }} />
    </div>
  );
}