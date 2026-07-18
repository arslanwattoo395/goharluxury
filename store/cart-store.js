import { create } from "zustand";
import { createOrder } from "@/lib/orders/create-order";
import { useBranchStore } from "@/store/branch-store";

export const useCartStore = create((set, get) => ({
  items: [],

  loadCart: () => {
    if (typeof window === "undefined") return;
    const stored = localStorage.getItem("cart");
    if (stored) set({ items: JSON.parse(stored) });
  },

  saveCart: (items) => {
    localStorage.setItem("cart", JSON.stringify(items));
    set({ items });
  },

  addItem: (product, size, quantity = 1, addons = []) => {
    const items = get().items;
    const key = `${product.id}-${size?.size_name || "single"}`;
    const existing = items.find((i) => i.key === key);
    let updated;
    if (existing) {
      updated = items.map((i) =>
        i.key === key ? { ...i, quantity: i.quantity + quantity } : i
      );
    } else {
      updated = [
        ...items,
        {
          key,
          productId: product.id,
          name: product.name,
          slug: product.slug,
          size: size ? { name: size.size_name, price: size.price, sku: size.sku } : null,
          addons,
          quantity,
        },
      ];
    }
    get().saveCart(updated);
  },

  addDeal: (deal, quantity = 1) => {
    const items = get().items;
    // Use a unique key (prefix only for the key, not for the ID)
    const key = `deal-${deal.id}`;
    const existing = items.find((i) => i.key === key);
    let updated;
    if (existing) {
      updated = items.map((i) =>
        i.key === key ? { ...i, quantity: i.quantity + quantity } : i
      );
    } else {
      updated = [
        ...items,
        {
          key,
          dealId: deal.id,        // ✅ raw UUID, no "deal-" prefix
          name: deal.title,
          price: deal.price,
          quantity,
        },
      ];
    }
    get().saveCart(updated);
  },

  removeItem: (key) => {
    const updated = get().items.filter((i) => i.key !== key);
    get().saveCart(updated);
  },

  updateQty: (key, qty) => {
    const updated = get().items.map((i) =>
      i.key === key ? { ...i, quantity: qty } : i
    );
    get().saveCart(updated);
  },

  clearCart: () => {
    localStorage.removeItem("cart");
    set({ items: [] });
  },

  getTotal: () => {
    return get().items.reduce((sum, item) => {
      const price = item.size?.price ?? item.price ?? 0;
      return sum + price * item.quantity;
    }, 0);
  },

  checkout: async (user, address, phone, name) => {
    const items = get().items;
    const branch = useBranchStore.getState().selectedBranch;
    if (!branch) {
      alert("Select branch first");
      return;
    }
    const total = get().getTotal();
    const order = await createOrder({
      branch,
      user,
      items,
      subtotal: total,
      deliveryFee: 100,
      total: total + 100,
      address,
      phone,
      name,
      city: "",
    });
    if (order) {
      get().clearCart();
      alert("Order placed successfully!");
    }
  },
}));