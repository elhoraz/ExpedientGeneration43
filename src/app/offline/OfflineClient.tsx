"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useLanguage } from "@/lib/i18n/LanguageContext";
import LanguageSwitcher from "@/components/layout/LanguageSwitcher";
import { calculatePrayerTimes, PrayerSchedule } from "@/lib/prayerTimes";

const TASBIH_TOTAL_KEY = "expedient_tasbih_total";

export default function OfflineClient() {
  const { t, dir, locale } = useLanguage();
  const [tasbihCount, setTasbihCount] = useState(0);
  const [totalLifetime, setTotalLifetime] = useState(0);
  const [prayerSchedule, setPrayerSchedule] = useState<PrayerSchedule | null>(null);

  useEffect(() => {
    try {
      const savedTotal = Number(localStorage.getItem(TASBIH_TOTAL_KEY) || 0);
      if (Number.isFinite(savedTotal) && savedTotal > 0) {
        setTotalLifetime(savedTotal);
      }

      // Compute immediate offline prayer times from saved device coordinates or Pondok Modern Arrisalah coordinates
      let lat = -7.9866;
      let lng = 111.4328;
      const savedLoc = localStorage.getItem("expedient_user_location");
      if (savedLoc) {
        const parsed = JSON.parse(savedLoc);
        if (typeof parsed?.lat === "number" && typeof parsed?.lng === "number") {
          lat = parsed.lat;
          lng = parsed.lng;
        }
      }
      const now = new Date();
      const tz = -now.getTimezoneOffset() / 60 || 7;
      setPrayerSchedule(calculatePrayerTimes(lat, lng, tz, now));
    } catch {}
  }, []);

  const handleTapTasbih = () => {
    if (typeof navigator !== "undefined" && navigator.vibrate) {
      navigator.vibrate(tasbihCount > 0 && (tasbihCount + 1) % 33 === 0 ? [35, 30, 35] : 15);
    }
    setTasbihCount((prev) => (prev + 1) % 33 || 33);
    setTotalLifetime((prev) => {
      const next = prev + 1;
      try {
        localStorage.setItem(TASBIH_TOTAL_KEY, String(next));
      } catch {}
      return next;
    });
  };

  return (
    <main className="offline-page" dir={dir}>
      <style>{`
        .offline-page {
          display: flex;
          flex-direction: column;
          align-items: center;
          justify-content: center;
          min-height: 100dvh;
          padding: max(76px, env(safe-area-inset-top, 20px) + 48px) 20px max(36px, env(safe-area-inset-bottom, 20px));
          text-align: center;
          background: var(--bg-main, #060b14);
          color: var(--text-primary, #f2efe9);
          position: relative;
        }
        .offline-lang {
          position: absolute;
          top: max(20px, env(safe-area-inset-top, 20px));
          inset-inline-end: 20px;
        }
        .offline-card {
          max-width: 520px;
          width: 100%;
          padding: 32px 24px;
          border-radius: 20px;
          background: var(--bg-card, #0f141e);
          border: 1px solid var(--border-strong, rgba(212, 175, 55, 0.24));
          box-shadow: var(--glass-shadow, 0 18px 40px rgba(0, 0, 0, 0.45));
        }
        .offline-icon-wrap {
          width: 58px;
          height: 58px;
          margin: 0 auto 16px;
          border-radius: 16px;
          display: flex;
          align-items: center;
          justify-content: center;
          background: rgba(212, 175, 55, 0.12);
          border: 1px solid rgba(212, 175, 55, 0.25);
          color: var(--gold-main, #d4af37);
          font-size: 1.55rem;
        }
        .offline-title {
          font-family: var(--font-playfair, 'Playfair Display', serif);
          color: var(--gold-main, #d4af37);
          margin: 0 0 8px 0;
          font-size: clamp(1.65rem, 5vw, 2.15rem);
          line-height: 1.2;
        }
        .offline-subtitle {
          color: var(--text-primary, #f2efe9);
          font-size: 0.82rem;
          letter-spacing: 0.06em;
          text-transform: uppercase;
          margin-bottom: 10px;
          font-weight: 700;
        }
        .offline-desc {
          color: var(--text-secondary, #a1a8b5);
          line-height: 1.6;
          margin: 0 auto 22px;
          font-size: 0.9rem;
        }
        .offline-actions {
          display: flex;
          gap: 10px;
          flex-wrap: wrap;
          justify-content: center;
          margin-bottom: 22px;
        }
        .offline-btn-retry {
          min-height: 44px;
          background: var(--gold-main, #d4af37);
          border: 1px solid var(--gold-main, #d4af37);
          color: #060b14;
          padding: 11px 22px;
          border-radius: 10px;
          font-size: 0.88rem;
          font-weight: 700;
          cursor: pointer;
          display: inline-flex;
          align-items: center;
          justify-content: center;
          gap: 8px;
        }
        .offline-btn-home {
          min-height: 44px;
          background: transparent;
          border: 1px solid var(--border-strong, rgba(212, 175, 55, 0.4));
          color: var(--gold-main, #d4af37);
          text-decoration: none;
          padding: 11px 22px;
          border-radius: 10px;
          font-size: 0.88rem;
          font-weight: 600;
          display: inline-flex;
          align-items: center;
          justify-content: center;
          gap: 8px;
        }
        .offline-toolkit {
          border-top: 1px solid rgba(212, 175, 55, 0.2);
          padding-top: 18px;
          display: flex;
          flex-direction: column;
          gap: 14px;
          text-align: start;
        }
        .offline-toolkit-heading {
          font-size: 0.78rem;
          font-weight: 700;
          text-transform: uppercase;
          letter-spacing: 0.08em;
          color: var(--gold-main, #d4af37);
          margin: 0;
        }
        .offline-tasbih-box {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 12px;
          padding: 12px 14px;
          border-radius: 14px;
          background: rgba(212, 175, 55, 0.07);
          border: 1px solid rgba(212, 175, 55, 0.22);
        }
        .offline-tasbih-btn {
          min-height: 44px;
          padding: 10px 16px;
          border-radius: 999px;
          border: 1px solid rgba(212, 175, 55, 0.5);
          background: rgba(212, 175, 55, 0.16);
          color: var(--gold-main, #d4af37);
          font-weight: 700;
          font-size: 0.85rem;
          cursor: pointer;
          white-space: nowrap;
        }
        .offline-prayer-grid {
          display: grid;
          grid-template-columns: repeat(5, minmax(0, 1fr));
          gap: 6px;
        }
        .offline-prayer-pill {
          padding: 8px 4px;
          border-radius: 10px;
          background: rgba(255, 255, 255, 0.03);
          border: 1px solid rgba(255, 255, 255, 0.08);
          text-align: center;
        }
        .offline-prayer-pill small {
          display: block;
          font-size: 0.68rem;
          color: var(--text-secondary, #a1a8b5);
          margin-bottom: 2px;
        }
        .offline-prayer-pill strong {
          font-size: 0.8rem;
          color: var(--text-primary, #f2efe9);
          font-variant-numeric: tabular-nums;
        }
        .offline-quick-links {
          display: flex;
          flex-wrap: wrap;
          gap: 8px;
        }
        .offline-chip-link {
          min-height: 40px;
          padding: 6px 12px;
          border-radius: 999px;
          border: 1px solid rgba(212, 175, 55, 0.28);
          color: var(--text-primary, #f2efe9);
          text-decoration: none;
          font-size: 0.78rem;
          font-weight: 600;
          display: inline-flex;
          align-items: center;
          gap: 6px;
        }

        :root[data-theme="light"] .offline-page { background: #f6f5f1; color: #18181b; }
        :root[data-theme="light"] .offline-card { background: #ffffff; border-color: rgba(24, 24, 27, 0.14); box-shadow: 0 16px 36px rgba(24, 24, 27, 0.08); }
        :root[data-theme="light"] .offline-icon-wrap { background: rgba(124, 82, 10, 0.1); border-color: rgba(124, 82, 10, 0.24); color: #7c520a; }
        :root[data-theme="light"] .offline-title,
        :root[data-theme="light"] .offline-toolkit-heading,
        :root[data-theme="light"] .offline-tasbih-btn { color: #7c520a; }
        :root[data-theme="light"] .offline-subtitle,
        :root[data-theme="light"] .offline-prayer-pill strong,
        :root[data-theme="light"] .offline-chip-link { color: #18181b; }
        :root[data-theme="light"] .offline-desc,
        :root[data-theme="light"] .offline-prayer-pill small { color: #52525b; }
        :root[data-theme="light"] .offline-btn-retry { background: #7c520a; border-color: #7c520a; color: #ffffff; }
        :root[data-theme="light"] .offline-btn-home { border-color: rgba(124, 82, 10, 0.45); color: #7c520a; }
        :root[data-theme="light"] .offline-prayer-pill { background: #faf8f3; border-color: rgba(24, 24, 27, 0.08); }

        @media (max-width: 480px) {
          .offline-card { padding: 24px 18px; }
          .offline-actions { flex-direction: column; }
          .offline-btn-retry, .offline-btn-home { width: 100%; }
          .offline-prayer-grid { grid-template-columns: repeat(3, minmax(0, 1fr)); }
        }
      `}</style>

      <div className="offline-lang">
        <LanguageSwitcher variant="pill" />
      </div>

      <div className="offline-card">
        <div className="offline-icon-wrap" aria-hidden="true">
          <i className="fa-solid fa-wifi"></i>
        </div>
        <h1 className="offline-title">{t.offline.title}</h1>
        <div className="offline-subtitle">{t.offline.subtitle}</div>
        <p className="offline-desc">{t.offline.desc}</p>

        <div className="offline-actions">
          <button type="button" className="offline-btn-retry" onClick={() => window.location.reload()}>
            <i className="fa-solid fa-rotate-right" aria-hidden="true"></i> {t.offline.try_again}
          </button>
          <Link href="/beranda" className="offline-btn-home">
            {t.offline.back_home}
          </Link>
        </div>

        <div className="offline-toolkit">
          <h2 className="offline-toolkit-heading">
            {locale === "ar"
              ? "أدوات العبادة دون إنترنت"
              : locale === "en"
              ? "Offline Ibadah Toolkit"
              : "Bekal Ibadah Mode Offline"}
          </h2>

          {/* Instant Offline Mini Tasbih */}
          <div className="offline-tasbih-box">
            <div>
              <div style={{ fontSize: "0.86rem", fontWeight: 700 }}>
                {locale === "ar" ? "السبحة الفورية" : locale === "en" ? "Instant Tasbih" : "Tasbih Darurat"}: {tasbihCount}/33
              </div>
              <div style={{ fontSize: "0.74rem", color: "var(--text-secondary, #a1a8b5)" }}>
                {locale === "ar" ? "المجموع:" : locale === "en" ? "Total recorded:" : "Total tersimpan:"}{" "}
                {totalLifetime.toLocaleString("id-ID")}
              </div>
            </div>
            <button type="button" className="offline-tasbih-btn" onClick={handleTapTasbih}>
              <i className="fa-solid fa-hand-pointer" aria-hidden="true"></i>{" "}
              {locale === "ar" ? "تسبيح +1" : locale === "en" ? "Count +1" : "Dzikir +1"}
            </button>
          </div>

          {/* Offline Astronomical Prayer Times */}
          {prayerSchedule && (
            <div className="offline-prayer-grid" aria-label="Offline prayer times">
              {[
                { label: locale === "ar" ? "فجر" : locale === "en" ? "Fajr" : "Subuh", time: prayerSchedule.subuh },
                { label: locale === "ar" ? "ظهر" : locale === "en" ? "Dhuhr" : "Dzuhur", time: prayerSchedule.dzuhur },
                { label: locale === "ar" ? "عصر" : locale === "en" ? "Asr" : "Ashar", time: prayerSchedule.ashar },
                { label: locale === "ar" ? "مغرب" : locale === "en" ? "Maghrib" : "Maghrib", time: prayerSchedule.maghrib },
                { label: locale === "ar" ? "عشاء" : locale === "en" ? "Isha" : "Isya", time: prayerSchedule.isya },
              ].map((p) => (
                <div key={p.label} className="offline-prayer-pill">
                  <small>{p.label}</small>
                  <strong>{p.time}</strong>
                </div>
              ))}
            </div>
          )}

          {/* Quick Cached Ibadah Shortcuts */}
          <div className="offline-quick-links">
            <Link href="/matsurat" className="offline-chip-link">
              <i className="fa-solid fa-hands-praying" aria-hidden="true"></i> Al-Ma&apos;tsurat
            </Link>
            <Link href="/quran" className="offline-chip-link">
              <i className="fa-solid fa-book-quran" aria-hidden="true"></i> Al-Qur&apos;an
            </Link>
            <Link href="/kiblat" className="offline-chip-link">
              <i className="fa-solid fa-compass" aria-hidden="true"></i> Kiblat
            </Link>
            <Link href="/asmaul-husna" className="offline-chip-link">
              <i className="fa-solid fa-certificate" aria-hidden="true"></i> Asmaul Husna
            </Link>
          </div>
        </div>
      </div>
    </main>
  );
}
