"use client";

import { useEffect } from "react";
import { useCartStore } from "@/store/cart-store";

export default function StoreInitializer() {
  const loadCart = useCartStore((state) => state.loadCart);

  useEffect(() => {
    if (loadCart) loadCart();
  }, [loadCart]);

  return null;
}