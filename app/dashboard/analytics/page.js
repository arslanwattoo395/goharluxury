// src/app/dashboard/analytics/page.js
"use client";

import { useState, useEffect, useCallback } from "react";
import { useRouter } from "next/navigation";
import { supabase } from "@/lib/supabase/client";
import { getCurrentProfile } from "@/lib/auth/auth-service";
import styles from "./AnalyticsPage.module.css";

export default function AnalyticsPage() {
  const router = useRouter();
  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [stats, setStats] = useState({
    totalRevenue: 0,
    ordersToday: 0,
    ordersThisMonth: 0,
    avgOrderValue: 0,
    topProduct: { name: "", count: 0 },
    topBranch: { name: "", count: 0 },
  });
  const [ordersByDay, setOrdersByDay] = useState([]); // { date, count, revenue }
  const [ordersByBranch, setOrdersByBranch] = useState([]); // { branch_name, count }
  const [topProducts, setTopProducts] = useState([]);
  const [topCategories, setTopCategories] = useState([]);

  // Helper to format currency
  const formatCurrency = (amount) => `PKR ${amount?.toLocaleString() || 0}`;

  // Helper to get last 30 days (including today)
  const getLast30Days = () => {
    const dates = [];
    for (let i = 29; i >= 0; i--) {
      const d = new Date();
      d.setDate(d.getDate() - i);
      dates.push(d.toISOString().split("T")[0]);
    }
    return dates;
  };

  // Fetch analytics data
  const fetchAnalytics = useCallback(async () => {
    if (!profile) return;
    setLoading(true);
    setError(null);
    try {
      const todayStart = new Date().toISOString().split("T")[0];
      const monthStart = new Date();
      monthStart.setDate(1);
      const monthStartStr = monthStart.toISOString().split("T")[0];
      const thirtyDaysAgo = new Date();
      thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 29);
      const thirtyDaysAgoStr = thirtyDaysAgo.toISOString().split("T")[0];

      // Build base query for orders
      let ordersQuery = supabase.from("orders").select("*");
      if (profile.role === "manager" && profile.branch_id) {
        ordersQuery = ordersQuery.eq("branch_id", profile.branch_id);
      }

      // 1. Stats: total revenue, orders today, orders this month, avg order value
      const { data: allOrders, error: ordersError } = await ordersQuery;
      if (ordersError) throw ordersError;

      const totalRevenue = allOrders.reduce((sum, o) => sum + (o.total || 0), 0);
      const ordersToday = allOrders.filter(o => o.created_at?.startsWith(todayStart)).length;
      const ordersThisMonth = allOrders.filter(o => o.created_at?.startsWith(monthStartStr)).length;
      const avgOrderValue = allOrders.length ? totalRevenue / allOrders.length : 0;

      // Top product: aggregate from order_items (only delivered orders for meaningful ranking)
      let orderItemsQuery = supabase
        .from("order_items")
        .select(`
          product_id,
          quantity,
          orders!inner (id, status)
        `);
      if (profile.role === "manager" && profile.branch_id) {
        orderItemsQuery = orderItemsQuery.eq("orders.branch_id", profile.branch_id);
      }
      const { data: items, error: itemsError } = await orderItemsQuery;
      if (itemsError) throw itemsError;

      const productCount = {};
      items.forEach(item => {
        if (item.orders?.status === "delivered") {
          productCount[item.product_id] = (productCount[item.product_id] || 0) + item.quantity;
        }
      });
      let topProductId = null;
      let topProductCount = 0;
      for (const [pid, cnt] of Object.entries(productCount)) {
        if (cnt > topProductCount) {
          topProductCount = cnt;
          topProductId = pid;
        }
      }
      let topProductName = "";
      if (topProductId) {
        const { data: prod } = await supabase.from("products").select("name").eq("id", topProductId).single();
        topProductName = prod?.name || "Unknown";
      }

      // Top branch (only for admin)
      let topBranchName = "";
      let topBranchCount = 0;
      if (profile.role === "admin") {
        const branchCounts = {};
        allOrders.forEach(o => {
          const bid = o.branch_id;
          if (bid) branchCounts[bid] = (branchCounts[bid] || 0) + 1;
        });
        let topBranchId = null;
        for (const [bid, cnt] of Object.entries(branchCounts)) {
          if (cnt > topBranchCount) {
            topBranchCount = cnt;
            topBranchId = bid;
          }
        }
        if (topBranchId) {
          const { data: branch } = await supabase.from("branches").select("name").eq("id", topBranchId).single();
          topBranchName = branch?.name || "Unknown";
        }
      } else {
        topBranchName = profile.branch_name || "Your Branch";
        topBranchCount = allOrders.length;
      }

      setStats({
        totalRevenue,
        ordersToday,
        ordersThisMonth,
        avgOrderValue,
        topProduct: { name: topProductName, count: topProductCount },
        topBranch: { name: topBranchName, count: topBranchCount },
      });

      // 2. Orders by day (last 30 days)
      const last30Days = getLast30Days();
      const dayMap = {};
      last30Days.forEach(date => { dayMap[date] = { count: 0, revenue: 0 }; });
      allOrders.forEach(order => {
        const date = order.created_at?.split("T")[0];
        if (date && dayMap[date]) {
          dayMap[date].count++;
          dayMap[date].revenue += order.total || 0;
        }
      });
      const ordersByDayArray = last30Days.map(date => ({
        date,
        count: dayMap[date]?.count || 0,
        revenue: dayMap[date]?.revenue || 0,
      }));
      setOrdersByDay(ordersByDayArray);

      // 3. Orders by branch (for admin, else single branch)
      if (profile.role === "admin") {
        const branchMap = {};
        for (const order of allOrders) {
          const bid = order.branch_id;
          if (bid) branchMap[bid] = (branchMap[bid] || 0) + 1;
        }
        const branchIds = Object.keys(branchMap);
        let branchNames = {};
        if (branchIds.length) {
          const { data: branches } = await supabase.from("branches").select("id, name").in("id", branchIds);
          branchNames = branches.reduce((acc, b) => ({ ...acc, [b.id]: b.name }), {});
        }
        const ordersByBranchArray = Object.entries(branchMap).map(([bid, cnt]) => ({
          branch_name: branchNames[bid] || bid,
          count: cnt,
        })).sort((a, b) => b.count - a.count);
        setOrdersByBranch(ordersByBranchArray);
      } else {
        setOrdersByBranch([{ branch_name: profile.branch_name || "Your Branch", count: allOrders.length }]);
      }

      // 4. Top products (list of 5)
      const productIds = Object.keys(productCount);
      let productNames = {};
      if (productIds.length) {
        const { data: prods } = await supabase.from("products").select("id, name").in("id", productIds);
        productNames = prods.reduce((acc, p) => ({ ...acc, [p.id]: p.name }), {});
      }
      const topProductsList = Object.entries(productCount)
        .map(([pid, cnt]) => ({ name: productNames[pid] || pid, count: cnt }))
        .sort((a, b) => b.count - a.count)
        .slice(0, 5);
      setTopProducts(topProductsList);

      // 5. Top categories (need product -> category join)
      const categoryCount = {};
      if (productIds.length) {
        const { data: prodsWithCat } = await supabase.from("products").select("id, category_id").in("id", productIds);
        const catIds = [...new Set(prodsWithCat.map(p => p.category_id).filter(Boolean))];
        let catNames = {};
        if (catIds.length) {
          const { data: cats } = await supabase.from("categories").select("id, name").in("id", catIds);
          catNames = cats.reduce((acc, c) => ({ ...acc, [c.id]: c.name }), {});
        }
        prodsWithCat.forEach(p => {
          const pid = p.id;
          const catId = p.category_id;
          if (catId && productCount[pid]) {
            categoryCount[catId] = (categoryCount[catId] || 0) + productCount[pid];
          }
        });
        const topCategoriesList = Object.entries(categoryCount)
          .map(([cid, cnt]) => ({ name: catNames[cid] || cid, count: cnt }))
          .sort((a, b) => b.count - a.count)
          .slice(0, 5);
        setTopCategories(topCategoriesList);
      } else {
        setTopCategories([]);
      }
    } catch (err) {
      console.error("Analytics error:", err);
      setError(err.message || "Failed to load analytics data.");
    } finally {
      setLoading(false);
    }
  }, [profile]);

  // Load profile first
  useEffect(() => {
    const loadProfile = async () => {
      const res = await getCurrentProfile();
      if (!res.success || !res.data) {
        router.push("/login?redirect=/dashboard/analytics");
        return;
      }
      const role = res.data.role;
      if (role !== "manager" && role !== "admin") {
        router.push("/");
        return;
      }
      setProfile(res.data);
    };
    loadProfile();
  }, [router]);

  // Fetch analytics once profile is known
  useEffect(() => {
    if (profile) fetchAnalytics();
  }, [profile, fetchAnalytics]);

  // Counter animation (simple)
  const [animatedTotalRevenue, setAnimatedTotalRevenue] = useState(0);
  const [animatedAvgOrder, setAnimatedAvgOrder] = useState(0);
  useEffect(() => {
    if (!loading) {
      let start = 0;
      const step = stats.totalRevenue / 30;
      const interval = setInterval(() => {
        start += step;
        if (start >= stats.totalRevenue) {
          setAnimatedTotalRevenue(stats.totalRevenue);
          clearInterval(interval);
        } else {
          setAnimatedTotalRevenue(Math.floor(start));
        }
      }, 20);
      return () => clearInterval(interval);
    }
  }, [loading, stats.totalRevenue]);
  useEffect(() => {
    if (!loading) {
      let start = 0;
      const step = stats.avgOrderValue / 30;
      const interval = setInterval(() => {
        start += step;
        if (start >= stats.avgOrderValue) {
          setAnimatedAvgOrder(stats.avgOrderValue);
          clearInterval(interval);
        } else {
          setAnimatedAvgOrder(Math.floor(start));
        }
      }, 20);
      return () => clearInterval(interval);
    }
  }, [loading, stats.avgOrderValue]);

  if (loading) {
    return (
      <div className={styles.container}>
        <div className={styles.skeletonCard} />
        <div className={styles.skeletonCard} />
        <div className={styles.skeletonCard} />
        <div className={styles.skeletonCard} />
        <div className={styles.skeletonChart} />
        <div className={styles.skeletonList} />
      </div>
    );
  }

  if (error) {
    return (
      <div className={styles.container}>
        <div className={styles.errorState}>
          <p>{error}</p>
          <button onClick={() => fetchAnalytics()} className={styles.retryBtn}>
            Retry
          </button>
        </div>
      </div>
    );
  }

  // Find max values for chart scaling
  const maxDailyOrders = Math.max(...ordersByDay.map(d => d.count), 1);
  const maxDailyRevenue = Math.max(...ordersByDay.map(d => d.revenue), 1);
  const maxBranchOrders = Math.max(...ordersByBranch.map(b => b.count), 1);

  return (
    <div className={styles.container}>
      <h1 className={styles.title}>Analytics Dashboard</h1>

      <div className={styles.cardsGrid}>
        <div className={styles.card}>
          <div className={styles.cardTitle}>Total Revenue</div>
          <div className={styles.cardValue}>{formatCurrency(animatedTotalRevenue)}</div>
        </div>
        <div className={styles.card}>
          <div className={styles.cardTitle}>Orders Today</div>
          <div className={styles.cardValue}>{stats.ordersToday}</div>
        </div>
        <div className={styles.card}>
          <div className={styles.cardTitle}>Orders This Month</div>
          <div className={styles.cardValue}>{stats.ordersThisMonth}</div>
        </div>
        <div className={styles.card}>
          <div className={styles.cardTitle}>Average Order Value</div>
          <div className={styles.cardValue}>{formatCurrency(animatedAvgOrder)}</div>
        </div>
      </div>

      <div className={styles.section}>
        <h2>Orders by Day (Last 30 Days)</h2>
        <div className={styles.chartWrapper}>
          <div className={styles.chartLabels}>
            {ordersByDay.map((day, idx) => (
              <div key={idx} className={styles.chartLabel}>{day.date.slice(5)}</div>
            ))}
          </div>
          <div className={styles.barChart}>
            {ordersByDay.map((day, idx) => (
              <div key={idx} className={styles.barContainer}>
                <div className={styles.bar} style={{ height: `${(day.count / maxDailyOrders) * 100}%` }}>
                  <span className={styles.barValue}>{day.count}</span>
                </div>
              </div>
            ))}
          </div>
        </div>
        <div className={styles.chartWrapper}>
          <h3>Revenue by Day</h3>
          <div className={styles.barChartRevenue}>
            {ordersByDay.map((day, idx) => (
              <div key={idx} className={styles.barContainer}>
                <div
                  className={styles.barRevenue}
                  style={{ height: `${(day.revenue / maxDailyRevenue) * 100}%` }}
                >
                  <span className={styles.barValue}>{formatCurrency(day.revenue)}</span>
                </div>
              </div>
            ))}
          </div>
          <div className={styles.chartLabels}>
            {ordersByDay.map((day, idx) => (
              <div key={idx} className={styles.chartLabel}>{day.date.slice(5)}</div>
            ))}
          </div>
        </div>
      </div>

      <div className={styles.twoColumns}>
        <div className={styles.column}>
          <h2>Orders by Branch</h2>
          {ordersByBranch.map((branch, idx) => (
            <div key={idx} className={styles.branchRow}>
              <span>{branch.branch_name}</span>
              <div className={styles.branchBarWrapper}>
                <div
                  className={styles.branchBar}
                  style={{ width: `${(branch.count / maxBranchOrders) * 100}%` }}
                />
                <span className={styles.branchCount}>{branch.count}</span>
              </div>
            </div>
          ))}
        </div>
        <div className={styles.column}>
          <h2>Top Products</h2>
          <div className={styles.topList}>
            {topProducts.map((p, idx) => (
              <div key={idx} className={styles.topItem}>
                <span className={styles.rank}>{idx + 1}</span>
                <span className={styles.itemName}>{p.name}</span>
                <span className={styles.itemCount}>{p.count} sold</span>
              </div>
            ))}
          </div>
          <h2>Top Categories</h2>
          <div className={styles.topList}>
            {topCategories.map((c, idx) => (
              <div key={idx} className={styles.topItem}>
                <span className={styles.rank}>{idx + 1}</span>
                <span className={styles.itemName}>{c.name}</span>
                <span className={styles.itemCount}>{c.count} items</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      <div className={styles.infoCards}>
        <div className={styles.infoCard}>
          <div className={styles.infoLabel}>🏆 Top Selling Product</div>
          <div className={styles.infoValue}>{stats.topProduct.name || "—"}</div>
          <div className={styles.infoSub}>{stats.topProduct.count} units sold</div>
        </div>
        <div className={styles.infoCard}>
          <div className={styles.infoLabel}>📍 Top Branch</div>
          <div className={styles.infoValue}>{stats.topBranch.name || "—"}</div>
          <div className={styles.infoSub}>{stats.topBranch.count} orders</div>
        </div>
      </div>
    </div>
  );
}