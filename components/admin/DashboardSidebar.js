// src/components/admin/DashboardSidebar.js
"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  LayoutDashboard,
  ClipboardList,
  Package,
  Tags,
  Building,
  BarChart3,
  Settings,
  LogOut,
  Menu,
  X,
} from "lucide-react";
import { logoutUser } from "@/lib/auth/auth-service";
import styles from "./DashboardSidebar.module.css";

const menuItems = [
  { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard, roles: ["manager", "admin"] },
  { href: "/dashboard/orders", label: "Orders", icon: ClipboardList, roles: ["manager", "admin"] },
  { href: "/dashboard/products", label: "Products", icon: Package, roles: ["manager", "admin"] },
  { href: "/dashboard/categories", label: "Categories", icon: Tags, roles: ["manager", "admin"] },
  { href: "/dashboard/branches", label: "Branches", icon: Building, roles: ["manager", "admin"] },
  { href: "/dashboard/analytics", label: "Analytics", icon: BarChart3, roles: ["admin"] },
  { href: "/dashboard/settings", label: "Settings", icon: Settings, roles: ["admin"] },
  { href: "/dashboard/deals", label: "Deals", icon: Gift, roles: ["admin", "manager"] },
];
console.log("DashboardSidebar role prop:", role);
export default function DashboardSidebar({ role, collapsed = false, onToggleCollapse }) {
  const pathname = usePathname();
  const router = useRouter();
  const [mobileOpen, setMobileOpen] = useState(false);

  // Filter menu items by role
  const visibleItems = menuItems.filter(item => item.roles.includes(role));

  // Close mobile drawer on route change
  useEffect(() => {
    setMobileOpen(false);
  }, [pathname]);

  const handleLogout = async () => {
    await logoutUser();
    router.push("/login");
  };

  const toggleMobile = () => setMobileOpen(!mobileOpen);
  const closeMobile = () => setMobileOpen(false);

  return (
    <>
      {/* Mobile hamburger button */}
      <button className={styles.menuButton} onClick={toggleMobile} aria-label="Open menu">
        <Menu size={24} />
      </button>

      {/* Mobile drawer backdrop */}
      {mobileOpen && <div className={styles.backdrop} onClick={closeMobile} />}

      {/* Sidebar container */}
      <aside
        className={`${styles.sidebar} ${collapsed ? styles.collapsed : ""} ${
          mobileOpen ? styles.mobileOpen : ""
        }`}
      >
        <div className={styles.header}>
          <Link href="/dashboard" className={styles.logo}>
            {collapsed ? "PB" : "Pizza Bank"}
          </Link>
          <button
            className={styles.collapseBtn}
            onClick={onToggleCollapse}
            aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
          >
            {collapsed ? "→" : "←"}
          </button>
          <button className={styles.closeMobile} onClick={closeMobile} aria-label="Close menu">
            <X size={20} />
          </button>
        </div>

        <nav className={styles.nav}>
          {visibleItems.map((item) => {
            const Icon = item.icon;
            const isActive = pathname === item.href || pathname.startsWith(`${item.href}/`);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`${styles.navItem} ${isActive ? styles.active : ""}`}
                aria-current={isActive ? "page" : undefined}
              >
                <Icon size={20} />
                <span className={styles.label}>{item.label}</span>
              </Link>
            );
          })}
        </nav>

        <div className={styles.footer}>
          <button onClick={handleLogout} className={styles.logoutBtn}>
            <LogOut size={20} />
            <span className={styles.label}>Logout</span>
          </button>
        </div>
      </aside>
    </>
  );
}