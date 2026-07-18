/**
 * Returns the visible navigation links based on the user's role.
 * Pure function – no side effects, no Supabase calls.
 *
 * @param {string} role - User role: 'customer', 'manager', or 'admin'
 * @returns {Array<{href: string, label: string}>} Array of navigation link objects
 *
 * @example
 * const links = getNavigationLinks('customer');
 * // returns: [{ href: '/', label: 'Home' }, { href: '/menu', label: 'Menu' }, { href: '/cart', label: 'Cart' }]
 *
 * @example
 * const links = getNavigationLinks('manager');
 * // returns: [... customer links, { href: '/dashboard', label: 'Dashboard' }]
 */
export function getNavigationLinks(role) {
  // Base links for all authenticated (and unauthenticated) users
  const baseLinks = [
    { href: "/", label: "Home" },
    { href: "/menu", label: "Menu" },
    { href: "/cart", label: "Cart" },
  ];

  // Only managers and admins see the dashboard
  if (role === "manager" || role === "admin") {
    return [...baseLinks, { href: "/dashboard", label: "Dashboard" }];
  }

  // For 'customer' or any other unrecognised role, return only base links
  return baseLinks;
}