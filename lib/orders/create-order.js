import { supabase } from "@/lib/supabase/client";

function generateOrderNumber() {
  const timestamp = Date.now().toString().slice(-8);
  const random = Math.floor(Math.random() * 10000).toString().padStart(4, '0');
  return `PB-${timestamp}-${random}`;
}

// Remove any "deal-" prefix (safety)
function cleanDealId(id) {
  if (!id) return null;
  let str = String(id);
  // Remove any "deal-" prefix
  if (str.startsWith('deal-')) str = str.slice(5);
  // Basic UUID format check (optional)
  const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
  if (!uuidRegex.test(str)) {
    console.warn(`Invalid deal ID format: ${str}`);
    return null;
  }
  return str;
}

export async function createOrder({
  branch,
  user,
  items,
  subtotal,
  deliveryFee,
  total,
  address,
  phone,
  name,
  city,
  notes = "",
}) {
  if (!user || !user.id) {
    console.error("createOrder: missing authenticated user");
    return null;
  }

  const orderNumber = generateOrderNumber();

  // 1. Insert order
  const { data: order, error: orderError } = await supabase
    .from("orders")
    .insert({
      order_number: orderNumber,
      branch_id: branch.id,
      customer_id: user.id,
      customer_name: name,
      customer_phone: phone,
      address: address,
      city: city,
      notes: notes,
      subtotal: subtotal,
      delivery_fee: deliveryFee,
      total: total,
      status: "pending",
      payment_method_id: null,
    })
    .select()
    .single();

  if (orderError) {
    console.error("Order insert error:", JSON.stringify(orderError, null, 2));
    return null;
  }

  // 2. Insert order items
  const orderItems = items
    .map((item) => {
      if (item.productId) {
        // Product item
        return {
          order_id: order.id,
          product_id: item.productId,
          product_size_id: item.size?.id || null,
          deal_id: null,
          quantity: item.quantity,
          unit_price: item.size?.price || 0,
          total_price: (item.size?.price || 0) * item.quantity,
          special_instructions: null,
        };
      } else if (item.dealId) {
        // Deal item – clean the ID (remove any "deal-" prefix)
        const dealId = cleanDealId(item.dealId);
        if (!dealId) return null;
        return {
          order_id: order.id,
          product_id: null,
          product_size_id: null,
          deal_id: dealId,
          quantity: item.quantity,
          unit_price: item.price || 0,
          total_price: (item.price || 0) * item.quantity,
          special_instructions: null,
        };
      }
      return null;
    })
    .filter(Boolean);

  if (orderItems.length === 0) {
    console.error("No valid order items to insert");
    await supabase.from("orders").delete().eq("id", order.id);
    return null;
  }

  const { error: itemsError } = await supabase
    .from("order_items")
    .insert(orderItems);

  if (itemsError) {
    console.error("Order items error:", JSON.stringify(itemsError, null, 2));
  }

  // 3. Insert initial timeline entry
  const { error: timelineError } = await supabase
    .from("order_timeline")
    .insert({
      order_id: order.id,
      status: "pending",
      note: "Order placed by customer",
    });

  if (timelineError) {
    console.error("Timeline error:", JSON.stringify(timelineError, null, 2));
    try {
      await supabase.from("order_items").delete().eq("order_id", order.id);
      await supabase.from("orders").delete().eq("id", order.id);
    } catch (err) {
      console.warn("Rollback failed:", err);
    }
    return null;
  }

  return order;
}