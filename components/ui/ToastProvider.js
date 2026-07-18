"use client";

import { createContext, useContext, useState, useCallback, useRef } from "react";
import Toast from "./Toast";
import styles from "./Toast.module.css";

const ToastContext = createContext();

let toastId = 0;

export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([]);
  const timersRef = useRef({});

  const addToast = useCallback(({ type = "info", title, message, duration = 4000 }) => {
    const id = toastId++;
    const newToast = { id, type, title, message, duration };
    setToasts((prev) => [...prev, newToast]);

    // Set auto‑dismiss timer
    const timer = setTimeout(() => {
      removeToast(id);
    }, duration);
    timersRef.current[id] = timer;

    return id;
  }, []);

  const removeToast = useCallback((id) => {
    setToasts((prev) => prev.filter((toast) => toast.id !== id));
    if (timersRef.current[id]) {
      clearTimeout(timersRef.current[id]);
      delete timersRef.current[id];
    }
  }, []);

  const clearAll = useCallback(() => {
    Object.values(timersRef.current).forEach(clearTimeout);
    timersRef.current = {};
    setToasts([]);
  }, []);

  const toastApi = {
    success: (title, message, duration) => addToast({ type: "success", title, message, duration }),
    error: (title, message, duration) => addToast({ type: "error", title, message, duration }),
    warning: (title, message, duration) => addToast({ type: "warning", title, message, duration }),
    info: (title, message, duration) => addToast({ type: "info", title, message, duration }),
    cart: (title, message, duration) => addToast({ type: "cart", title, message, duration }),
    order: (title, message, duration) => addToast({ type: "order", title, message, duration }),
    profile: (title, message, duration) => addToast({ type: "profile", title, message, duration }),
  };

  return (
    <ToastContext.Provider value={toastApi}>
      {children}
      <div className={styles.toastContainer}>
        {toasts.map((toast) => (
          <Toast key={toast.id} toast={toast} onClose={() => removeToast(toast.id)} />
        ))}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast() {
  const context = useContext(ToastContext);
  if (!context) {
    throw new Error("useToast must be used within a ToastProvider");
  }
  return context;
}