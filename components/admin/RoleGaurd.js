// src/components/admin/RoleGuard.js
import { memo } from "react";

/**
 * RoleGuard component – conditionally renders children based on user role.
 *
 * @param {Object} props
 * @param {string[]} props.allowedRoles - Array of roles that are allowed to view children (e.g., ['admin', 'manager']).
 * @param {string} props.userRole - The current user's role (e.g., 'customer', 'manager', 'admin').
 * @param {React.ReactNode} props.children - Content to render if role is allowed.
 * @param {React.ReactNode} [props.fallback=null] - Optional fallback content when role is not allowed.
 * @returns {React.ReactNode} Rendered children or fallback.
 *
 * @example
 * <RoleGuard allowedRoles={['admin']} userRole={userRole}>
 *   <AdminPanel />
 * </RoleGuard>
 *
 * @example
 * <RoleGuard allowedRoles={['manager', 'admin']} userRole={userRole} fallback={<div>Access denied</div>}>
 *   <ManagerDashboard />
 * </RoleGuard>
 */
const RoleGuard = memo(({ allowedRoles, userRole, children, fallback = null }) => {
  if (!allowedRoles || allowedRoles.length === 0) {
    // If no allowedRoles specified, deny access (safe default)
    return fallback;
  }

  const isAllowed = allowedRoles.includes(userRole);
  return isAllowed ? children : fallback;
});

RoleGuard.displayName = "RoleGuard";

export default RoleGuard;