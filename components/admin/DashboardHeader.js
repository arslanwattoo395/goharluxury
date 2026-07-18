// src/components/admin/DashboardHeader.js
"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { logoutUser } from "@/lib/auth/auth-service";
import { Bell, Search, LogOut, Menu } from "lucide-react";
import styles from "./DashboardHeader.module.css";

export default function DashboardHeader({ user, role, pageTitle, onMenuClick }) {
  const router = useRouter();
  const [showUserMenu, setShowUserMenu] = useState(false);

  const handleLogout = async () => {
    await logoutUser();
    router.push("/login");
  };

  const toggleUserMenu = () => setShowUserMenu(!showUserMenu);

  // Get user's display name or email
  const displayName = user?.full_name || user?.email || "Admin";
  const userEmail = user?.email || "";

  return (
    <header className={styles.header}>
      <div className={styles.left}>
        <button
          className={styles.menuBtn}
          onClick={onMenuClick}
          aria-label="Toggle sidebar"
        >
          <Menu size={20} />
        </button>
        <h1 className={styles.pageTitle}>{pageTitle}</h1>
      </div>

      <div className={styles.right}>
        <button className={styles.iconBtn} aria-label="Search">
          <Search size={18} />
        </button>
        <button className={styles.iconBtn} aria-label="Notifications">
          <Bell size={18} />
        </button>

        <div className={styles.userMenu}>
          <button
            className={styles.userBtn}
            onClick={toggleUserMenu}
            aria-expanded={showUserMenu}
            aria-haspopup="true"
          >
            <div className={styles.avatar}>
              {displayName.charAt(0).toUpperCase()}
            </div>
            <div className={styles.userInfo}>
              <span className={styles.userName}>{displayName}</span>
              <span className={styles.userRole}>{role}</span>
            </div>
          </button>
          {showUserMenu && (
            <div className={styles.dropdown}>
              <div className={styles.dropdownItem}>{userEmail}</div>
              <button onClick={handleLogout} className={styles.logoutBtn}>
                <LogOut size={16} /> Logout
              </button>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}