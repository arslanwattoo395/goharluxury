"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { supabase } from "@/lib/supabase/client";
import { getCurrentProfile, getCurrentUser } from "@/lib/auth/auth-service";
import { useToast } from "@/components/ui/ToastProvider";
import styles from "./ProfilePage.module.css";

export default function ProfilePage() {
  const router = useRouter();
  const toast = useToast();
  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [passwordChanging, setPasswordChanging] = useState(false);
  const [formData, setFormData] = useState({
    full_name: "",
    phone: "",
    avatar_url: "",
  });
  const [passwordData, setPasswordData] = useState({
    newPassword: "",
    confirmPassword: "",
  });
  const [error, setError] = useState(null);
  const [passwordError, setPasswordError] = useState(null);

  // Load profile
  useEffect(() => {
    const loadProfile = async () => {
      const res = await getCurrentProfile();
      if (!res.success || !res.data) {
        router.push("/login?redirect=/dashboard/profile");
        return;
      }
      setProfile(res.data);
      setFormData({
        full_name: res.data.full_name || "",
        phone: res.data.phone || "",
        avatar_url: res.data.avatar_url || "",
      });
      setLoading(false);
    };
    loadProfile();
  }, [router]);

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData(prev => ({ ...prev, [name]: value }));
  };

  const handlePasswordChange = (e) => {
    const { name, value } = e.target;
    setPasswordData(prev => ({ ...prev, [name]: value }));
    if (passwordError) setPasswordError(null);
  };

  const handleProfileSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    try {
      const { error: updateError } = await supabase
        .from("profiles")
        .update({
          full_name: formData.full_name.trim(),
          phone: formData.phone.trim() || null,
          avatar_url: formData.avatar_url.trim() || null,
          updated_at: new Date().toISOString(),
        })
        .eq("id", profile.id);
      if (updateError) throw updateError;
      toast.success("Profile updated");
      // Refresh local profile
      const res = await getCurrentProfile();
      if (res.success) setProfile(res.data);
    } catch (err) {
      console.error(err);
      setError(err.message || "Failed to update profile");
      toast.error("Update failed");
    } finally {
      setSaving(false);
    }
  };

  const handlePasswordSubmit = async (e) => {
    e.preventDefault();
    if (passwordData.newPassword !== passwordData.confirmPassword) {
      setPasswordError("Passwords do not match");
      return;
    }
    if (passwordData.newPassword.length < 8) {
      setPasswordError("Password must be at least 8 characters");
      return;
    }
    setPasswordChanging(true);
    setPasswordError(null);
    try {
      const { error } = await supabase.auth.updateUser({
        password: passwordData.newPassword,
      });
      if (error) throw error;
      toast.success("Password changed successfully");
      setPasswordData({ newPassword: "", confirmPassword: "" });
    } catch (err) {
      console.error(err);
      setPasswordError(err.message || "Failed to change password");
      toast.error("Password change failed");
    } finally {
      setPasswordChanging(false);
    }
  };

  if (loading) {
    return (
      <div className={styles.container}>
        <div className={styles.skeletonCard} />
      </div>
    );
  }

  if (!profile) return null;

  return (
    <div className={styles.container}>
      <div className={styles.header}>
        <h1 className={styles.title}>Profile Settings</h1>
      </div>

      <div className={styles.grid}>
        {/* Left: Profile Info */}
        <div className={styles.card}>
          <div className={styles.avatarSection}>
            <div className={styles.avatar}>
              {formData.avatar_url ? (
                <img src={formData.avatar_url} alt="Avatar" className={styles.avatarImage} />
              ) : (
                <div className={styles.avatarPlaceholder}>
                  {formData.full_name?.charAt(0)?.toUpperCase() || "U"}
                </div>
              )}
            </div>
            <div className={styles.userInfo}>
              <h2>{profile.full_name || "User"}</h2>
              <p className={styles.email}>{profile.email}</p>
              <p className={styles.role}>Role: {profile.role}</p>
              <p className={styles.joined}>
                Joined: {new Date(profile.created_at).toLocaleDateString()}
              </p>
            </div>
          </div>
        </div>

        {/* Right: Edit Form */}
        <div className={styles.card}>
          <h2 className={styles.sectionTitle}>Edit Profile</h2>
          <form onSubmit={handleProfileSubmit} className={styles.form}>
            <div className={styles.field}>
              <label htmlFor="full_name">Full Name</label>
              <input
                type="text"
                id="full_name"
                name="full_name"
                value={formData.full_name}
                onChange={handleChange}
                placeholder="Your full name"
                disabled={saving}
                className={styles.input}
              />
            </div>
            <div className={styles.field}>
              <label htmlFor="phone">Phone Number</label>
              <input
                type="tel"
                id="phone"
                name="phone"
                value={formData.phone}
                onChange={handleChange}
                placeholder="+92 300 1234567"
                disabled={saving}
                className={styles.input}
              />
            </div>
            <div className={styles.field}>
              <label htmlFor="avatar_url">Avatar URL</label>
              <input
                type="url"
                id="avatar_url"
                name="avatar_url"
                value={formData.avatar_url}
                onChange={handleChange}
                placeholder="https://example.com/avatar.jpg"
                disabled={saving}
                className={styles.input}
              />
            </div>
            {error && <div className={styles.errorMsg}>{error}</div>}
            <div className={styles.formActions}>
              <button type="submit" disabled={saving} className={styles.saveBtn}>
                {saving ? "Saving..." : "Save Changes"}
              </button>
            </div>
          </form>
        </div>

        {/* Change Password Card */}
        <div className={styles.card}>
          <h2 className={styles.sectionTitle}>Change Password</h2>
          <form onSubmit={handlePasswordSubmit} className={styles.form}>
            <div className={styles.field}>
              <label htmlFor="newPassword">New Password</label>
              <input
                type="password"
                id="newPassword"
                name="newPassword"
                value={passwordData.newPassword}
                onChange={handlePasswordChange}
                placeholder="At least 8 characters"
                disabled={passwordChanging}
                className={styles.input}
              />
            </div>
            <div className={styles.field}>
              <label htmlFor="confirmPassword">Confirm Password</label>
              <input
                type="password"
                id="confirmPassword"
                name="confirmPassword"
                value={passwordData.confirmPassword}
                onChange={handlePasswordChange}
                placeholder="Confirm new password"
                disabled={passwordChanging}
                className={styles.input}
              />
            </div>
            {passwordError && <div className={styles.errorMsg}>{passwordError}</div>}
            <div className={styles.formActions}>
              <button type="submit" disabled={passwordChanging} className={styles.saveBtn}>
                {passwordChanging ? "Changing..." : "Change Password"}
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}