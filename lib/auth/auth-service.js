/**
 * Centralised Authentication Service for Pizza Bank
 * All authentication operations go through this service.
 * No page should import `supabase` directly for auth.
 */

import { supabase } from "@/lib/supabase/client";

/**
 * Register a new customer account.
 * @param {Object} params
 * @param {string} params.fullName
 * @param {string} params.email
 * @param {string} params.phone
 * @param {string} params.password
 * @returns {Promise<{success: boolean, data?: any, error?: string}>}
 */
export async function registerUser({ fullName, email, phone, password }) {
  try {
    // 1. Create auth user
    const { data: authData, error: signUpError } = await supabase.auth.signUp({
      email,
      password,
      options: {
        data: { full_name: fullName, phone },
      },
    });

    if (signUpError) throw signUpError;

    const userId = authData.user?.id;
    if (!userId) throw new Error("User ID not returned");

    // 2. Create profile row
    const { error: profileError } = await supabase.from("profiles").insert({
      id: userId,
      email,
      full_name: fullName,
      phone,
      role: "customer",
      created_at: new Date().toISOString(),
    });

    if (profileError) throw profileError;

    return { success: true, data: authData.user };
  } catch (err) {
    console.error("registerUser error:", err);
    let errorMsg = err.message;
    if (errorMsg.includes("User already registered")) errorMsg = "Email already exists";
    if (errorMsg.includes("Password should be at least 6 characters")) errorMsg = "Password too weak";
    return { success: false, error: errorMsg };
  }
}

/**
 * Login an existing user.
 * @param {string} email
 * @param {string} password
 * @returns {Promise<{success: boolean, data?: any, error?: string}>}
 */
export async function loginUser(email, password) {
  try {
    const { data, error } = await supabase.auth.signInWithPassword({
      email: email.trim(),
      password,
    });
    if (error) throw error;
    return { success: true, data: data.user };
  } catch (err) {
    console.error("loginUser error:", err);
    return { success: false, error: err.message || "Invalid email or password" };
  }
}

/**
 * Logout the current user.
 * @returns {Promise<{success: boolean, error?: string}>}
 */
export async function logoutUser() {
  try {
    const { error } = await supabase.auth.signOut();
    if (error) throw error;
    return { success: true };
  } catch (err) {
    console.error("logoutUser error:", err);
    return { success: false, error: err.message };
  }
}

/**
 * Get the currently authenticated user (auth user, not profile).
 * @returns {Promise<{success: boolean, data?: {id: string, email: string}, error?: string}>}
 */
export async function getCurrentUser() {
  try {
    const { data: { user }, error } = await supabase.auth.getUser();
    if (error) throw error;
    return { success: true, data: user ? { id: user.id, email: user.email } : null };
  } catch (err) {
    // Only log real errors, not "Auth session missing"
    if (!err.message?.includes("Auth session missing")) {
      console.error("getCurrentUser error:", err);
    }
    return { success: true, data: null }; // treat missing session as success with null data
  }
}

/**
 * Get the full profile of the currently authenticated user.
 * @returns {Promise<{success: boolean, data?: {id: string, full_name: string, email: string, role: string}, error?: string}>}
 */
export async function getCurrentProfile() {
  try {
    const userResult = await getCurrentUser();
    if (!userResult.success || !userResult.data) {
      return { success: true, data: null };
    }
    const { data: profile, error: profileError } = await supabase
      .from("profiles")
      .select("id, full_name, email, role")
      .eq("id", userResult.data.id)
      .single();
    if (profileError) throw profileError;
    return { success: true, data: profile };
  } catch (err) {
    // Only log real errors
    if (!err.message?.includes("Auth session missing")) {
      console.error("getCurrentProfile error:", err);
    }
    return { success: true, data: null };
  }
}

/**
 * Send a password reset email.
 * @param {string} email
 * @returns {Promise<{success: boolean, error?: string}>}
 */
export async function resetPassword(email) {
  try {
    const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), {
      redirectTo: `${window.location.origin}/reset-password`,
    });
    if (error) throw error;
    return { success: true };
  } catch (err) {
    console.error("resetPassword error:", err);
    return { success: false, error: err.message };
  }
}