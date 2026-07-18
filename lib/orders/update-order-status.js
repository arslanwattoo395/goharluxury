import { supabase } from "@/lib/supabase/client";

export async function updateOrderStatus({
  orderId,
  status,
  note,
}) {
  // 1. Update main order
  const { error: orderError } = await supabase
    .from("orders")
    .update({
      status,
      updated_at: new Date(),
    })
    .eq("id", orderId);

  if (orderError) {
    console.error(orderError);
    return false;
  }

  // 2. Insert timeline entry (history log)
  const { error: timelineError } = await supabase
    .from("order_timeline")
    .insert({
      order_id: orderId,
      status,
      note: note || `Status changed to ${status}`,
    });

  if (timelineError) {
    console.error(timelineError);
    return false;
  }

  return true;
}