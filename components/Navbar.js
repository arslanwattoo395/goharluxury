"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { motion, AnimatePresence } from "framer-motion";
import { supabase } from "@/lib/supabase/client";
import { useBranchStore } from "@/store/branch-store";
import { useCartStore } from "@/store/cart-store";
import CartIcon from "@/components/CartIcon";
import { 
  Menu, X, User, Search, Gift, ArrowRight, Sparkles 
} from "lucide-react";
import { getNavigationLinks } from "@/lib/auth/get-navigation-role";
import { getCurrentUser, getCurrentProfile, logoutUser } from "@/lib/auth/auth-service";

export default function Navbar() {
  const pathname = usePathname();
  const router = useRouter();

  const { selectedBranch, setBranch } = useBranchStore();
  const cartItems = useCartStore((state) => state.items);

  const [branches, setBranches] = useState([]);
  const [user, setUser] = useState(null);
  const [userRole, setUserRole] = useState(null);
  const [loadingAuth, setLoadingAuth] = useState(true);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);

  // Scroll effect
  useEffect(() => {
    const handleScroll = () => setScrolled(window.scrollY > 40);
    window.addEventListener("scroll", handleScroll);
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  // Close drawer on route change
  useEffect(() => {
    setMobileMenuOpen(false);
  }, [pathname]);

  // Fetch branches from Supabase
  useEffect(() => {
    const fetchBranches = async () => {
      const { data, error } = await supabase
        .from("branches")
        .select("id, name, city")
        .eq("is_active", true)
        .order("name");
      if (!error && data) setBranches(data);
    };
    fetchBranches();
  }, []);

  // Fetch user and role
  useEffect(() => {
    let isMounted = true;
    const loadAuth = async () => {
      const userResult = await getCurrentUser();
      if (isMounted && userResult.success) setUser(userResult.data);
      const profileResult = await getCurrentProfile();
      if (isMounted && profileResult.success && profileResult.data) {
        setUserRole(profileResult.data.role || "customer");
      } else {
        setUserRole("customer");
      }
      if (isMounted) setLoadingAuth(false);
    };
    loadAuth();

    const { data: listener } = supabase.auth.onAuthStateChange(async (_event, session) => {
      if (isMounted) {
        setUser(session?.user || null);
        if (session?.user) {
          const profileResult = await getCurrentProfile();
          if (profileResult.success && profileResult.data) {
            setUserRole(profileResult.data.role || "customer");
          } else {
            setUserRole("customer");
          }
        } else {
          setUserRole(null);
        }
        setLoadingAuth(false);
      }
    });

    return () => {
      isMounted = false;
      listener?.subscription.unsubscribe();
    };
  }, []);

  const handleLogout = async () => {
    await logoutUser();
    router.push("/");
  };

  const isActive = (path) => {
    if (path === "/orders" && (pathname === "/orders" || pathname.startsWith("/order/"))) {
      return true;
    }
    return pathname === path;
  };

  // Role‑based links (Home, Menu, Dashboard) – exclude "Cart"
  const roleLinks = getNavigationLinks(userRole || "customer");
  const navLinks = roleLinks.filter(link => link.label !== "Cart");

  // Custom static links
  const staticLinks = [
    { href: "/deals", label: "Deals", icon: Gift },
    { href: "/search", label: "Search", icon: Search },
    { href: "/orders", label: "Track Order", icon: null },
  ];
  const allNavLinks = [...navLinks, ...staticLinks];

  // Helper to navigate (for menu items)
  const handleNavigate = (href) => {
    router.push(href);
    setMobileMenuOpen(false);
  };

  return (
    <>
      <header className="fixed top-0 left-0 w-full z-50 flex justify-center px-4 sm:px-6 transition-all duration-500 py-5 sm:py-7 pointer-events-none">
        <motion.div
          animate={{
            width: scrolled ? "100%" : "fit-content",
            maxWidth: scrolled ? "1400px" : "1280px",
            paddingLeft: scrolled ? "28px" : "24px",
            paddingRight: scrolled ? "28px" : "24px",
          }}
          transition={{ type: "spring", stiffness: 120, damping: 18 }}
          className={`w-full pointer-events-auto flex items-center justify-between rounded-full border-[0.5px] border-white/10 bg-black/40 backdrop-blur-xl text-white transition-shadow duration-300 shadow-2xl overflow-hidden ${
            scrolled ? "py-3 md:py-3.5 shadow-orange-950/20" : "py-4 md:py-5"
          }`}
        >
          {/* Logo - always visible, now larger */}
          <button
            onClick={() => handleNavigate("/")}
            className="flex items-center gap-3 group cursor-pointer focus:outline-none flex-shrink-0"
          >
            <div className="relative flex items-center justify-center">
              <img
                src="/logo.png"
                alt="Pizza Bank"
                className="h-11 w-auto sm:h-14 object-contain transition-transform duration-500 group-hover:scale-105"
              />
              <motion.div
                animate={{ rotate: 360 }}
                transition={{ repeat: Infinity, duration: 15, ease: "linear" }}
                className="absolute -inset-1.5 rounded-full border border-dashed border-white/20 pointer-events-none"
              />
            </div>
            <div className="flex flex-col items-start leading-none text-left">
              <span className="font-sans font-bold tracking-tight text-sm sm:text-base bg-gradient-to-r from-white via-zinc-100 to-zinc-400 bg-clip-text text-transparent">
                PIZZA <span className="text-orange-500 font-extrabold font-mono text-[10px] sm:text-[11px] tracking-widest pl-0.5">BANK</span>
              </span>
            </div>
          </button>

          {/* Desktop Navigation - larger buttons */}
          <nav className="hidden md:flex items-center gap-1 lg:gap-1.5 bg-black/20 border border-white/20 rounded-full p-1.5 flex-shrink">
            {allNavLinks.map((link) => {
              const active = isActive(link.href);
              return (
                <button
                  key={link.href}
                  onClick={() => handleNavigate(link.href)}
                  className={`relative px-3 lg:px-5 py-2 text-sm font-medium tracking-wide rounded-full transition-colors duration-300 select-none cursor-pointer focus:outline-none whitespace-nowrap ${
                    active ? "text-white" : "text-orange-500 hover:text-zinc-100"
                  }`}
                >
                  {active && (
                    <motion.div
                      layoutId="activePill"
                      transition={{ type: "spring", stiffness: 180, damping: 18 }}
                      className="absolute inset-0 bg-gradient-to-r from-orange-500/10 to-amber-500/15 border-b-2 border-orange-500 rounded-full z-0"
                    />
                  )}
                  <span className="relative z-10">{link.label}</span>
                </button>
              );
            })}
          </nav>

          {/* Right side controls - larger spacing */}
          <div className="flex items-center gap-2 sm:gap-3 lg:gap-4 flex-nowrap">
            {/* Branch Selector - desktop only, bigger */}
            <div className="hidden lg:flex items-center gap-2 px-3 py-2 rounded-full border border-white/10 hover:border-orange-500/30 bg-black/10 text-xs font-mono font-medium tracking-wider text-orange-300 transition-all duration-300 hover:bg-orange-500/10 flex-shrink-0">
              <span>📍</span>
              <select
                value={selectedBranch?.id || ""}
                onChange={(e) => {
                  const branch = branches.find(b => b.id === e.target.value);
                  if (branch) setBranch(branch);
                }}
                className="bg-transparent outline-none cursor-pointer text-orange-300 max-w-[120px] lg:max-w-[150px] truncate text-xs lg:text-sm"
              >
                <option value="" className="text-black">Branch</option>
                {branches.map(b => (
                  <option key={b.id} value={b.id} className="text-black">
                    {b.name} – {b.city}
                  </option>
                ))}
              </select>
            </div>

            {/* Cart Icon - already uses its own styling, will scale via parent gap */}
            <CartIcon />

            {/* Quick Order Action - larger */}
            <button
              onClick={() => handleNavigate("/menu")}
              className="relative hidden md:flex items-center gap-1.5 px-4 lg:px-5 py-2 lg:py-2.5 rounded-full font-bold text-xs lg:text-sm tracking-wide bg-orange-500 hover:bg-orange-600 text-white shadow-lg shadow-orange-950/20 transition-transform hover:scale-105 active:scale-95 duration-200 cursor-pointer flex-shrink-0 whitespace-nowrap"
            >
              <span>ORDER_NOW</span>
              <ArrowRight className="w-3.5 h-3.5 lg:w-4 lg:h-4" />
            </button>

            {/* Auth Button - larger */}
            {!loadingAuth && (
              <>
                {user ? (
                  <button
                    onClick={handleLogout}
                    className="flex items-center gap-2 px-4 py-2 rounded-full border border-white/10 bg-black/20 text-sm text-orange-500 hover:text-white hover:border-white/20 transition-all flex-shrink-0"
                  >
                    <User className="w-4 h-4" />
                    <span className="hidden sm:inline">Logout</span>
                  </button>
                ) : (
                  <Link
                    href="/login"
                    className="flex items-center gap-2 px-4 py-2 rounded-full border border-white/10 bg-black/20 text-sm text-zinc-200 hover:text-white hover:border-white/60 transition-all flex-shrink-0"
                  >
                    <User className="w-4 h-4" />
                    <span className="hidden sm:inline">Login</span>
                  </Link>
                )}
              </>
            )}

            {/* Mobile menu toggle - slightly larger hit area */}
            <button
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              className="md:hidden flex items-center justify-center p-2.5 rounded-full border border-white/5 bg-white/5 transition-colors duration-200 text-zinc-200 hover:text-white cursor-pointer flex-shrink-0"
            >
              {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </motion.div>

        {/* Mobile Drawer - adjusted top position to match taller header */}
        <AnimatePresence>
          {mobileMenuOpen && (
            <motion.div
              initial={{ opacity: 0, y: -20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -20 }}
              className="absolute top-[92px] sm:top-[104px] left-4 right-4 border border-white/10 rounded-3xl bg-zinc-950/95 backdrop-blur-3xl p-6 flex flex-col gap-4 text-white shadow-2xl md:hidden z-40 pointer-events-auto"
            >
              <div className="flex flex-col gap-1.5">
                {allNavLinks.map((link) => (
                  <button
                    key={link.href}
                    onClick={() => handleNavigate(link.href)}
                    className={`flex items-center justify-between px-4 py-3 rounded-xl border border-white/5 text-sm font-medium tracking-wide transition-all ${
                      isActive(link.href)
                        ? "bg-gradient-to-r from-orange-500/20 to-amber-500/20 text-orange-400 border-orange-500/30"
                        : "bg-white/5 hover:bg-white/10 text-zinc-300"
                    }`}
                  >
                    <span>{link.label}</span>
                    <ArrowRight className="w-4 h-4 opacity-50" />
                  </button>
                ))}
                {/* Mobile Branch Selector */}
                <div className="px-4 py-3 rounded-xl bg-white/5 border border-white/5">
                  <label className="block text-[10px] font-mono text-zinc-400 mb-1">📍 BRANCH</label>
                  <select
                    value={selectedBranch?.id || ""}
                    onChange={(e) => {
                      const branch = branches.find(b => b.id === e.target.value);
                      if (branch) setBranch(branch);
                      setMobileMenuOpen(false);
                    }}
                    className="w-full bg-transparent outline-none text-sm text-white"
                  >
                    <option value="" className="text-black">Select branch</option>
                    {branches.map(b => (
                      <option key={b.id} value={b.id} className="text-black">
                        {b.name} – {b.city}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
              <div className="h-px bg-white/10 my-1" />
              {!user && (
                <Link
                  href="/login"
                  onClick={() => setMobileMenuOpen(false)}
                  className="w-full flex items-center justify-center gap-2 py-3 rounded-xl font-bold text-xs tracking-wider border border-white/20 bg-white/5 text-white"
                >
                  Login / Register
                </Link>
              )}
            </motion.div>
          )}
        </AnimatePresence>
      </header>

      {/* Spacer - increased to prevent content from hiding under larger navbar */}
      <div className="h-28 md:h-32" aria-hidden="true" />
    </>
  );
}