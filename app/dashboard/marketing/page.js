"use client";

import { useState, useEffect, useCallback } from "react";
import { useRouter } from "next/navigation";
import { supabase } from "@/lib/supabase/client";
import { getCurrentProfile } from "@/lib/auth/auth-service";
import styles from "./MarketingPage.module.css";

export default function MarketingPage() {
  const router = useRouter();
  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [kpis, setKpis] = useState({
    totalRevenue: 0,
    ordersToday: 0,
    ordersThisWeek: 0,
    ordersThisMonth: 0,
    avgOrderValue: 0,
    repeatOrderPercentage: 0,
  });
  const [topProducts, setTopProducts] = useState([]);
  const [leastProducts, setLeastProducts] = useState([]);
  const [topCategories, setTopCategories] = useState([]);
  const [topBranches, setTopBranches] = useState({ byOrders: [], byRevenue: [] });
  const [revenueTrend, setRevenueTrend] = useState([]);
  const [ordersTrend, setOrdersTrend] = useState([]);

  const formatCurrency = (amount) => `PKR ${amount?.toLocaleString() || 0}`;

  const fetchData = useCallback(async () => {
    if (!profile) return;
    setLoading(true);
    setError(null);
    try {
      const now = new Date();
      const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate()).toISOString();
      const weekStart = new Date(now.getFullYear(), now.getMonth(), now.getDate() - now.getDay()).toISOString();
      const monthStart = new Date(now.getFullYear(), now.getMonth(), 1).toISOString();

      let ordersQuery = supabase.from("orders").select("*");
      if (profile.role === "manager" && profile.branch_id) {
        ordersQuery = ordersQuery.eq("branch_id", profile.branch_id);
      }
      const { data: allOrders, error: ordersError } = await ordersQuery;
      if (ordersError) throw ordersError;
      const safeOrders = allOrders || [];

      // KPIs
      const totalRevenue = safeOrders.reduce((sum, o) => sum + (o.total || 0), 0);
      const ordersToday = safeOrders.filter(o => o.created_at >= todayStart).length;
      const ordersThisWeek = safeOrders.filter(o => o.created_at >= weekStart).length;
      const ordersThisMonth = safeOrders.filter(o => o.created_at >= monthStart).length;
      const avgOrderValue = safeOrders.length ? totalRevenue / safeOrders.length : 0;

      // Repeat order percentage
      const customerOrders = {};
      safeOrders.forEach(o => {
        if (o.customer_id) customerOrders[o.customer_id] = (customerOrders[o.customer_id] || 0) + 1;
      });
      const repeatCustomers = Object.values(customerOrders).filter(count => count > 1).length;
      const repeatOrderPercentage = Object.keys(customerOrders).length
        ? (repeatCustomers / Object.keys(customerOrders).length) * 100
        : 0;

      setKpis({
        totalRevenue,
        ordersToday,
        ordersThisWeek,
        ordersThisMonth,
        avgOrderValue,
        repeatOrderPercentage: Math.round(repeatOrderPercentage),
      });

      // Top products (most ordered)
      let orderItemsQuery = supabase
        .from("order_items")
        .select("product_id, quantity, orders!inner(branch_id)");
      if (profile.role === "manager" && profile.branch_id) {
        orderItemsQuery = orderItemsQuery.eq("orders.branch_id", profile.branch_id);
      }
      const { data: items, error: itemsError } = await orderItemsQuery;
      if (itemsError) throw itemsError;
      const safeItems = items || [];

      const productCount = {};
      safeItems.forEach(item => {
        if (item.product_id) {
          productCount[item.product_id] = (productCount[item.product_id] || 0) + (item.quantity || 0);
        }
      });
      const productIds = Object.keys(productCount);
      let productNames = {};
      if (productIds.length) {
        const { data: products } = await supabase.from("products").select("id, name").in("id", productIds);
        if (products) {
          productNames = products.reduce((acc, p) => ({ ...acc, [p.id]: p.name }), {});
        }
      }
      const sorted = Object.entries(productCount)
        .map(([id, count]) => ({ name: productNames[id] || id, count }))
        .sort((a, b) => b.count - a.count);
      setTopProducts(sorted.slice(0, 5));
      setLeastProducts(sorted.slice(-5).reverse());

      // Top categories
      const { data: productsWithCat } = await supabase.from("products").select("id, category_id");
      const catMap = (productsWithCat || []).reduce((acc, p) => ({ ...acc, [p.id]: p.category_id }), {});
      const categoryCount = {};
      safeItems.forEach(item => {
        const catId = catMap[item.product_id];
        if (catId) categoryCount[catId] = (categoryCount[catId] || 0) + (item.quantity || 0);
      });
      const catIds = Object.keys(categoryCount);
      let catNames = {};
      if (catIds.length) {
        const { data: cats } = await supabase.from("categories").select("id, name").in("id", catIds);
        if (cats) {
          catNames = cats.reduce((acc, c) => ({ ...acc, [c.id]: c.name }), {});
        }
      }
      const topCats = Object.entries(categoryCount)
        .map(([id, count]) => ({ name: catNames[id] || id, count }))
        .sort((a, b) => b.count - a.count);
      setTopCategories(topCats.slice(0, 5));

      // Top branches
      if (profile.role === "admin") {
        const branchCount = {};
        const branchRevenue = {};
        safeOrders.forEach(o => {
          if (o.branch_id) {
            branchCount[o.branch_id] = (branchCount[o.branch_id] || 0) + 1;
            branchRevenue[o.branch_id] = (branchRevenue[o.branch_id] || 0) + (o.total || 0);
          }
        });
        const branchIds = Object.keys(branchCount);
        let branchNames = {};
        if (branchIds.length) {
          const { data: branches } = await supabase.from("branches").select("id, name").in("id", branchIds);
          if (branches) {
            branchNames = branches.reduce((acc, b) => ({ ...acc, [b.id]: b.name }), {});
          }
        }
        const topBranchesByOrders = Object.entries(branchCount)
          .map(([id, count]) => ({ name: branchNames[id] || id, count }))
          .sort((a, b) => b.count - a.count);
        const topBranchesByRevenue = Object.entries(branchRevenue)
          .map(([id, revenue]) => ({ name: branchNames[id] || id, revenue }))
          .sort((a, b) => b.revenue - a.revenue);
        setTopBranches({
          byOrders: topBranchesByOrders.slice(0, 5),
          byRevenue: topBranchesByRevenue.slice(0, 5),
        });
      } else {
        setTopBranches({
          byOrders: [{ name: profile.branch_name || "Your Branch", count: safeOrders.length }],
          byRevenue: [{ name: profile.branch_name || "Your Branch", revenue: totalRevenue }],
        });
      }

      // Trends: last 6 months
      const months = [];
      const revenueByMonth = {};
      const ordersByMonth = {};
      for (let i = 5; i >= 0; i--) {
        const d = new Date();
        d.setMonth(d.getMonth() - i);
        const yearMonth = `${d.getFullYear()}-${d.getMonth() + 1}`;
        months.push(yearMonth);
        revenueByMonth[yearMonth] = 0;
        ordersByMonth[yearMonth] = 0;
      }
      safeOrders.forEach(o => {
        const date = new Date(o.created_at);
        const yearMonth = `${date.getFullYear()}-${date.getMonth() + 1}`;
        if (revenueByMonth[yearMonth] !== undefined) {
          revenueByMonth[yearMonth] += o.total || 0;
          ordersByMonth[yearMonth] += 1;
        }
      });
      const revenueTrendArray = months.map(m => ({ month: m, revenue: revenueByMonth[m] }));
      const ordersTrendArray = months.map(m => ({ month: m, orders: ordersByMonth[m] }));
      setRevenueTrend(revenueTrendArray);
      setOrdersTrend(ordersTrendArray);
    } catch (err) {
      console.error(err);
      setError(err.message || "Failed to load marketing data.");
    } finally {
      setLoading(false);
    }
  }, [profile]);

  useEffect(() => {
    const loadProfile = async () => {
      const res = await getCurrentProfile();
      if (!res.success || !res.data) {
        router.push("/login?redirect=/dashboard/marketing");
        return;
      }
      const role = res.data.role;
      if (role !== "admin" && role !== "manager") {
        router.push("/");
        return;
      }
      setProfile(res.data);
    };
    loadProfile();
  }, [router]);

  useEffect(() => {
    if (profile) fetchData();
  }, [fetchData, profile]);

  if (loading) return <div className={styles.loading}>Loading analytics...</div>;
  if (error) return <div className={styles.errorState}>{error}<button onClick={fetchData}>Retry</button></div>;
  if (!profile) return null;

  const maxRevenue = Math.max(...revenueTrend.map(r => r.revenue), 1);
  const maxOrders = Math.max(...ordersTrend.map(r => r.orders), 1);

  return (
    <div className={styles.container}>
      <h1 className={styles.title}>Marketing Dashboard</h1>
      <div className={styles.kpiGrid}>
        <div className={styles.kpiCard}>
          <div className={styles.kpiLabel}>Total Revenue</div>
          <div className={styles.kpiValue}>{formatCurrency(kpis.totalRevenue)}</div>
        </div>
        <div className={styles.kpiCard}>
          <div className={styles.kpiLabel}>Orders Today</div>
          <div className={styles.kpiValue}>{kpis.ordersToday}</div>
        </div>
        <div className={styles.kpiCard}>
          <div className={styles.kpiLabel}>Orders This Week</div>
          <div className={styles.kpiValue}>{kpis.ordersThisWeek}</div>
        </div>
        <div className={styles.kpiCard}>
          <div className={styles.kpiLabel}>Orders This Month</div>
          <div className={styles.kpiValue}>{kpis.ordersThisMonth}</div>
        </div>
        <div className={styles.kpiCard}>
          <div className={styles.kpiLabel}>Average Order Value</div>
          <div className={styles.kpiValue}>{formatCurrency(kpis.avgOrderValue)}</div>
        </div>
        <div className={styles.kpiCard}>
          <div className={styles.kpiLabel}>Repeat Orders</div>
          <div className={styles.kpiValue}>{kpis.repeatOrderPercentage}%</div>
        </div>
      </div>

      <div className={styles.section}>
        <h2>Revenue Trend (Last 6 Months)</h2>
        <div className={styles.trendChart}>
          {revenueTrend.map((item, idx) => (
            <div key={idx} className={styles.barContainer}>
              <div className={styles.bar} style={{ height: `${(item.revenue / maxRevenue) * 100}%` }}>
                <span className={styles.barValue}>{formatCurrency(item.revenue)}</span>
              </div>
              <span className={styles.barLabel}>{item.month.slice(5)}</span>
            </div>
          ))}
        </div>
        <h2>Orders Trend (Last 6 Months)</h2>
        <div className={styles.trendChart}>
          {ordersTrend.map((item, idx) => (
            <div key={idx} className={styles.barContainer}>
              <div className={styles.barOrders} style={{ height: `${(item.orders / maxOrders) * 100}%` }}>
                <span className={styles.barValue}>{item.orders}</span>
              </div>
              <span className={styles.barLabel}>{item.month.slice(5)}</span>
            </div>
          ))}
        </div>
      </div>

      <div className={styles.twoColumns}>
        <div className={styles.column}>
          <h2>Top Products</h2>
          <div className={styles.leaderboard}>
            {topProducts.map((p, idx) => (
              <div key={idx} className={styles.leaderboardItem}>
                <span className={styles.rank}>{idx + 1}</span>
                <span className={styles.name}>{p.name}</span>
                <span className={styles.count}>{p.count} sold</span>
              </div>
            ))}
          </div>
          <h2>Least Ordered Products</h2>
          <div className={styles.leaderboard}>
            {leastProducts.map((p, idx) => (
              <div key={idx} className={styles.leaderboardItem}>
                <span className={styles.rank}>{idx + 1}</span>
                <span className={styles.name}>{p.name}</span>
                <span className={styles.count}>{p.count} sold</span>
              </div>
            ))}
          </div>
        </div>
        <div className={styles.column}>
          <h2>Top Categories</h2>
          <div className={styles.leaderboard}>
            {topCategories.map((c, idx) => (
              <div key={idx} className={styles.leaderboardItem}>
                <span className={styles.rank}>{idx + 1}</span>
                <span className={styles.name}>{c.name}</span>
                <span className={styles.count}>{c.count} sold</span>
              </div>
            ))}
          </div>
          <h2>Top Branches</h2>
          <div className={styles.leaderboard}>
            <h3>By Orders</h3>
            {topBranches.byOrders?.map((b, idx) => (
              <div key={idx} className={styles.leaderboardItem}>
                <span className={styles.rank}>{idx + 1}</span>
                <span className={styles.name}>{b.name}</span>
                <span className={styles.count}>{b.count} orders</span>
              </div>
            ))}
            <h3>By Revenue</h3>
            {topBranches.byRevenue?.map((b, idx) => (
              <div key={idx} className={styles.leaderboardItem}>
                <span className={styles.rank}>{idx + 1}</span>
                <span className={styles.name}>{b.name}</span>
                <span className={styles.count}>{formatCurrency(b.revenue)}</span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}