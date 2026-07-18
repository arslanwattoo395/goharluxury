"use client";

import { useState, useEffect, useMemo } from "react";
import { createPortal } from 'react-dom';
import { supabase } from "@/lib/supabase/client";
import { useBranchStore } from "@/store/branch-store";
import ProductModal from "@/business/ProductModal";
import styles from "./MenuPage.module.css";
import Link from "next/link";
import PageLoader from "@/components/ui/PageLoader";


export default function MenuPage() {
  const [products, setProducts] = useState([]);
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [activeCategory, setActiveCategory] = useState(null);
  const [selectedProduct, setSelectedProduct] = useState(null);
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);


  const selectedBranch = useBranchStore((state) => state.selectedBranch);

  useEffect(() => {
    if (!selectedBranch) {
      setProducts([]);
      setLoading(false);
      return;
    }

    const fetchMenu = async () => {
      setLoading(true);
      setError(null);

      try {
        // 1. Fetch categories
        const { data: catData, error: catError } = await supabase
          .from("categories")
          .select("id, name, slug")
          .order("name");

        if (catError) {
          console.error("Categories error:", catError.message, catError.details);
          throw new Error("Failed to load categories");
        }
        setCategories(catData || []);
        if (catData?.length) setActiveCategory(catData[0].id);

        // 2. Get available product IDs for the branch
        const { data: availability, error: availError } = await supabase
          .from("branch_product_availability")
          .select("product_id")
          .eq("branch_id", selectedBranch.id)
          .eq("is_available", true);

        if (availError) {
          console.error("Availability error:", availError.message);
          throw new Error("Failed to load branch availability");
        }

        const availableIds = (availability || []).map(a => a.product_id);
        if (availableIds.length === 0) {
          setProducts([]);
          setLoading(false);
          return;
        }

        // 3. Fetch products with sizes and images using a simpler approach (two separate queries)
        const { data: productsData, error: productsError } = await supabase
          .from("products")
          .select("id, name, slug, short_description, category_id")
          .eq("is_active", true)
          .in("id", availableIds);

        if (productsError) {
          console.error("Products error:", productsError.message);
          throw new Error("Failed to load products");
        }

        if (!productsData || productsData.length === 0) {
          setProducts([]);
          setLoading(false);
          return;
        }

        // Fetch sizes for all products (using a separate query)
        const productIds = productsData.map(p => p.id);
        const { data: sizesData, error: sizesError } = await supabase
          .from("product_sizes")
          .select("id, product_id, size_name, price, sort_order")
          .in("product_id", productIds)
          .eq("is_active", true);

        if (sizesError) console.error("Sizes error:", sizesError.message);

        // Fetch images
        const { data: imagesData, error: imagesError } = await supabase
          .from("product_images")
          .select("product_id, image_url")
          .in("product_id", productIds)
          .order("display_order");

        if (imagesError) console.error("Images error:", imagesError.message);

        // Combine data
        const productsWithDetails = productsData.map(product => {
          const sizes = (sizesData || []).filter(s => s.product_id === product.id);
          const images = (imagesData || []).filter(img => img.product_id === product.id);
          const minPrice = sizes.length ? Math.min(...sizes.map(s => s.price)) : 0;
          const image = images[0]?.image_url || "/product-placeholder.webp";
          return { ...product, product_sizes: sizes, product_images: images, minPrice, image };
        });

        setProducts(productsWithDetails);
      } catch (err) {
        console.error("Fetch menu error:", err.message || err);
        setError(err.message || "Failed to load menu. Please try again.");
      } finally {
        setLoading(false);
      }
    };

    fetchMenu();
  }, [selectedBranch]);

  // Filter products by active category
  const filteredProducts = useMemo(() => {
    if (!activeCategory) return products;
    return products.filter(p => p.category_id === activeCategory);
  }, [products, activeCategory]);

  const handleCategoryChange = (categoryId) => {
    setActiveCategory(categoryId);
  };

  // Loading
  
  if (loading) return <PageLoader mode="menu" fullscreen />;

  // Error
  if (error) {
    return (
      <div className={styles.container}>
        <div className={styles.errorState}>
          <p>{error}</p>
          <button onClick={() => window.location.reload()} className={styles.retryBtn}>
            Try Again
          </button>
        </div>
      </div>
    );
  }

  // No branch selected
  if (!selectedBranch) {
    return (
      <div className={styles.container}>
        <div className={styles.emptyState}>
          <p>Please select a branch to see the menu.</p>
        </div>
      </div>
    );
  }

  // No products
  if (filteredProducts.length === 0) {
    return (
      <div className={styles.container}>
        <div className={styles.emptyState}>
          <p>No products available in this category.</p>
        </div>
      </div>
    );
  }

  return (
    <div className={styles.container}>
      {/* Category Tabs */}
      <div className={styles.tabsWrapper}>
        <div className={styles.tabs}>
          {categories.map((cat) => (
            <button
              key={cat.id}
              onClick={() => handleCategoryChange(cat.id)}
              className={`${styles.tab} ${activeCategory === cat.id ? styles.activeTab : ""}`}
              aria-label={`Filter by ${cat.name}`}
            >
              {cat.name}
            </button>
          ))}
        </div>

        <div className={styles.searchButtonWrapper}>
          <Link href="/search" className={styles.searchButton}>
            🔍 Search all products
          </Link>
        </div>
      </div>

      {/* Products Grid */}
      <div className={styles.grid}>
        {filteredProducts.map((product, index) => (
          <div
            key={product.id}
            className={styles.card}
            style={{ animationDelay: `${index * 0.05}s` }}
            onClick={() => setSelectedProduct(product)}
            role="button"
            tabIndex={0}
            onKeyDown={(e) => e.key === "Enter" && setSelectedProduct(product)}
            aria-label={`View ${product.name}`}
          >
            <div className={styles.imageWrapper}>
              <img src={product.image} alt={product.name} className={styles.image} />
            </div>
            <div className={styles.cardContent}>
              <h3 className={styles.productName}>{product.name}</h3>
              <p className={styles.description}>{product.short_description}</p>
              <div className={styles.priceRow}>
                <span className={styles.price}>From PKR {product.minPrice}</span>
                <span className={styles.orderBadge}>Order →</span>
              </div>
            </div>
          </div>
        ))}
      </div>

        <div className={styles.container}>
          {/* your existing grid and tabs */}
          {selectedProduct && mounted && createPortal(
            <ProductModal product={selectedProduct} onClose={() => setSelectedProduct(null)} />,
            document.body
          )}
        </div>
    </div>
  );
}