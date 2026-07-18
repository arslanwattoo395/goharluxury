// src/app/dashboard/users/page.js
"use client";

import { useState, useEffect, useCallback } from "react";
import { useRouter } from "next/navigation";
import { supabase } from "@/lib/supabase/client";
import { getCurrentProfile } from "@/lib/auth/auth-service";
import UserEditorModal from "@/components/admin/UserEditorModal";
import styles from "./UsersPage.module.css";

export default function UsersPage() {
  const router = useRouter();
  const [profile, setProfile] = useState(null);
  const [users, setUsers] = useState([]);
  const [totalCount, setTotalCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [searchTerm, setSearchTerm] = useState("");
  const [roleFilter, setRoleFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");
  const [sortBy, setSortBy] = useState("newest");
  const [currentPage, setCurrentPage] = useState(1);
  const [selectedUser, setSelectedUser] = useState(null);
  const [showModal, setShowModal] = useState(false);
  const pageSize = 10;

  // Check admin role
  useEffect(() => {
    const checkAdmin = async () => {
      const res = await getCurrentProfile();
      if (!res.success || !res.data) {
        router.push("/login?redirect=/dashboard/users");
        return;
      }
      if (res.data.role !== "admin") {
        router.push("/");
        return;
      }
      setProfile(res.data);
    };
    checkAdmin();
  }, [router]);

  const fetchUsers = useCallback(async () => {
    if (!profile) return;
    setLoading(true);
    setError(null);
    try {
      let query = supabase.from("profiles").select("*", { count: "exact" });

      if (searchTerm) {
        query = query.or(`full_name.ilike.%${searchTerm}%,email.ilike.%${searchTerm}%`);
      }
      if (roleFilter !== "all") {
        query = query.eq("role", roleFilter);
      }
      if (statusFilter === "active") {
        query = query.eq("is_active", true);
      } else if (statusFilter === "inactive") {
        query = query.eq("is_active", false);
      }

      switch (sortBy) {
        case "name_asc":
          query = query.order("full_name", { ascending: true });
          break;
        case "name_desc":
          query = query.order("full_name", { ascending: false });
          break;
        case "email_asc":
          query = query.order("email", { ascending: true });
          break;
        case "email_desc":
          query = query.order("email", { ascending: false });
          break;
        case "oldest":
          query = query.order("created_at", { ascending: true });
          break;
        default:
          query = query.order("created_at", { ascending: false });
      }

      const from = (currentPage - 1) * pageSize;
      const to = from + pageSize - 1;
      const { data, error, count } = await query.range(from, to);
      if (error) throw error;
      setUsers(data || []);
      setTotalCount(count || 0);
    } catch (err) {
      console.error(err);
      setError(err.message || "Failed to load users.");
    } finally {
      setLoading(false);
    }
  }, [profile, searchTerm, roleFilter, statusFilter, sortBy, currentPage, pageSize]);

  useEffect(() => {
    if (profile) fetchUsers();
  }, [fetchUsers, profile]);

  // Reset page when filters change
  useEffect(() => {
    setCurrentPage(1);
  }, [searchTerm, roleFilter, statusFilter, sortBy]);

  const handleRoleChange = async (userId, newRole) => {
    const { error } = await supabase
      .from("profiles")
      .update({ role: newRole, updated_at: new Date().toISOString() })
      .eq("id", userId);
    if (error) alert("Failed to update role");
    else fetchUsers();
  };

  const handleStatusToggle = async (user) => {
    const newStatus = !user.is_active;
    const { error } = await supabase
      .from("profiles")
      .update({ is_active: newStatus, updated_at: new Date().toISOString() })
      .eq("id", user.id);
    if (error) alert("Failed to update status");
    else fetchUsers();
  };

  const handleEdit = (user) => {
    setSelectedUser(user);
    setShowModal(true);
  };

  const handleCreate = () => {
    setSelectedUser(null);
    setShowModal(true);
  };

  const formatDate = (date) => new Date(date).toLocaleDateString();

  if (!profile) return null;

  return (
    <div className={styles.container}>
      <div className={styles.header}>
        <h1 className={styles.title}>Users Management</h1>
      </div>

      <div className={styles.filtersBar}>
        <div className={styles.searchWrapper}>
          <input
            type="text"
            placeholder="Search by name or email..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className={styles.searchInput}
          />
        </div>
        <select
          value={roleFilter}
          onChange={(e) => setRoleFilter(e.target.value)}
          className={styles.filterSelect}
        >
          <option value="all">All Roles</option>
          <option value="admin">Admin</option>
          <option value="manager">Manager</option>
          <option value="customer">Customer</option>
        </select>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className={styles.filterSelect}
        >
          <option value="all">All Status</option>
          <option value="active">Active</option>
          <option value="inactive">Inactive</option>
        </select>
        <select
          value={sortBy}
          onChange={(e) => setSortBy(e.target.value)}
          className={styles.filterSelect}
        >
          <option value="newest">Newest</option>
          <option value="oldest">Oldest</option>
          <option value="name_asc">Name A-Z</option>
          <option value="name_desc">Name Z-A</option>
          <option value="email_asc">Email A-Z</option>
          <option value="email_desc">Email Z-A</option>
        </select>
        <button onClick={fetchUsers} className={styles.refreshBtn}>Refresh</button>
      </div>

      {loading ? (
        <div className={styles.skeletonWrapper}>
          {[...Array(pageSize)].map((_, i) => (
            <div key={i} className={styles.skeletonRow} />
          ))}
        </div>
      ) : error ? (
        <div className={styles.errorState}>
          <p>{error}</p>
          <button onClick={fetchUsers} className={styles.retryBtn}>Retry</button>
        </div>
      ) : users.length === 0 ? (
        <div className={styles.emptyState}>No users found.</div>
      ) : (
        <>
          <div className={styles.tableWrapper}>
            <table className={styles.table}>
              <thead>
                <tr>
                  <th>Avatar</th>
                  <th>Name</th>
                  <th>Email</th>
                  <th>Role</th>
                  <th>Status</th>
                  <th>Created</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {users.map((user) => (
                  <tr key={user.id} className={styles.row}>
                    <td className={styles.avatarCell}>
                      <div className={styles.avatar}>
                        {user.full_name?.charAt(0)?.toUpperCase() || "U"}
                      </div>
                    </td>
                    <td>{user.full_name || "—"}</td>
                    <td>{user.email}</td>
                    <td>
                      <select
                        value={user.role}
                        onChange={(e) => handleRoleChange(user.id, e.target.value)}
                        className={styles.roleSelect}
                      >
                        <option value="customer">Customer</option>
                        <option value="manager">Manager</option>
                        <option value="admin">Admin</option>
                      </select>
                    </td>
                    <td>
                      <button
                        onClick={() => handleStatusToggle(user)}
                        className={`${styles.statusBtn} ${user.is_active ? styles.activeBtn : styles.inactiveBtn}`}
                      >
                        {user.is_active ? "Active" : "Inactive"}
                      </button>
                    </td>
                    <td>{formatDate(user.created_at)}</td>
                    <td className={styles.actionsCell}>
                      <button onClick={() => handleEdit(user)} className={styles.actionBtn} title="Edit">✏️</button>
                      <button onClick={() => handleStatusToggle(user)} className={styles.actionBtn} title={user.is_active ? "Deactivate" : "Activate"}>
                        {user.is_active ? "🔴" : "🟢"}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {Math.ceil(totalCount / pageSize) > 1 && (
            <div className={styles.pagination}>
              <button
                onClick={() => setCurrentPage(p => Math.max(1, p - 1))}
                disabled={currentPage === 1}
                className={styles.pageBtn}
              >
                Previous
              </button>
              <span className={styles.pageInfo}>Page {currentPage} of {Math.ceil(totalCount / pageSize)}</span>
              <button
                onClick={() => setCurrentPage(p => Math.min(Math.ceil(totalCount / pageSize), p + 1))}
                disabled={currentPage === Math.ceil(totalCount / pageSize)}
                className={styles.pageBtn}
              >
                Next
              </button>
            </div>
          )}
        </>
      )}

      {showModal && (
        <UserEditorModal
          user={selectedUser}
          onClose={() => setShowModal(false)}
          onSave={() => {
            setShowModal(false);
            fetchUsers();
          }}
        />
      )}
    </div>
  );
}