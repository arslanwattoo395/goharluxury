import { supabase } from "@/lib/supabase/client";

export async function getMenu() {
  try {
    const { data, error } = await supabase
      .from("products")
      .select(`
        *,
        product_images(image_url, alt_text, display_order),
        product_sizes(id, size_name, price, sku, sort_order, is_active),
        categories!inner(id, name, slug)
      `)
      .eq("is_active", true)
      .eq("product_sizes.is_active", true)
      .order("name");

    if (error) {
      console.error("[getMenu] Supabase error:", error.message, error.details);
      return [];
    }

    // Transform data to ensure arrays
    return (data || []).map(product => ({
      ...product,
      product_images: product.product_images || [],
      product_sizes: product.product_sizes || [],
    }));
  } catch (err) {
    console.error("[getMenu] Unexpected error:", err);
    return [];
  }
}