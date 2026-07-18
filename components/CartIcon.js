"use client";

import Link from "next/link";
import { motion, AnimatePresence } from "framer-motion";
import { useCartStore } from "@/store/cart-store";
import { ShoppingBag } from "lucide-react";

export default function CartIcon() {
  const items = useCartStore((state) => state.items);
  const total = items.reduce((sum, i) => sum + i.quantity, 0);

  return (
    <Link
      href="/cart"
      className="relative flex items-center justify-center p-2.5 rounded-full border border-white/10 hover:border-white/20 bg-black/10 hover:bg-white/10 transition-colors duration-300 cursor-pointer text-zinc-200 hover:text-white"
      aria-label={`Cart, ${total} items`}
    >
      <ShoppingBag className="w-4 h-4 sm:w-4.5 sm:h-4.5" />
      <AnimatePresence>
        {total > 0 && (
          <motion.span
            initial={{ scale: 0 }}
            animate={{ scale: 1 }}
            exit={{ scale: 0 }}
            className="absolute -top-1 -right-1 flex h-4.5 w-4.5 items-center justify-center rounded-full bg-orange-500 text-[10px] font-bold text-white shadow-lg ring-2 ring-black"
          >
            {total}
          </motion.span>
        )}
      </AnimatePresence>
    </Link>
  );
}