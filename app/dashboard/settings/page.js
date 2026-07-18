// src/app/dashboard/settings/page.js
"use client";

import { useState, useEffect, useCallback } from "react";
import { useRouter } from "next/navigation";
import { supabase } from "@/lib/supabase/client";
import { getCurrentProfile } from "@/lib/auth/auth-service";
import styles from "./SettingsPage.module.css";

// Define setting metadata (can be stored in DB, but hardcoded for simplicity)
const SETTINGS_SCHEMA = [
  // General
  { key: "website_name", label: "Website Name", group: "General", type: "text", placeholder: "Pizza Bank", required: true },
  { key: "support_email", label: "Support Email", group: "General", type: "email", placeholder: "support@pizzabank.com", required: true },
  { key: "support_phone", label: "Support Phone", group: "General", type: "tel", placeholder: "+92 300 1234567", required: true },
  { key: "whatsapp_number", label: "WhatsApp Number", group: "General", type: "tel", placeholder: "+92 300 1234567" },
  { key: "currency", label: "Currency Symbol", group: "General", type: "text", placeholder: "PKR", required: true, defaultValue: "PKR" },
  { key: "delivery_fee", label: "Delivery Fee (PKR)", group: "General", type: "number", placeholder: "100", required: true, min: 0 },
  { key: "order_prefix", label: "Order Number Prefix", group: "General", type: "text", placeholder: "PB", required: true, defaultValue: "PB" },
  // Contact
  { key: "contact_email", label: "Contact Email", group: "Contact", type: "email", placeholder: "info@pizzabank.com" },
  { key: "contact_phone", label: "Contact Phone", group: "Contact", type: "tel", placeholder: "+92 300 1234567" },
  { key: "address", label: "Head Office Address", group: "Contact", type: "textarea", placeholder: "123 Main Street, City" },
  // Ordering
  { key: "min_order_amount", label: "Minimum Order Amount (PKR)", group: "Ordering", type: "number", placeholder: "0", min: 0 },
  { key: "delivery_time_minutes", label: "Estimated Delivery Time (minutes)", group: "Ordering", type: "number", placeholder: "45", min: 0 },
  { key: "enable_preorder", label: "Enable Pre‑order", group: "Ordering", type: "checkbox" },
  // SEO
  { key: "meta_title", label: "Meta Title", group: "SEO", type: "text", placeholder: "Pizza Bank – Best Pizza Delivery" },
  { key: "meta_description", label: "Meta Description", group: "SEO", type: "textarea", placeholder: "Order fresh pizzas online..." },
  // Social Media
  { key: "facebook_url", label: "Facebook URL", group: "Social Media", type: "url", placeholder: "https://facebook.com/pizzabank" },
  { key: "instagram_url", label: "Instagram URL", group: "Social Media", type: "url", placeholder: "https://instagram.com/pizzabank" },
  { key: "youtube_url", label: "YouTube URL", group: "Social Media", type: "url", placeholder: "https://youtube.com/pizzabank" },
  // Advanced
  { key: "maintenance_mode", label: "Maintenance Mode", group: "Advanced", type: "checkbox" },
  { key: "debug_mode", label: "Debug Mode", group: "Advanced", type: "checkbox" },
];

export default function SettingsPage() {
  const router = useRouter();
  const [profile, setProfile] = useState(null);
  const [settings, setSettings] = useState({});
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState({}); // track per setting or section
  const [error, setError] = useState(null);
  const [searchTerm, setSearchTerm] = useState("");
  const [unsavedChanges, setUnsavedChanges] = useState(false);

  // Load profile and check admin role
  useEffect(() => {
    const loadProfile = async () => {
      const res = await getCurrentProfile();
      if (!res.success || !res.data) {
        router.push("/login?redirect=/dashboard/settings");
        return;
      }
      if (res.data.role !== "admin") {
        router.push("/");
        return;
      }
      setProfile(res.data);
    };
    loadProfile();
  }, [router]);

  // Fetch settings from DB
  const fetchSettings = useCallback(async () => {
    if (!profile) return;
    setLoading(true);
    setError(null);
    try {
      const { data, error: fetchError } = await supabase
        .from("settings")
        .select("key, value");
      if (fetchError) throw fetchError;
      const settingsMap = {};
      data?.forEach(s => { settingsMap[s.key] = s.value; });
      setSettings(settingsMap);
    } catch (err) {
      console.error(err);
      setError(err.message || "Failed to load settings.");
    } finally {
      setLoading(false);
    }
  }, [profile]);

  useEffect(() => {
    if (profile) fetchSettings();
  }, [profile, fetchSettings]);

  const handleChange = (key, value) => {
    setSettings(prev => ({ ...prev, [key]: value }));
    setUnsavedChanges(true);
  };

  const handleSave = async (key) => {
    setSaving(prev => ({ ...prev, [key]: true }));
    setError(null);
    try {
      const settingDef = SETTINGS_SCHEMA.find(s => s.key === key);
      let value = settings[key];
      // Validation
      if (settingDef?.required && !value) throw new Error(`${settingDef.label} is required`);
      if (settingDef?.type === "email" && value && !/^\S+@\S+\.\S+$/.test(value))
        throw new Error("Invalid email format");
      if (settingDef?.type === "url" && value && !/^https?:\/\/[^\s]+$/.test(value))
        throw new Error("Invalid URL");
      if (settingDef?.type === "number" && value !== "" && (isNaN(Number(value)) || Number(value) < (settingDef.min ?? -Infinity)))
        throw new Error(`${settingDef.label} must be a positive number`);
      const { error: upsertError } = await supabase
        .from("settings")
        .upsert({ key, value: value?.toString() ?? "" }, { onConflict: "key" });
      if (upsertError) throw upsertError;
      setUnsavedChanges(false);
    } catch (err) {
      setError(err.message);
      console.error(err);
    } finally {
      setSaving(prev => ({ ...prev, [key]: false }));
    }
  };

  const handleSaveAll = async () => {
    const keys = Object.keys(settings);
    setSaving({ all: true });
    setError(null);
    try {
      for (const key of keys) {
        const settingDef = SETTINGS_SCHEMA.find(s => s.key === key);
        let value = settings[key];
        if (settingDef?.required && !value) throw new Error(`${settingDef.label} is required`);
        if (settingDef?.type === "email" && value && !/^\S+@\S+\.\S+$/.test(value))
          throw new Error("Invalid email format");
        if (settingDef?.type === "url" && value && !/^https?:\/\/[^\s]+$/.test(value))
          throw new Error("Invalid URL");
        if (settingDef?.type === "number" && value !== "" && (isNaN(Number(value)) || Number(value) < (settingDef.min ?? -Infinity)))
          throw new Error(`${settingDef.label} must be a positive number`);
        const { error: upsertError } = await supabase
          .from("settings")
          .upsert({ key, value: value?.toString() ?? "" }, { onConflict: "key" });
        if (upsertError) throw upsertError;
      }
      setUnsavedChanges(false);
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving({});
    }
  };

  // Group settings by group
  const groups = {};
  SETTINGS_SCHEMA.forEach(def => {
    if (!groups[def.group]) groups[def.group] = [];
    groups[def.group].push(def);
  });

  // Filter settings by search term
  const filteredGroups = {};
  if (searchTerm) {
    const lowerTerm = searchTerm.toLowerCase();
    Object.keys(groups).forEach(group => {
      const filtered = groups[group].filter(def =>
        def.label.toLowerCase().includes(lowerTerm) || def.key.toLowerCase().includes(lowerTerm)
      );
      if (filtered.length) filteredGroups[group] = filtered;
    });
  } else {
    Object.assign(filteredGroups, groups);
  }

  if (loading) {
    return (
      <div className={styles.container}>
        <div className={styles.skeletonCard} />
        <div className={styles.skeletonCard} />
      </div>
    );
  }

  if (error && !Object.keys(settings).length) {
    return (
      <div className={styles.container}>
        <div className={styles.errorState}>
          <p>{error}</p>
          <button onClick={fetchSettings} className={styles.retryBtn}>Retry</button>
        </div>
      </div>
    );
  }

  return (
    <div className={styles.container}>
      <div className={styles.header}>
        <h1 className={styles.title}>Settings</h1>
        <div className={styles.headerActions}>
          <input
            type="text"
            placeholder="Search settings..."
            value={searchTerm}
            onChange={e => setSearchTerm(e.target.value)}
            className={styles.searchInput}
          />
          <button
            onClick={handleSaveAll}
            disabled={saving.all || !unsavedChanges}
            className={styles.saveAllBtn}
          >
            {saving.all ? "Saving..." : "Save All"}
          </button>
        </div>
      </div>

      {error && <div className={styles.globalError}>{error}</div>}

      {Object.keys(filteredGroups).map(groupName => (
        <section key={groupName} className={styles.section}>
          <h2 className={styles.sectionTitle}>{groupName}</h2>
          <div className={styles.cardsGrid}>
            {filteredGroups[groupName].map(def => {
              const value = settings[def.key] ?? (def.defaultValue ?? "");
              const isSaving = saving[def.key];
              const inputId = `setting-${def.key}`;
              return (
                <div key={def.key} className={styles.card}>
                  <label htmlFor={inputId} className={styles.label}>
                    {def.label}
                    {def.required && <span className={styles.required}>*</span>}
                  </label>
                  {def.type === "textarea" ? (
                    <textarea
                      id={inputId}
                      value={value}
                      onChange={e => handleChange(def.key, e.target.value)}
                      placeholder={def.placeholder}
                      rows={3}
                      className={styles.textarea}
                    />
                  ) : def.type === "checkbox" ? (
                    <label className={styles.checkboxLabel}>
                      <input
                        type="checkbox"
                        checked={value === "true" || value === true}
                        onChange={e => handleChange(def.key, e.target.checked)}
                      />
                      <span>Enabled</span>
                    </label>
                  ) : (
                    <input
                      type={def.type}
                      id={inputId}
                      value={value}
                      onChange={e => handleChange(def.key, e.target.value)}
                      placeholder={def.placeholder}
                      step={def.type === "number" ? "1" : undefined}
                      min={def.min}
                      className={styles.input}
                    />
                  )}
                  <button
                    onClick={() => handleSave(def.key)}
                    disabled={isSaving}
                    className={styles.saveBtn}
                  >
                    {isSaving ? "Saving..." : "Save"}
                  </button>
                </div>
              );
            })}
          </div>
        </section>
      ))}
    </div>
  );
}