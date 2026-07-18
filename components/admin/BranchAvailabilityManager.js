"use client";

import { useState, useEffect, useMemo, useCallback } from "react";
import { supabase } from "@/lib/supabase/client";
import { useToast } from "@/context/ToastContext";
import styles from "./BranchAvailabilityManager.module.css";

export default function BranchAvailabilityManager({ branchId }) {
  const toast = useToast();
  const [products, setProducts] = useState([]); // { id, name, is_available }
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(null);
  const [searchTerm, setSearchTerm] = useState("");
  const [filterStatus, setFilterStatus] = useState("all"); // all, available, unavailable

  // Fetch products and current availability
  const fetchData = useCallback(async () => {
    if (!branchId) return;
    setLoading(true);
    setError(null);
    try {
      // 1. Fetch all active products
      const { data: productsData, error: productsError } = await supabase
        .from("products")
        .select("id, name")
        .eq("is_active", true)
        .order("name");
      if (productsError) throw productsError;

      if (!productsData || productsData.length === 0) {
        setProducts([]);
        setLoading(false);
        return;
      }

      // 2. Fetch current availability for this branch
      const { data: availabilityData, error: availError } = await supabase
        .from("branch_product_availability")
        .select("product_id, is_available")
        .eq("branch_id", branchId);
      if (availError) throw availError;

      // Create a map for quick lookup
      const availabilityMap = new Map();
      availabilityData?.forEach(item => {
        availabilityMap.set(item.product_id, item.is_available);
      });

      // Combine
      const combined = productsData.map(p => ({
        id: p.id,
        name: p.name,
        is_available: availabilityMap.get(p.id) ?? true, // default to true if not set
      }));
      setProducts(combined);
    } catch (err) {
      console.error("Fetch availability error:", err);
      setError(err.message || "Failed to load products.");
    } finally {
      setLoading(false);
    }
  }, [branchId]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  // Filter products
  const filteredProducts = useMemo(() => {
    let filtered = [...products];
    if (searchTerm.trim()) {
      const term = searchTerm.toLowerCase();
      filtered = filtered.filter(p => p.name.toLowerCase().includes(term));
    }
    if (filterStatus === "available") {
      filtered = filtered.filter(p => p.is_available === true);
    } else if (filterStatus === "unavailable") {
      filtered = filtered.filter(p => p.is_available === false);
    }
    return filtered;
  }, [products, searchTerm, filterStatus]);

  const handleToggle = (productId) => {
    setProducts(prev =>
      prev.map(p =>
        p.id === productId ? { ...p, is_available: !p.is_available } : p
      )
    );
  };

  const handleBulkEnable = () => {
    setProducts(prev =>
      prev.map(p =>
        filteredProducts.some(fp => fp.id === p.id) ? { ...p, is_available: true } : p
      )
    );
  };

  const handleBulkDisable = () => {
    setProducts(prev =>
      prev.map(p =>
        filteredProducts.some(fp => fp.id === p.id) ? { ...p, is_available: false } : p
      )
    );
  };

  const handleSave = async () => {
    setSaving(true);
    setError(null);
    try {
      // For each product, upsert (insert or update) its availability
      const updates = products.map(p => ({
        branch_id: branchId,
        product_id: p.id,
        is_available: p.is_available,
      }));

      // Upsert using conflict on branch_id, product_id
      const { error: upsertError } = await supabase
        .from("branch_product_availability")
        .upsert(updates, { onConflict: "branch_id, product_id" });

      if (upsertError) throw upsertError;
      toast.success("Availability saved");
    } catch (err) {
      console.error("Save error:", err);
      setError(err.message || "Failed to save changes");
      toast.error("Save failed");
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return <div className={styles.loading}>Loading products...</div>;
  }

  if (error && !products.length) {
    return (
      <div className={styles.errorState}>
        <p>{error}</p>
        <button onClick={fetchData} className={styles.retryBtn}>Retry</button>
      </div>
    );
  }

  return (
    <div className={styles.container}>
      <div className={styles.header}>
        <h3 className={styles.title}>Product Availability</h3>
        <div className={styles.bulkActions}>
          <button onClick={handleBulkEnable} className={styles.bulkEnableBtn}>Enable All</button>
          <button onClick={handleBulkDisable} className={styles.bulkDisableBtn}>Disable All</button>
        </div>
      </div>

      <div className={styles.toolbar}>
        <input
          type="text"
          placeholder="Search products..."
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
          className={styles.searchInput}
        />
        <select
          value={filterStatus}
          onChange={(e) => setFilterStatus(e.target.value)}
          className={styles.filterSelect}
        >
          <option value="all">All Products</option>
          <option value="available">Available</option>
          <option value="unavailable">Unavailable</option>
        </select>
      </div>

      <div className={styles.tableWrapper}>
        <table className={styles.table}>
          <thead>
            <tr>
              <th>Product Name</th>
              <th>Availability</th>
            </tr>
          </thead>
          <tbody>
            {filteredProducts.length === 0 ? (
              <tr>
                <td colSpan="2" className={styles.emptyRow}>No products found</td>
              </tr>
            ) : (
              filteredProducts.map((product) => (
                <tr key={product.id} className={styles.row}>
                  <td>{product.name}</td>
                  <td>
                    <label className={styles.toggleSwitch}>
                      <input
                        type="checkbox"
                        checked={product.is_available}
                        onChange={() => handleToggle(product.id)}
                      />
                      <span className={styles.slider}></span>
                    </label>
                    <span className={styles.statusText}>
                      {product.is_available ? "Available" : "Unavailable"}
                    </span>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {error && <div className={styles.saveError}>{error}</div>}

      <div className={styles.footer}>
        <button onClick={handleSave} disabled={saving} className={styles.saveBtn}>
          {saving ? "Saving..." : "Save Changes"}
        </button>
      </div>
    </div>
  );
}