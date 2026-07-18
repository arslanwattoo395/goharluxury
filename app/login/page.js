"use client";

import { Suspense, useState, useEffect, useRef } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { supabase } from "@/lib/supabase/client";
import { loginUser, getCurrentProfile } from "@/lib/auth/auth-service";
import { useToast } from "@/components/ui/ToastProvider";
import styles from "./LoginPage.module.css";

export default function LoginPage() {
  return (
    <Suspense fallback={null}>
      <LoginForm />
    </Suspense>
  );
}

function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const toast = useToast();

  const redirectTo = searchParams.get("redirect") || "/";

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const emailRef = useRef(null);

  useEffect(() => {
    emailRef.current?.focus();
  }, []);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setLoading(true);

    if (!email.trim() || !password) {
      setError("Please fill in both fields");
      setLoading(false);
      return;
    }

    try {
      // Use auth service for login
      const loginResult = await loginUser(email, password);
      if (!loginResult.success) throw new Error(loginResult.error);

      const user = loginResult.data;
      if (!user) throw new Error("No user data returned");

      let role = "customer";
      let fullName = "";

      // 1. Ensure profile exists (upsert) – direct Supabase call because auth-service doesn't have it yet
      const { error: upsertError } = await supabase.from("profiles").upsert(
        {
          id: user.id,
          email: user.email,
          full_name: user.user_metadata?.full_name || email.trim(),
          phone: user.user_metadata?.phone || null,
          role: "customer",
          created_at: new Date().toISOString(),
        },
        { onConflict: "id" }
      );

      if (upsertError) {
        console.error("Profile upsert error:", JSON.stringify(upsertError, null, 2));
        toast.error("Could not ensure your profile. Please contact support.");
      }

      // 2. Fetch the profile (now guaranteed to exist)
      const profileResult = await getCurrentProfile();
      if (profileResult.success && profileResult.data) {
        role = profileResult.data.role || "customer";
        fullName = profileResult.data.full_name || "";
      } else {
        // Fallback to metadata
        role = "customer";
        fullName = user.user_metadata?.full_name || email.trim();
      }

      toast.success(`Welcome back, ${fullName || email}!`);

      // Role-based redirect
      if (role === "manager" || role === "admin") {
        router.push("/dashboard");
      } else {
        router.push(redirectTo);
      }
    } catch (err) {
      console.error("Login error:", err);
      setError(err.message || "Invalid email or password");
      toast.error("Login failed. Please check your credentials.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className={styles.container}>
      <div className={styles.card}>
        <div className={styles.header}>
          <h1 className={styles.title}>Welcome back</h1>
          <p className={styles.subtitle}>Sign in to continue to Pizza Bank</p>
        </div>

        <form onSubmit={handleSubmit} className={styles.form} noValidate>
          <div className={styles.field}>
            <label htmlFor="email" className={styles.label}>Email address</label>
            <input
              ref={emailRef}
              type="email"
              id="email"
              name="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className={styles.input}
              required
              disabled={loading}
              placeholder="you@example.com"
            />
          </div>

          <div className={styles.field}>
            <label htmlFor="password" className={styles.label}>Password</label>
            <div className={styles.passwordWrapper}>
              <input
                type={showPassword ? "text" : "password"}
                id="password"
                name="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className={styles.input}
                required
                disabled={loading}
                placeholder="••••••••"
              />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                className={styles.toggleBtn}
                aria-label={showPassword ? "Hide password" : "Show password"}
              >
                {showPassword ? "🙈" : "👁️"}
              </button>
            </div>
          </div>

          <div className={styles.options}>
            <label className={styles.checkboxLabel}>
              <input
                type="checkbox"
                checked={rememberMe}
                onChange={(e) => setRememberMe(e.target.checked)}
                disabled={loading}
              />
              <span>Remember me</span>
            </label>
            <button
              type="button"
              onClick={() => router.push(`/reset-password?email=${encodeURIComponent(email)}`)}
              className={styles.forgotBtn}
              disabled={loading}
            >
              Forgot password?
            </button>
          </div>

          {error && <div className={styles.errorMsg}>{error}</div>}

          <button type="submit" className={styles.loginBtn} disabled={loading}>
            {loading ? <span className={styles.spinner} /> : "Sign in"}
          </button>
        </form>

        <div className={styles.footer}>
          <p>Don't have an account? <a href="/register" className={styles.link}>Create one</a></p>
        </div>

        <div className={styles.socialPlaceholder}>
          <p className={styles.socialText}>Or continue with</p>
          <div className={styles.socialButtons}>
            <button className={styles.socialBtn} disabled>Google</button>
          </div>
        </div>
      </div>
    </div>
  );
}