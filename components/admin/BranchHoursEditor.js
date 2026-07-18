"use client";

import { useState, useEffect } from "react";
import { supabase } from "@/lib/supabase/client";
import { useToast } from "@/context/ToastContext";
import styles from "./BranchHoursEditor.module.css";

export default function BranchHoursEditor({ branchId }) {
  const toast = useToast();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(null);
  const [hours, setHours] = useState({
    opening_time: "",
    closing_time: "",
    notes: "",
  });
  const [hoursId, setHoursId] = useState(null);

  // Fetch existing hours for this branch
  useEffect(() => {
    if (!branchId) return;
    const fetchHours = async () => {
      setLoading(true);
      setError(null);
      try {
        const { data, error: fetchError } = await supabase
          .from("branch_hours")
          .select("*")
          .eq("branch_id", branchId)
          .maybeSingle(); // return null if no record

        if (fetchError) throw fetchError;
        if (data) {
          setHoursId(data.id);
          setHours({
            opening_time: data.opening_time || "",
            closing_time: data.closing_time || "",
            notes: data.notes || "",
          });
        } else {
          // No hours set yet – keep empty form
          setHoursId(null);
          setHours({ opening_time: "", closing_time: "", notes: "" });
        }
      } catch (err) {
        console.error("Fetch hours error:", err);
        setError(err.message || "Failed to load operating hours.");
      } finally {
        setLoading(false);
      }
    };
    fetchHours();
  }, [branchId]);

  const handleChange = (e) => {
    const { name, value } = e.target;
    setHours((prev) => ({ ...prev, [name]: value }));
  };

  const validate = () => {
    if (!hours.opening_time) {
      toast.error("Opening time is required");
      return false;
    }
    if (!hours.closing_time) {
      toast.error("Closing time is required");
      return false;
    }
    return true;
  };

  const handleSave = async (e) => {
    e.preventDefault();
    if (!validate()) return;
    setSaving(true);
    try {
      if (hoursId) {
        // Update existing record
        const { error: updateError } = await supabase
          .from("branch_hours")
          .update({
            opening_time: hours.opening_time,
            closing_time: hours.closing_time,
            notes: hours.notes || null,
            updated_at: new Date().toISOString(),
          })
          .eq("id", hoursId);
        if (updateError) throw updateError;
        toast.success("Hours updated");
      } else {
        // Insert new record
        const { error: insertError } = await supabase
          .from("branch_hours")
          .insert({
            branch_id: branchId,
            opening_time: hours.opening_time,
            closing_time: hours.closing_time,
            notes: hours.notes || null,
            created_at: new Date().toISOString(),
            updated_at: new Date().toISOString(),
          });
        if (insertError) throw insertError;
        toast.success("Hours saved");
        // Refresh to get the new id
        const { data: newData } = await supabase
          .from("branch_hours")
          .select("id")
          .eq("branch_id", branchId)
          .single();
        if (newData) setHoursId(newData.id);
      }
    } catch (err) {
      console.error("Save hours error:", err);
      toast.error(err.message || "Failed to save hours");
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return <div className={styles.loading}>Loading hours...</div>;
  }

  if (error) {
    return (
      <div className={styles.errorState}>
        <p>{error}</p>
        <button onClick={() => window.location.reload()} className={styles.retryBtn}>Retry</button>
      </div>
    );
  }

  return (
    <div className={styles.container}>
      <div className={styles.header}>
        <h3 className={styles.title}>Operating Hours</h3>
      </div>
      <form onSubmit={handleSave} className={styles.form}>
        <div className={styles.row}>
          <div className={styles.field}>
            <label htmlFor="opening_time">Opening Time *</label>
            <input
              type="time"
              id="opening_time"
              name="opening_time"
              value={hours.opening_time}
              onChange={handleChange}
              className={styles.timeInput}
              required
            />
          </div>
          <div className={styles.field}>
            <label htmlFor="closing_time">Closing Time *</label>
            <input
              type="time"
              id="closing_time"
              name="closing_time"
              value={hours.closing_time}
              onChange={handleChange}
              className={styles.timeInput}
              required
            />
          </div>
        </div>
        <div className={styles.field}>
          <label htmlFor="notes">Notes (e.g., break times, holidays)</label>
          <textarea
            id="notes"
            name="notes"
            rows={2}
            value={hours.notes}
            onChange={handleChange}
            placeholder="e.g., Closed on Sundays, Lunch break 14:00–15:00"
            className={styles.textarea}
          />
        </div>
        <div className={styles.actions}>
          <button type="submit" disabled={saving} className={styles.saveBtn}>
            {saving ? "Saving..." : "Save Hours"}
          </button>
        </div>
      </form>
    </div>
  );
}