import { useEffect } from "react";
import { supabase } from "@/lib/supabase/client";
import { useToast } from "@/components/ui/ToastProvider";

export function useOrdersRealtime(branchId, onNewOrder) {
  const { success } = useToast();
  useEffect(() => {
    if (!branchId) return;

    const channel = supabase
      .channel("orders-realtime")
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "orders",
          filter: `branch_id=eq.${branchId}`,
        },
        (payload) => {
          console.log("New Order:", payload);

          // trigger UI update
          if (onNewOrder) {
            onNewOrder(payload.new);
          }

          success("New order received!");
          // 🔊 sound alert
          const audio = new Audio(
            "/sounds/new-order.mp3"
          );
          audio.play().catch(() => {});
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [branchId]);
}

export function useOrderRealtime(orderId, onUpdate) {
  useEffect(() => {
    const channel = supabase
      .channel("order-tracking")
      .on(
        "postgres_changes",
        {
          event: "UPDATE",
          schema: "public",
          table: "orders",
          filter: `id=eq.${orderId}`,
        },
        (payload) => {
          if (onUpdate) {
            onUpdate(payload.new);
          }
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [orderId]);
}