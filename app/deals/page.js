"use client";

import { useState, useEffect, useRef } from "react";
import { supabase } from "@/lib/supabase/client";
import { useToast } from "@/components/ui/ToastProvider";
import { useCartStore } from "@/store/cart-store";
import styles from "./DealsPage.module.css";
import PageLoader from "@/components/ui/PageLoader";

function confetti() {
  // ... keep your existing confetti function (unchanged) ...
}

export default function DealsPage() {
  const toast = useToast();
  const addDeal = useCartStore((state) => state.addDeal); // ✅ use addDeal
  const [deals, setDeals] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selectedDeal, setSelectedDeal] = useState(null);
  const [showModal, setShowModal] = useState(false);
  const dealsGridRef = useRef(null);
  const [timeLeft, setTimeLeft] = useState({ days: 0, hours: 0, minutes: 0, seconds: 0 });

  // Countdown effect (unchanged)
  useEffect(() => {
    const featured = deals.find(d => d.is_featured);
    if (featured) {
      const updateTimer = () => {
        const now = new Date().getTime();
        const end = new Date(featured.end_date).getTime();
        const diff = end - now;
        if (diff <= 0) {
          setTimeLeft({ days: 0, hours: 0, minutes: 0, seconds: 0 });
          return;
        }
        const days = Math.floor(diff / (1000 * 60 * 60 * 24));
        const hours = Math.floor((diff % (86400000)) / (1000 * 60 * 60));
        const minutes = Math.floor((diff % (3600000)) / (1000 * 60));
        const seconds = Math.floor((diff % (60000)) / 1000);
        setTimeLeft({ days, hours, minutes, seconds });
      };
      updateTimer();
      const interval = setInterval(updateTimer, 1000);
      return () => clearInterval(interval);
    }
  }, [deals]);

  // Fetch deals (unchanged)
  useEffect(() => {
    const fetchDeals = async () => {
      setLoading(true);
      try {
        const now = new Date().toISOString();
        const { data, error } = await supabase
          .from("deals")
          .select("*")
          .lte("start_date", now)
          .gte("end_date", now)
          .order("is_featured", { ascending: false })
          .order("created_at", { ascending: false });
        if (error) throw error;
        setDeals(data || []);
      } catch (err) {
        console.error(err);
        toast.error("Failed to load deals");
      } finally {
        setLoading(false);
      }
    };
    fetchDeals();
  }, [toast]);

  const scrollToDeals = () => {
    dealsGridRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  const handleGetDeal = (deal) => {
    setSelectedDeal(deal);
    setShowModal(true);
  };

  const handleAddToCart = (e, deal) => {
    if (e) {
      e.preventDefault();
      e.stopPropagation();
    }
    addDeal(deal, 1);               // ✅ direct raw deal object
    confetti();
    toast.success(`${deal.title} added to cart!`);
    if (showModal) closeModal();
  };

  const closeModal = () => {
    setShowModal(false);
    setSelectedDeal(null);
  };

  // 3D tilt effect (unchanged)
  const handleMouseMove = (e, card) => {
    const rect = card.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    const centerX = rect.width / 2;
    const centerY = rect.height / 2;
    const rotateX = (y - centerY) / 20;
    const rotateY = (centerX - x) / 20;
    card.style.transform = `perspective(1000px) rotateX(${rotateX}deg) rotateY(${rotateY}deg) translateY(-8px)`;
  };
  const handleMouseLeave = (card) => {
    card.style.transform = "perspective(1000px) rotateX(0deg) rotateY(0deg) translateY(0px)";
  };

  if (loading) {
    return <PageLoader mode="deals" fullscreen />;
  }

  if (deals.length === 0) {
    return (
      <div className={styles.container}>
        <div className={styles.emptyState}>
          <div className={styles.emoji}>🍕❓</div>
          <h2>No active deals</h2>
          <p>Check back soon for exciting offers!</p>
        </div>
      </div>
    );
  }

  const featuredDeal = deals.find(d => d.is_featured) || deals[0];
  const otherDeals = deals.filter(d => d !== featuredDeal);

  return (
    <div className={styles.container}>
      {/* Hero Section */}
      <section className={styles.hero}>
        <div className={styles.heroContent}>
          <h1 className={styles.heroTitle}>
            <span className={styles.glitch} data-text="BUNDLE">BUNDLE</span> DEALS
          </h1>
          <p className={styles.heroSubtitle}>Limited time offers – grab your combo before it's gone!</p>
          {featuredDeal && (
            <div className={styles.countdown}>
              <div className={styles.countdownItem}><span>{String(timeLeft.days).padStart(2, '0')}</span><small>DAYS</small></div>
              <div className={styles.countdownItem}><span>{String(timeLeft.hours).padStart(2, '0')}</span><small>HRS</small></div>
              <div className={styles.countdownItem}><span>{String(timeLeft.minutes).padStart(2, '0')}</span><small>MIN</small></div>
              <div className={styles.countdownItem}><span>{String(timeLeft.seconds).padStart(2, '0')}</span><small>SEC</small></div>
            </div>
          )}
          <button className={styles.heroCta} onClick={scrollToDeals}>
            Explore Deals →
          </button>
        </div>
        <div className={styles.floatingElements}>
          <div className={`${styles.floating} ${styles.fl1}`}>🍕</div>
          <div className={`${styles.floating} ${styles.fl2}`}>💎</div>
          <div className={`${styles.floating} ${styles.fl3}`}>⚡</div>
          <div className={`${styles.floating} ${styles.fl4}`}>🔥</div>
        </div>
      </section>

      {/* Featured Deal */}
      {featuredDeal && (
        <div className={styles.featuredSection}>
          <div
            className={styles.featuredCard}
            onMouseMove={(e) => handleMouseMove(e, e.currentTarget)}
            onMouseLeave={(e) => handleMouseLeave(e.currentTarget)}
          >
            <div className={styles.featuredImageWrapper}>
              <img src={featuredDeal.image_url || "/deal-placeholder.webp"} alt={featuredDeal.title} className={styles.featuredImage} />
              <div className={styles.featuredBadge}>{featuredDeal.badge_text || "🔥 HOT DEAL"}</div>
            </div>
            <div className={styles.featuredContent}>
              <h2 className={styles.featuredTitle}>{featuredDeal.title}</h2>
              <p className={styles.featuredDesc}>{featuredDeal.description}</p>
              <div className={styles.priceRow}>
                {featuredDeal.original_price && (
                  <span className={styles.originalPrice}>PKR {featuredDeal.original_price}</span>
                )}
                <span className={styles.price}>PKR {featuredDeal.price}</span>
              </div>
              <button onClick={(e) => handleAddToCart(e, featuredDeal)} className={styles.featuredCta}>
                Get This Deal →
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Deals Grid */}
      <div ref={dealsGridRef} id="deals-grid" className={styles.grid}>
        {otherDeals.map((deal, idx) => (
          <div
            key={deal.id}
            className={styles.dealCard}
            style={{ animationDelay: `${idx * 0.05}s` }}
            onMouseMove={(e) => handleMouseMove(e, e.currentTarget)}
            onMouseLeave={(e) => handleMouseLeave(e.currentTarget)}
          >
            <div className={styles.cardImageWrapper}>
              <img src={deal.image_url || "/deal-placeholder.webp"} alt={deal.title} className={styles.cardImage} loading="lazy" />
              <div className={styles.badges}>
                {deal.badge_text && <span className={styles.customBadge}>{deal.badge_text}</span>}
                {deal.original_price && <span className={styles.savings}>Save {Math.round((1 - deal.price / deal.original_price) * 100)}%</span>}
              </div>
            </div>
            <div className={styles.cardContent}>
              <h3 className={styles.cardTitle}>{deal.title}</h3>
              <p className={styles.cardDesc}>{deal.description}</p>
              <div className={styles.priceRow}>
                {deal.original_price && (
                  <span className={styles.originalPrice}>PKR {deal.original_price}</span>
                )}
                <span className={styles.price}>PKR {deal.price}</span>
              </div>
              <button onClick={(e) => handleAddToCart(e, deal)} className={styles.addBtn}>
                Grab Deal
              </button>
            </div>
          </div>
        ))}
      </div>

      {/* Deal Modal */}
      {showModal && selectedDeal && (
        <div className={styles.modalOverlay} onClick={closeModal}>
          <div className={styles.modal} onClick={(e) => e.stopPropagation()}>
            <div className={styles.modalHeader}>
              <h3>{selectedDeal.title}</h3>
              <button onClick={closeModal} className={styles.modalClose}>✕</button>
            </div>
            <div className={styles.modalBody}>
              <img src={selectedDeal.image_url || "/deal-placeholder.webp"} alt={selectedDeal.title} className={styles.modalImage} />
              <p className={styles.modalDesc}>{selectedDeal.description}</p>
              <div className={styles.modalPrice}>
                {selectedDeal.original_price && (
                  <span className={styles.modalOriginal}>PKR {selectedDeal.original_price}</span>
                )}
                <span className={styles.modalOffer}>PKR {selectedDeal.price}</span>
              </div>
              <p className={styles.modalNote}>This offer is valid until {new Date(selectedDeal.end_date).toLocaleDateString()}.</p>
              <button
                onClick={(e) => {
                  handleAddToCart(e, selectedDeal);
                  closeModal();
                }}
                className={styles.modalBtn}
              >
                Grab This Deal 🎉
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}