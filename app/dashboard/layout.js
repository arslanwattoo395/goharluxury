// src/app/dashboard/layout.js
"use client";

import { useEffect, useState } from "react";
import { useRouter, usePathname } from "next/navigation";
import Link from "next/link";
import { getCurrentUser, getCurrentProfile, logoutUser } from "@/lib/auth/auth-service";
import styles from "./DashboardLayout.module.css";

export default function DashboardLayout({ children }) {
  const router = useRouter();
  const pathname = usePathname();
  const [loading, setLoading] = useState(true);
  const [profile, setProfile] = useState(null);
  const [sidebarOpen, setSidebarOpen] = useState(false);

  useEffect(() => {
    const checkAuth = async () => {
      const userRes = await getCurrentUser();
      if (!userRes.success || !userRes.data) {
        router.push("/login?redirect=/dashboard");
        return;
      }
      const profileRes = await getCurrentProfile();
      if (!profileRes.success || !profileRes.data) {
        router.push("/login?redirect=/dashboard");
        return;
      }
      const role = profileRes.data.role;
      if (role !== "manager" && role !== "admin") {
        router.push("/");
        return;
      }
      setProfile(profileRes.data);
      setLoading(false);
    };
    checkAuth();
  }, [router]);

  const handleLogout = async () => {
    await logoutUser();
    router.push("/login");
  };

  const toggleSidebar = () => setSidebarOpen(!sidebarOpen);

  if (loading) {
    return <div className={styles.loading}>Loading dashboard...</div>;
  }

  const isAdmin = profile?.role === "admin";


  return (
    <div className={styles.dashboard}>
      {sidebarOpen && <div className={styles.backdrop} onClick={toggleSidebar} />}

      <aside className={`${styles.sidebar} ${sidebarOpen ? styles.sidebarOpen : ""}`}>
        <div className={styles.sidebarHeader}>
          <Link href="/dashboard" className={styles.logo}>Pizza Bank</Link>
          <button className={styles.closeSidebar} onClick={toggleSidebar}>✕</button>
        </div>
        <nav className={styles.nav}>
          {/* Existing items */}
          <NavItem href="/dashboard" active={pathname === "/dashboard"}>
            📊 Dashboard
          </NavItem>
          <NavItem href="/dashboard/orders" active={pathname.startsWith("/dashboard/orders")}>
            🍕 Orders
          </NavItem>
          <NavItem href="/dashboard/products" active={pathname.startsWith("/dashboard/products")}>
            📦 Products
          </NavItem>

          {/* Admin only items  */}
          {isAdmin && (
          <NavItem href="/dashboard/deals" active={pathname.startsWith("/dashboard/deals")}>
            🎁 Deals
          </NavItem>
          )}



          <NavItem href="/dashboard/categories" active={pathname.startsWith("/dashboard/categories")}>
            🏷️ Categories
          </NavItem>
          
          {/* Admin only items  */}
          {isAdmin && (
            <NavItem href="/dashboard/branches" active={pathname.startsWith("/dashboard/branches")}>
              🏢 Branches
            </NavItem>
          )}

          {/* Admin only items  */}
          {isAdmin && (
            <NavItem href="/dashboard/users" active={pathname.startsWith("/dashboard/users")}>
              👥 Users
            </NavItem>
          )}

          <NavItem href="/dashboard/profile" active={pathname.startsWith("/dashboard/profile")}>
            👤 Profile
          </NavItem>

          {/* Admin only items  */}
          {isAdmin && (
            <NavItem href="/dashboard/reviews" active={pathname.startsWith("/dashboard/reviews")}>
              ⭐ Reviews
            </NavItem>
          )}

          {/* Admin only items  */}
          {isAdmin && (
          <NavItem href="/dashboard/marketing" active={pathname.startsWith("/dashboard/marketing")}>
            📈 Marketing
          </NavItem>
          )}

          <NavItem href="/dashboard/delivery" active={pathname.startsWith("/dashboard/delivery")}>
            🚚 Delivery
          </NavItem>

          {/* Admin only items */}
          {isAdmin && (
            <NavItem href="/dashboard/analytics" active={pathname.startsWith("/dashboard/analytics")}>
              📈 Analytics
            </NavItem>
          )}
          {isAdmin && (
            <NavItem href="/dashboard/settings" active={pathname.startsWith("/dashboard/settings")}>
              ⚙️ Settings
            </NavItem>
          )}
        </nav>
        <div className={styles.sidebarFooter}>
          <button onClick={handleLogout} className={styles.logoutBtn}>🚪 Logout</button>
        </div>
      </aside>

      <div className={styles.main}>
        <header className={styles.header}>
          <button className={styles.hamburger} onClick={toggleSidebar}>☰</button>
          <div className={styles.userInfo}>
            <span className={styles.userName}>{profile?.full_name || "Admin"}</span>
            <span className={styles.userRole}>{profile?.role}</span>
          </div>
        </header>
        <main className={styles.content}>{children}</main>
      </div>
    </div>
  );
}

function NavItem({ href, active, children }) {
  return (
    <Link href={href} className={`${styles.navItem} ${active ? styles.active : ""}`}>
      {children}
    </Link>
  );
}