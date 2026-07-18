"use client";

import { useEffect, useState, useMemo, useCallback } from "react";
import { supabase } from "@/lib/supabase/client";
import { useBranchStore } from "@/store/branch-store";
import { X, Search, MapPin, Phone, Navigation, Map, Store } from "lucide-react";
import styles from "./BranchModal.module.css";

export default function BranchModal() {
  const { selectedBranch, setBranch, isModalOpen, closeBranchModal } = useBranchStore();
  const [branches, setBranches] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [searchTerm, setSearchTerm] = useState("");

  // Fetch branches
  useEffect(() => {
    const fetchBranches = async () => {
      setLoading(true);
      const { data, error: fetchError } = await supabase
        .from("branches")
        .select("*")
        .eq("is_active", true)
        .order("name");
      if (fetchError) {
        console.error(fetchError);
        setError("Failed to load branches.");
        setBranches([]);
      } else {
        setBranches(data || []);
      }
      setLoading(false);
    };
    fetchBranches();
  }, []);

  // Auto‑close when a branch is selected
  useEffect(() => {
    if (selectedBranch && isModalOpen) closeBranchModal();
  }, [selectedBranch, isModalOpen, closeBranchModal]);

  const filteredBranches = useMemo(() => {
    if (!searchTerm.trim()) return branches;
    const term = searchTerm.toLowerCase();
    return branches.filter(
      (b) => b.name?.toLowerCase().includes(term) || b.city?.toLowerCase().includes(term)
    );
  }, [branches, searchTerm]);

  const handleSelectBranch = useCallback(
    (branch) => setBranch({ id: branch.id, name: branch.name, city: branch.city }),
    [setBranch]
  );

  return (
    <div className={`${styles.overlay} ${isModalOpen ? styles.visible : ""}`}>
      <div className={styles.modal}>
        <div className={styles.header}>
          <h2 className={styles.title}>Choose your branch</h2>
          <button onClick={closeBranchModal} className={styles.closeBtn}>
            <X size={24} />
          </button>
        </div>

        <div className={styles.search}>
          <Search size={18} className={styles.searchIcon} />
          <input
            type="text"
            placeholder="Search by name or city..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className={styles.searchInput}
          />
        </div>

        <div className={styles.list}>
          {loading && (
            <div className={styles.loading}>
              <div className={styles.spinner} />
              <p>Loading branches...</p>
            </div>
          )}
          {error && (
            <div className={styles.error}>
              <p>{error}</p>
              <button onClick={() => window.location.reload()}>Retry</button>
            </div>
          )}
          {!loading && !error && filteredBranches.length === 0 && (
            <p className={styles.empty}>No branches found.</p>
          )}
          {!loading &&
            !error &&
            filteredBranches.map((branch) => (
              <div key={branch.id} className={styles.card}>
                <div className={styles.image}>
                  {branch.cover_image ? (
                    <img src={branch.cover_image} alt={branch.name} />
                  ) : (
                    <div className={styles.fallback}>
                      <Store size={24} />
                    </div>
                  )}
                </div>
                <div className={styles.info}>
                  <h3>{branch.name}</h3>
                  <p>
                    <MapPin size={14} /> {branch.city}, {branch.address}
                  </p>
                  <p>
                    <Navigation size={14} /> Delivery: {branch.delivery_radius} km
                  </p>
                  {branch.phone && (
                    <p>
                      <Phone size={14} /> {branch.phone}
                    </p>
                  )}
                  {branch.map_url && (
                    <a href={branch.map_url} target="_blank" rel="noreferrer">
                      <Map size={14} /> View on map
                    </a>
                  )}
                </div>
                <button onClick={() => handleSelectBranch(branch)} className={styles.selectBtn}>
                  Select
                </button>
              </div>
            ))}
        </div>
      </div>
    </div>
  );
}