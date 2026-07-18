"use client";

import { useState, useEffect } from "react";
import { supabase } from "@/lib/supabase/client";
import { useOrdersRealtime } from "@/hooks/useOrdersRealtime";
import { updateOrderStatus } from "@/lib/orders/update-order-status";

export default function ManagerDashboard({ profile }) {
  const [orders, setOrders] = useState([]);

  const branchId = profile.branch_id;

  // load initial orders
  useEffect(() => {
    async function fetchOrders() {
      const { data } = await supabase
        .from("orders")
        .select("*")
        .eq("branch_id", branchId)
        .order("created_at", { ascending: false });

      setOrders(data || []);
    }

    fetchOrders();
  }, []);

  // realtime updates
  useOrdersRealtime(branchId, (newOrder) => {
    setOrders((prev) => [newOrder, ...prev]);
  });

  return (
    <div className="p-6">
      <h1 className="text-2xl font-bold">
        Manager Dashboard
      </h1>

      <div className="space-y-4 mt-4">
        {orders.map((order) => (
          <div
            key={order.id}
            className="border p-4 rounded"
          >
            <h2 className="font-bold">
              Order #{order.id}
            </h2>

            <p>Status: {order.status}</p>
            <p>Total: PKR {order.total_amount}</p>

            <div className="flex gap-2 mt-2">
              <button
                onClick={() =>
                  updateOrderStatus({
                    orderId: order.id,
                    status: "confirmed",
                    note: "Order accepted by manager",
                  })
                }
              >
                Accept
              </button>

              <button
                onClick={() =>
                  updateOrderStatus({
                    orderId: order.id,
                    status: "preparing",
                    note: "Kitchen started cooking",
                  })
                }
              >
                Preparing
              </button>

              <button
                onClick={() =>
                  updateOrderStatus({
                    orderId: order.id,
                    status: "delivered",
                    note: "Order delivered",
                  })
                }
              >
                Delivered
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}