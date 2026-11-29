"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import gsap from "gsap";
import { useLanguage } from "@/lib/i18n/LanguageContext";
import { getGelar, getBadgeColor, getGelarIcon } from "@/lib/gamification";
import { getAvatarUrl, getAvatarFallback } from "@/lib/avatar";
import "./fitur.css";

interface BirthdayWidgetPerson {
  id: string;
  nama_lengkap?: string | null;
  nama_panggilan?: string | null;
  day?: number;
  daysLeft?: number;
}

interface NearestEventWidget {
  id?: string;
  title: string;
  event_date: string;
  location?: string | null;
  daysLeft?: number | null;
}

interface FiturClientProps {
  userProfile?: {
    id: string;
    nama_lengkap: string;
    nama_panggilan: string;
    role: string;
    foto_profil: string | null;
    prestise_points: number;
  } | null;
  birthdayWidget?: {
    today: BirthdayWidgetPerson[];
    next: BirthdayWidgetPerson | null;
  };
  kasWidget?: {
    totalKas: number;
    hasPaidThisMonth: boolean;
  };
  eventWidget?: {
    nearest: NearestEventWidget | null;
  };
}

type FeatureCategory = "social" | "kas" | "spiritual" | "explore";

interface PortalFeature {
  id: string;
  category: FeatureCategory;
  href: string;
  icon: string;
  title: string;
  shortName: string;
  desc: string;
  btnText: string;
  badge?: string;
}

export default function FiturClient({
  userProfile,
  birthdayWidget = { today: [], next: null },
  kasWidget = { totalKas: 0, hasPaidThisMonth: false },
  eventWidget = { nearest: null },
}: FiturClientProps) {
  const cardsRef = useRef<(HTMLAnchorElement | null)[]>([]);
  const { t, locale, setLocale, dir, isRTL } = useLanguage();
  const router = useRouter();

  const [selectedCategory, setSelectedCategory] = useState<string>("all");
  const [searchQuery, setSearchQuery] = useState("");

  const points = userProfile?.prestise_points || 0;
  const gelar = getGelar(points);
  const badgeColor = getBadgeColor(points);
  const badgeIcon = getGelarIcon(points);
  const avatarUrl = getAvatarUrl(
    userProfile?.foto_profil,
    userProfile?.nama_panggilan || userProfile?.nama_lengkap || "A"
  );

  const formatRupiah = (val: number) => {
    if (val >= 1_000_000) {
      return `Rp ${(val / 1_000_000).toLocaleString("id-ID", { maximumFractionDigits: 1 })}jt`;
    }
    return `Rp ${val.toLocaleString("id-ID")}`;
  };

  const nearestEvent = eventWidget?.nearest;
  let eventDaysLeft: number | null = typeof nearestEvent?.daysLeft === "number" ? nearestEvent.daysLeft : null;
  let eventDateFormatted = "";
  if (nearestEvent?.event_date) {
    const evDate = new Date(nearestEvent.event_date);
    if (eventDaysLeft === null) {
      const today = new Date();
      today.setHours(0, 0, 0, 0);
      eventDaysLeft = Math.ceil((evDate.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
    }
    const dateLoc = locale === "ar" ? "ar-SA" : locale === "en" ? "en-US" : "id-ID";
    eventDateFormatted = evDate.toLocaleDateString(dateLoc, {
      day: "2-digit",
      month: "short",
      year: "numeric",
    });
  }

  const pick = useCallback(
    (idText: string, enText: string, arText: string) =>
      locale === "ar" ? arText : locale === "en" ? enText : idText,
    [locale]
  );

  // Curated 22 core features (zero gimmicks, zero duplicate navigation clutter)
  const PORTAL_FEATURES: PortalFeature[] = useMemo(
    () => [
      // --- SOSIAL & ALUMNI (7) ---
      {
        id: "kta",
        category: "social",
        href: "/sovereign",
        icon: "fa-id-card",
        title: t.fitur.kta_title,
        shortName: pick("KTA 3D", "3D ID Card", "بطاقة 3D"),
        desc: t.fitur.kta_desc,
        btnText: t.fitur.kta_btn,
        badge: pick("Identitas 3D", "3D ID", "هوية 3D"),
      },
      {
        id: "scanner",
        category: "social",
        href: "/scanner",
        icon: "fa-qrcode",
        title: t.fitur.scanner_title,
        shortName: t.fitur.scanner_btn,
        desc: t.fitur.scanner_desc,
        btnText: t.fitur.scanner_btn,
        badge: "QR",
      },
      {
        id: "chat",
        category: "social",
        href: "/chat",
        icon: "fa-comments",
        title: t.fitur.quick_chat_title,
        shortName: t.fitur.launcher_chat,
        desc: t.fitur.quick_chat_desc,
        btnText: t.fitur.quick_chat_btn,
        badge: pick("Real-time", "Live", "مباشر"),
      },
      {
        id: "radar",
        category: "social",
        href: "/radar",
        icon: "fa-location-dot",
        title: t.fitur.radar_title,
        shortName: t.fitur.radar_btn,
        desc: t.fitur.radar_desc,
        btnText: t.fitur.radar_btn,
        badge: pick("Peta GPS", "GPS Map", "خريطة GPS"),
      },
      {
        id: "event",
        category: "social",
        href: "/event",
        icon: "fa-calendar-days",
        title: t.event.title,
        shortName: t.fitur.launcher_event,
        desc: t.event.subtitle,
        btnText: t.fitur.launch_btn,
      },
      {
        id: "birthday",
        category: "social",
        href: "/birthday",
        icon: "fa-cake-candles",
        title: pick("Ulang Tahun & Doa", "Cohort Birthdays", "أعياد ميلاد الدفعة"),
        shortName: pick("Ulang Tahun", "Birthdays", "أعياد الميلاد"),
        desc: pick(
          "Kalender ulang tahun alumni, kartu ucapan interaktif, dan kirim doa via WhatsApp.",
          "Cohort birthday calendar, interactive greeting cards, and blessings via WhatsApp.",
          "رزنامة أعياد ميلاد رفقاء الدفعة وبطاقات تهنئة ومشاركة الدعاء عبر واتساب."
        ),
        btnText: pick("Lihat Kalender", "Open Calendar", "فتح التقويم"),
      },
      {
        id: "tarbiyah",
        category: "social",
        href: "/tarbiyah",
        icon: "fa-handshake-angle",
        title: t.fitur.tarbiyah_title,
        shortName: t.fitur.launcher_tarbiyah,
        desc: t.fitur.tarbiyah_desc,
        btnText: t.fitur.tarbiyah_btn,
      },

      // --- KAS & USAHA ALUMNI (2) ---
      {
        id: "baitul-maal",
        category: "kas",
        href: "/baitul-maal",
        icon: "fa-hand-holding-dollar",
        title: t.fitur.baitul_title,
        shortName: t.fitur.launcher_baitul,
        desc: t.fitur.baitul_desc,
        btnText: t.fitur.baitul_btn,
        badge: pick("Transparan", "Verified", "شفاف"),
      },
      {
        id: "syndicate",
        category: "kas",
        href: "/syndicate",
        icon: "fa-briefcase",
        title: pick("Jejaring Bisnis Alumni", "Alumni Business Directory", "دليل مشاريع الخريجين"),
        shortName: pick("Bisnis Alumni", "Businesses", "دليل الأعمال"),
        desc: pick(
          "Katalog wirausaha alumni, produk & jasa sahabat seangkatan, dan kolaborasi usaha.",
          "Alumni entrepreneurship catalog, member businesses, and collaborative ventures.",
          "دليل مشاريع وريادة أعمال رفقاء الدفعة والمنتجات والخدمات وفرص التعاون."
        ),
        btnText: pick("Jelajahi Usaha", "Explore Businesses", "استعراض الأعمال"),
      },

      // --- IBADAH & KEILMUAN (9) ---
      {
        id: "quran",
        category: "spiritual",
        href: "/quran",
        icon: "fa-book-quran",
        title: pick(
          "Al-Qur'an 30 Juz & Khatam",
          "Al-Qur'an 30 Juz & Khatam",
          "القرآن الكريم والختمة"
        ),
        shortName: t.fitur.launcher_quran,
        desc: pick(
          "Mushaf 30 Juz standar Kemenag RI, audio 6 Qari, tafsir, serta papan Khatam Bersama 30 Juz.",
          "30-Juz Mushaf with 6 Qari recitations, translation, tafsir, and live cohort Khatam board.",
          "مصحف ٣٠ جزءاً بتلاوة ٦ قراء وتفسير ولوحة الختمة الجماعية المباشرة للدفعة."
        ),
        btnText: pick("Buka Mushaf", "Open Mushaf", "فتح المصحف"),
        badge: pick("30 Juz + Khatam", "30 Juz + Khatam", "٣٠ جزءاً + ختمة"),
      },
      {
        id: "kiblat",
        category: "spiritual",
        href: "/kiblat",
        icon: "fa-compass",
        title: t.fitur.quick_kiblat_title,
        shortName: t.fitur.launcher_kiblat,
        desc: t.fitur.quick_kiblat_desc,
        btnText: t.fitur.quick_kiblat_btn,
        badge: pick("Kompas GPS", "GPS Compass", "بوصلة القبلة"),
      },
      {
        id: "matsurat",
        category: "spiritual",
        href: "/matsurat",
        icon: "fa-hands-praying",
        title: pick(
          "Al-Ma'tsurat Pagi & Petang",
          "Al-Ma'tsurat Morning & Evening",
          "أذكار المأثورات"
        ),
        shortName: t.fitur.launcher_matsurat,
        desc: pick(
          "Dzikir pagi dan petang (Sughro & Kubro) dilengkapi penghitung haptic, audio, dan doa rabithah.",
          "Morning and evening Al-Ma'tsurat dhikr with haptic counter, audio, and rabithah prayer.",
          "أذكار الصباح والمساء (الصغرى والكبرى) مع عداد تفاعلي وتلاوة صوتية ودعاء الرابطة."
        ),
        btnText: pick("Buka Al-Ma'tsurat", "Open Al-Ma'tsurat", "فتح المأثورات"),
      },
      {
        id: "tasbih",
        category: "spiritual",
        href: "/tasbih",
        icon: "fa-gem",
        title: pick("Tasbih Digital Haptic", "Digital Haptic Tasbih", "السبحة الرقمية"),
        shortName: t.fitur.launcher_tasbih,
        desc: pick(
          "Penghitung dzikir harian dengan getaran lembut, target 33/99, dan kumpulan wirid.",
          "Daily dhikr counter with gentle haptic feedback, 33/99 targets, and curated wirid.",
          "عداد أذكار يومي باهتزاز لطيف وأهداف ٣٣ و٩٩ ومجموعة أوراد مأثورة."
        ),
        btnText: pick("Mulai Dzikir", "Start Dhikr", "ابدأ الذكر"),
      },
      {
        id: "asmaul-husna",
        category: "spiritual",
        href: "/asmaul-husna",
        icon: "fa-certificate",
        title: pick("99 Asmaul Husna & Tadabbur", "99 Names of Allah", "أسماء الله الحسنى ٩٩"),
        shortName: t.fitur.launcher_asmaul,
        desc: pick(
          "99 Nama Allah SWT lengkap dengan arti, dalil Al-Qur'an, mode tasbih, dan murattal.",
          "99 Beautiful Names of Allah with meanings, Qur'anic references, tasbih mode, and audio.",
          "أسماء الله الحسنى الـ ٩٩ مع معانيها وأدلتها القرآنية ووضع التسبيح والتلاوة."
        ),
        btnText: pick("Buka Asmaul Husna", "Explore Names", "استعراض الأسماء"),
      },
      {
        id: "mahfuzhat",
        category: "spiritual",
        href: "/mahfuzhat",
        icon: "fa-feather-pointed",
        title: pick("Mahfuzhat & Hikmah Santri", "Mahfuzhat & Maxims", "المحفوظات والحكم"),
        shortName: t.fitur.launcher_mahfuzhat,
        desc: pick(
          "Kumpulan kata mutiara klasik pesantren, kuis sambung hafalan, dan kartu kutipan siap bagikan.",
          "Classic pesantren aphorisms, memorization quiz, and shareable quote cards.",
          "مجموعة من الحكم والأمثال التراثية واختبار الحفظ وبطاقات اقتباس جاهزة للمشاركة."
        ),
        btnText: pick("Buka Mahfuzhat", "Open Mahfuzhat", "فتح المحفوظات"),
      },
      {
        id: "sirah",
        category: "spiritual",
        href: "/sirah",
        icon: "fa-map-location-dot",
        title: pick("Sirah Nabawiyah & Peta Jejak", "Prophetic Sirah & Map", "السيرة النبوية والخريطة"),
        shortName: t.fitur.launcher_sirah,
        desc: pick(
          "Peta interaktif dan kronologi peristiwa penting kehidupan Rasulullah SAW di Makkah dan Madinah.",
          "Interactive cartography map and timeline of key milestones in Makkah and Madinah.",
          "خريطة تفاعلية وتسلسل زمني لأبرز محطات السيرة النبوية في مكة والمدينة."
        ),
        btnText: pick("Buka Peta Sirah", "Open Sirah Map", "فتح خريطة السيرة"),
      },
      {
        id: "majlis",
        category: "spiritual",
        href: "/majlis",
        icon: "fa-microphone-lines",
        title: t.fitur.majlis_title,
        shortName: t.fitur.launcher_majlis,
        desc: t.fitur.majlis_desc,
        btnText: t.fitur.majlis_btn,
      },
      {
        id: "multazam",
        category: "spiritual",
        href: "/multazam",
        icon: "fa-kaaba",
        title: pick("Dinding Doa & Pas Acara", "Prayer Wall & Event Pass", "حائط الدعاء وبطاقة الحضور"),
        shortName: t.fitur.launcher_multazam,
        desc: pick(
          "Ruang kirim untaian doa sesama alumni beserta kartu pass digital untuk acara yang Anda hadiri.",
          "Shared alumni prayer wall alongside your downloadable digital pass for confirmed events.",
          "حائط ابتهالات متبادلة بين الإخوة مع بطاقة حضور رقمية للفعاليات المؤكدة."
        ),
        btnText: pick("Buka Dinding Doa", "Open Prayer Wall", "فتح حائط الدعاء"),
      },

      // --- MEDIA, ARSIP & UTILITAS (4) ---
      {
        id: "photobooth",
        category: "explore",
        href: "/photobooth",
        icon: "fa-camera-retro",
        title: t.fitur.photobooth_title,
        shortName: t.fitur.launcher_photobooth,
        desc: t.fitur.photobooth_desc,
        btnText: t.fitur.photobooth_btn,
        badge: pick("Studio", "Studio", "استوديو"),
      },
      {
        id: "wasiat",
        category: "explore",
        href: "/wasiat",
        icon: "fa-scroll",
        title: t.fitur.wasiat_title,
        shortName: t.fitur.launcher_wasiat,
        desc: t.fitur.wasiat_desc,
        btnText: t.fitur.wasiat_btn,
      },
      {
        id: "download",
        category: "explore",
        href: "/download",
        icon: "fa-mobile-screen-button",
        title: pick("Pasang Aplikasi & APK", "Install App & APK", "تثبيت التطبيق والـ APK"),
        shortName: pick("Unduh APK", "Install App", "تنزيل التطبيق"),
        desc: pick(
          "Unduh aplikasi Android (.apk) atau pasang portal web ke layar utama iPhone & PWA.",
          "Download the Android APK or install the web portal onto iPhone & PWA home screens.",
          "حمّل تطبيق أندرويد (APK) أو ثبّت البوابة على الشاشة الرئيسية لهواتف آيفون وأندرويد."
        ),
        btnText: pick("Buka Pusat Unduhan", "Open Download Center", "مركز التنزيل"),
      },
      {
        id: "panduan",
        category: "explore",
        href: "/panduan",
        icon: "fa-circle-question",
        title: t.panduan.title,
        shortName: t.fitur.launcher_panduan,
        desc: t.panduan.subtitle,
        btnText: t.fitur.panduan_btn,
      },
    ],
    [t, pick]
  );

  const CATEGORIES = useMemo(
    () => [
      { id: "all", label: t.fitur.cat_all, icon: "fa-solid fa-layer-group" },
      { id: "social", label: t.fitur.cat_social, icon: "fa-solid fa-users" },
      {
        id: "kas",
        label: pick("Kas & Usaha", "Treasury & Business", "بيت المال والأعمال"),
        icon: "fa-solid fa-hand-holding-dollar",
      },
      { id: "spiritual", label: t.fitur.cat_spiritual, icon: "fa-solid fa-kaaba" },
      {
        id: "explore",
        label: pick("Media & Utilitas", "Media & Utilities", "الوسائط والأدوات"),
        icon: "fa-solid fa-shapes",
      },
    ],
    [t, pick]
  );

  const categoryCounts = useMemo(() => {
    const counts: Record<string, number> = {
      all: PORTAL_FEATURES.length,
      social: 0,
      kas: 0,
      spiritual: 0,
      explore: 0,
    };
    PORTAL_FEATURES.forEach((f) => {
      counts[f.category] = (counts[f.category] || 0) + 1;
    });
    return counts;
  }, [PORTAL_FEATURES]);

  const normalizedQuery = searchQuery.trim().toLowerCase();

  const filteredFeatures = useMemo(
    () =>
      PORTAL_FEATURES.filter((item) => {
        const matchCategory = selectedCategory === "all" || item.category === selectedCategory;
        if (!matchCategory) return false;
        if (!normalizedQuery) return true;
        return (
          item.title.toLowerCase().includes(normalizedQuery) ||
          item.shortName.toLowerCase().includes(normalizedQuery) ||
          item.desc.toLowerCase().includes(normalizedQuery) ||
          item.href.toLowerCase().includes(normalizedQuery)
        );
      }),
    [PORTAL_FEATURES, selectedCategory, normalizedQuery]
  );

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (normalizedQuery && filteredFeatures.length > 0) {
      router.push(filteredFeatures[0].href);
      return;
    }
    if (searchQuery.trim()) {
      router.push(`/direktori?search=${encodeURIComponent(searchQuery.trim())}`);
    } else {
      router.push("/direktori");
    }
  };

  // Entrance animations once on mount (uses viewport breakpoint, respects reduced-motion)
  useEffect(() => {
    document.body.classList.add("page-fitur");
    const reducedMotion = window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches;
    const isMobileViewport = window.innerWidth <= 900;

    const ctx = gsap.context(() => {
      if (reducedMotion) return;
      if (!isMobileViewport) {
        gsap.from(".desktop-header", { opacity: 0, y: -18, duration: 0.6, ease: "power3.out", clearProps: "all" });
        gsap.from(".desktop-controls-bar", { opacity: 0, y: -10, duration: 0.5, delay: 0.08, ease: "power2.out", clearProps: "all" });
        gsap.from(".desktop-card", {
          opacity: 0,
          y: 18,
          duration: 0.45,
          stagger: 0.025,
          ease: "power2.out",
          clearProps: "all",
        });
      } else {
        gsap.from(".mobile-bento-card", {
          opacity: 0,
          y: 14,
          duration: 0.4,
          stagger: 0.035,
          ease: "power2.out",
          clearProps: "all",
        });
      }
    });

    return () => {
      document.body.classList.remove("page-fitur");
      ctx.revert();
    };
  }, []);

  // Subtle 3D tilt only on fine-pointer desktop viewports; cleans up cleanly when filter changes
  useEffect(() => {
    const reducedMotion = window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches;
    const finePointer = window.matchMedia?.("(hover: hover) and (pointer: fine)")?.matches;
    if (reducedMotion || !finePointer || window.innerWidth <= 900) return;

    cardsRef.current.length = filteredFeatures.length;
    const cleanups: Array<() => void> = [];

    cardsRef.current.forEach((card) => {
      if (!card) return;

      const onMove = (e: MouseEvent) => {
        const rect = card.getBoundingClientRect();
        const x = e.clientX - rect.left;
        const y = e.clientY - rect.top;
        const rotateX = ((y - rect.height / 2) / (rect.height / 2)) * -5;
        const rotateY = ((x - rect.width / 2) / (rect.width / 2)) * 5;
        card.style.transform = `perspective(1000px) rotateX(${rotateX}deg) rotateY(${rotateY}deg) translateY(-2px)`;
        card.style.transition = "none";
      };

      const onLeave = () => {
        card.style.transition = "transform 0.35s cubic-bezier(0.25, 1, 0.5, 1)";
        card.style.transform = "perspective(1000px) rotateX(0deg) rotateY(0deg) translateY(0)";
      };

      card.addEventListener("mousemove", onMove, { passive: true });
      card.addEventListener("mouseleave", onLeave, { passive: true });
      cleanups.push(() => {
        card.removeEventListener("mousemove", onMove);
        card.removeEventListener("mouseleave", onLeave);
        card.style.transform = "";
        card.style.transition = "";
      });
    });

    return () => {
      cleanups.forEach((fn) => fn());
    };
  }, [filteredFeatures]);

  return (
    <div className="vault-wrapper" dir={dir}>
      {/* =========================================================================
          1. MOBILE VIEW: COMPACT BENTO HUB + CURATED APP DRAWER (<= 900PX)
          ========================================================================= */}
      <div className="mobile-widget-hub">
        {/* WIDGET 1: PROFIL & AKSES CEPAT */}
        <div className="mobile-bento-card widget-profile-card">
          <div className="widget-profile-header">
            <img
              src={avatarUrl}
              alt={pick("Profil", "Profile", "الملف الشخصي")}
              className="widget-avatar"
              onError={(e) => {
                e.currentTarget.onerror = null;
                e.currentTarget.src = getAvatarFallback(
                  userProfile?.nama_panggilan || userProfile?.nama_lengkap || "A"
                );
              }}
            />
            <div className="widget-profile-info">
              <div className="widget-greeting">{t.fitur.greeting_ahlan}</div>
              <h2 className="widget-user-name">
                {userProfile?.nama_panggilan || userProfile?.nama_lengkap || pick("Sahabat", "Friend", "صديق")}
              </h2>
              <div className="widget-badge-row">
                <span className="widget-gelar-badge" style={{ background: badgeColor }}>
                  <i className={badgeIcon}></i> {gelar}
                </span>
                <span className="widget-points-badge">
                  {points.toLocaleString("id-ID")} <small>{t.fitur.points_unit}</small>
                </span>
              </div>
            </div>
          </div>

          <div className="widget-profile-actions">
            <Link href="/sovereign" className="widget-action-btn primary">
              <i className="fa-solid fa-id-card"></i>
              <span>{pick("KTA 3D", "3D ID", "بطاقة 3D")}</span>
            </Link>
            <Link href="/scanner" className="widget-action-btn secondary">
              <i className="fa-solid fa-qrcode"></i>
              <span>{pick("Pindai QR", "Scan QR", "مسح QR")}</span>
            </Link>
            <Link href="/profil" className="widget-action-btn tertiary" aria-label={t.sidebar.profile}>
              <i className="fa-solid fa-gear"></i>
            </Link>
          </div>

          <div className="widget-quick-prefs">
            <div
              className="widget-lang-group"
              role="group"
              aria-label={pick("Bahasa", "Language", "اللغة")}
            >
              <span className="widget-prefs-label">
                <i className="fa-solid fa-globe"></i> {pick("Bahasa", "Lang", "اللغة")}
              </span>
              {(["id", "en", "ar"] as const).map((code) => (
                <button
                  key={code}
                  type="button"
                  onClick={() => {
                    if (typeof navigator !== "undefined" && navigator.vibrate) navigator.vibrate(12);
                    setLocale(code);
                  }}
                  className={`widget-pref-pill ${locale === code ? "active" : ""}`}
                >
                  {code.toUpperCase()}
                </button>
              ))}
            </div>
            <button
              type="button"
              className="widget-guide-pill"
              onClick={() => {
                if (typeof navigator !== "undefined" && navigator.vibrate) navigator.vibrate(15);
                window.dispatchEvent(new CustomEvent("expedient-open-guide"));
              }}
            >
              <i className="fa-solid fa-circle-question"></i>
              <span>{pick("Panduan", "Help", "مساعدة")}</span>
            </button>
          </div>
        </div>

        {/* ROW 2: KAS BAITUL MAAL & ULANG TAHUN */}
        <div className="mobile-bento-row">
          <Link href="/baitul-maal" className="mobile-bento-card widget-kas-card">
            <div className="widget-card-top">
              <div className="widget-card-icon kas">
                <i className="fa-solid fa-hand-holding-dollar"></i>
              </div>
              <span className={`widget-status-pill ${kasWidget.hasPaidThisMonth ? "paid" : "unpaid"}`}>
                {kasWidget.hasPaidThisMonth
                  ? pick("Lunas", "Paid", "مدفوع")
                  : pick("Belum Infaq", "Unpaid", "غير مدفوع")}
              </span>
            </div>
            <div className="widget-kas-amount">{formatRupiah(kasWidget.totalKas)}</div>
            <div className="widget-card-label">
              {pick("Saldo Kas Angkatan", "Cohort Treasury", "رصيد بيت المال")}
            </div>
            <div className="widget-card-footer-link">
              <span>
                {kasWidget.hasPaidThisMonth
                  ? pick("Lihat Transaksi", "Transactions", "المعاملات")
                  : pick("Bayar Infaq", "Contribute", "تبرع الآن")}
              </span>
              <i className={`fa-solid ${isRTL ? "fa-arrow-left" : "fa-arrow-right"}`}></i>
            </div>
          </Link>

          <Link
            href={birthdayWidget.today.length > 0 ? `/birthday/${birthdayWidget.today[0].id}` : "/birthday"}
            className="mobile-bento-card widget-bday-card"
          >
            <div className="widget-card-top">
              <div className="widget-card-icon bday">
                <i className="fa-solid fa-cake-candles"></i>
              </div>
              {birthdayWidget.today.length > 0 ? (
                <span className="widget-status-pill bday-active">
                  <i className="fa-solid fa-cake-candles" style={{ marginInlineEnd: "4px" }}></i>
                  {pick("Hari Ini", "Today", "اليوم")}
                </span>
              ) : (
                <span className="widget-status-pill bday-soon">
                  {pick("Bulan Ini", "This Month", "هذا الشهر")}
                </span>
              )}
            </div>

            {birthdayWidget.today.length > 0 ? (
              <>
                <div className="widget-bday-name">
                  {birthdayWidget.today[0].nama_panggilan || birthdayWidget.today[0].nama_lengkap}
                </div>
                <div className="widget-card-label">
                  {pick("Ulang Tahun Hari Ini", "Birthday Today", "عيد ميلاد اليوم")}
                </div>
                <div className="widget-card-footer-link">
                  <span>{pick("Kirim Doa", "Send Wishes", "إرسال دعاء")}</span>
                  <i className="fa-brands fa-whatsapp"></i>
                </div>
              </>
            ) : birthdayWidget.next ? (
              <>
                <div className="widget-bday-name">
                  {birthdayWidget.next.nama_panggilan || birthdayWidget.next.nama_lengkap}
                </div>
                <div className="widget-card-label">
                  {pick(
                    `Tgl ${birthdayWidget.next.day} (H-${birthdayWidget.next.daysLeft})`,
                    `Date ${birthdayWidget.next.day} (in ${birthdayWidget.next.daysLeft}d)`,
                    `${birthdayWidget.next.day} (متبقي ${birthdayWidget.next.daysLeft} يوم)`
                  )}
                </div>
                <div className="widget-card-footer-link">
                  <span>{pick("Lihat Kalender", "View Calendar", "عرض التقويم")}</span>
                  <i className={`fa-solid ${isRTL ? "fa-arrow-left" : "fa-arrow-right"}`}></i>
                </div>
              </>
            ) : (
              <>
                <div className="widget-bday-name" style={{ fontSize: "0.95rem" }}>
                  {pick("Semua Rekan", "All Peers", "جميع الزملاء")}
                </div>
                <div className="widget-card-label">
                  {pick("Kalender Ultah Angkatan", "Cohort Birthday Calendar", "تقويم أعياد ميلاد الدفعة")}
                </div>
                <div className="widget-card-footer-link">
                  <span>{pick("Buka Kalender", "Open Calendar", "فتح التقويم")}</span>
                  <i className={`fa-solid ${isRTL ? "fa-arrow-left" : "fa-arrow-right"}`}></i>
                </div>
              </>
            )}
          </Link>
        </div>

        {/* ROW 3: AGENDA TERDEKAT (LIVE) & KHATAM BERSAMA */}
        {nearestEvent ? (
          <Link href="/event" className="mobile-bento-card widget-event-card">
            <div className="widget-event-badge-row">
              <span className="widget-event-countdown">
                <i className="fa-regular fa-clock"></i>{" "}
                {eventDaysLeft !== null
                  ? eventDaysLeft === 0
                    ? pick("Hari Ini!", "Today!", "اليوم!")
                    : pick(`H-${eventDaysLeft}`, `In ${eventDaysLeft}d`, `متبقي ${eventDaysLeft} يوم`)
                  : pick("Segera", "Soon", "قريباً")}
              </span>
              <span className="widget-event-tag">{pick("Agenda Terdekat", "Upcoming Event", "الحدث القادم")}</span>
            </div>
            <h3 className="widget-event-title">{nearestEvent.title}</h3>
            <div className="widget-event-meta">
              <span>
                <i className="fa-regular fa-calendar"></i> {eventDateFormatted}
              </span>
              {nearestEvent.location && (
                <span>
                  <i className="fa-solid fa-location-dot"></i> {nearestEvent.location}
                </span>
              )}
            </div>
          </Link>
        ) : (
          <Link href="/quran?tab=khataman" className="mobile-bento-card widget-event-card widget-khatam-card">
            <div className="widget-event-badge-row">
              <span className="widget-event-countdown khatam-countdown">
                <i className="fa-solid fa-book-quran"></i> One Member One Juz
              </span>
              <span className="widget-event-tag khatam-tag">Live Tracker</span>
            </div>
            <h3 className="widget-event-title khatam-title">
              {pick("Khatam Bersama Angkatan 43", "Cohort 43 Group Khatam", "ختمة جماعية للدفعة 43")}
            </h3>
            <div className="widget-event-meta widget-khatam-meta">
              <span className="khatam-subtext">
                <i className="fa-solid fa-circle-check khatam-check-icon"></i>
                {pick("Ambil & Selesaikan Juz Anda", "Claim & Complete Your Juz", "اختر وأكمل جزأك")}
              </span>
              <div className="widget-card-footer-link khatam-link">
                <span>{pick("Buka Papan", "Open Board", "فتح اللوحة")}</span>
                <i className={`fa-solid ${isRTL ? "fa-arrow-left" : "fa-arrow-right"}`}></i>
              </div>
            </div>
          </Link>
        )}

        {/* PENCARIAN FITUR & DIREKTORI */}
        <form onSubmit={handleSearchSubmit} className="mobile-bento-card widget-search-card">
          <i className="fa-solid fa-magnifying-glass search-icon"></i>
          <input
            type="text"
            placeholder={pick(
              "Cari fitur atau nama alumni...",
              "Search features or alumni...",
              "ابحث عن ميزة أو زميل..."
            )}
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="search-input"
            aria-label={pick("Cari fitur atau alumni", "Search features or alumni", "البحث عن الميزات أو الخريجين")}
          />
          {searchQuery && (
            <button
              type="button"
              className="search-clear-btn"
              onClick={() => setSearchQuery("")}
              aria-label={t.common.close}
            >
              <i className="fa-solid fa-xmark"></i>
            </button>
          )}
          <button
            type="button"
            className="search-btn"
            onClick={() =>
              router.push(
                searchQuery.trim()
                  ? `/direktori?search=${encodeURIComponent(searchQuery.trim())}`
                  : "/direktori"
              )
            }
          >
            {pick("Direktori", "Directory", "الدليل")}
          </button>
        </form>

        {/* MINI APP DRAWER (22 FITUR TERKURASI) */}
        <div className="mobile-apps-section">
          <div className="mobile-section-header">
            <h3 className="mobile-section-title">
              <i className="fa-solid fa-shapes"></i>{" "}
              {pick("Layanan Portal", "Portal Features", "خدمات البوابة")}
            </h3>
            <span className="mobile-section-counter">
              {filteredFeatures.length} {pick("Menu", "Menus", "قائمة")}
            </span>
          </div>

          <div className="mobile-category-strip" role="tablist">
            {CATEGORIES.map((cat) => (
              <button
                key={cat.id}
                type="button"
                role="tab"
                aria-selected={selectedCategory === cat.id}
                onClick={() => setSelectedCategory(cat.id)}
                className={`mobile-cat-pill ${selectedCategory === cat.id ? "active" : ""}`}
              >
                <i className={cat.icon}></i>
                <span>{cat.label}</span>
              </button>
            ))}
          </div>

          {filteredFeatures.length > 0 ? (
            <div className="mobile-app-grid">
              {filteredFeatures.map((app) => (
                <Link key={app.id} href={app.href} className="mobile-app-item">
                  <div className="mobile-app-icon-badge">
                    <i className={`fa-solid ${app.icon}`}></i>
                  </div>
                  <span className="mobile-app-name">{app.shortName}</span>
                </Link>
              ))}
            </div>
          ) : (
            <div className="mobile-apps-empty">
              <p>
                {pick(
                  `Tidak ada fitur bernama "${searchQuery}"`,
                  `No feature matched "${searchQuery}"`,
                  `لا توجد ميزة مطابقة لـ "${searchQuery}"`
                )}
              </p>
              <Link
                href={`/direktori?search=${encodeURIComponent(searchQuery.trim())}`}
                className="mobile-dir-fallback-btn"
              >
                <i className="fa-solid fa-address-book"></i>{" "}
                {pick(
                  `Cari "${searchQuery}" di Direktori Alumni`,
                  "Search in Alumni Directory",
                  "ابحث في دليل الخريجين"
                )}
              </Link>
            </div>
          )}
        </div>
      </div>

      {/* =========================================================================
          2. DESKTOP VIEW: STREAMLINED EDITORIAL VAULT (> 900PX)
          ========================================================================= */}
      <div className="desktop-vault-view">
        <div className="desktop-header">
          <div className="vault-emblem">
            <i className="fa-solid fa-cubes"></i>
          </div>
          <h1 className="desktop-title">{t.fitur.title}</h1>
          <p className="desktop-subtitle">{t.fitur.subtitle}</p>
        </div>

        {/* Category Filter + Instant Search Toolbar */}
        <div className="desktop-controls-bar">
          <div className="desktop-category-bar" role="tablist">
            {CATEGORIES.map((cat) => (
              <button
                key={cat.id}
                type="button"
                role="tab"
                aria-selected={selectedCategory === cat.id}
                onClick={() => setSelectedCategory(cat.id)}
                className={`category-pill-btn ${selectedCategory === cat.id ? "active" : ""}`}
              >
                <i className={cat.icon}></i>
                <span>{cat.label}</span>
                <span className="category-pill-count">{categoryCounts[cat.id] ?? 0}</span>
              </button>
            ))}
          </div>

          <form onSubmit={handleSearchSubmit} className="desktop-search-box">
            <i className="fa-solid fa-magnifying-glass desktop-search-icon" aria-hidden="true"></i>
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={pick("Cari fitur...", "Filter features...", "ابحث عن ميزة...")}
              className="desktop-search-input"
              aria-label={pick("Cari fitur", "Filter features", "البحث عن ميزة")}
            />
            {searchQuery && (
              <button
                type="button"
                className="desktop-search-clear"
                onClick={() => setSearchQuery("")}
                aria-label={t.common.close}
              >
                <i className="fa-solid fa-xmark"></i>
              </button>
            )}
          </form>
        </div>

        {/* Compact Architectural Grid */}
        {filteredFeatures.length > 0 ? (
          <div className="cinematic-grid">
            {filteredFeatures.map((item, idx) => (
              <Link
                key={item.id}
                href={item.href}
                className={`premium-card js-tilt-card desktop-card cat-${item.category}`}
                ref={(el) => {
                  cardsRef.current[idx] = el;
                }}
              >
                <div className="card-top-row">
                  <div className="card-icon-badge">
                    <i className={`fa-solid ${item.icon}`} aria-hidden="true"></i>
                  </div>
                  {item.badge && <span className="card-badge-tag">{item.badge}</span>}
                </div>

                <div className="card-content">
                  <h3 className="card-title">{item.title}</h3>
                  <p className="card-desc">{item.desc}</p>
                </div>

                <div className="launch-btn">
                  <span>{item.btnText}</span>
                  <i className={`fa-solid ${isRTL ? "fa-arrow-left-long" : "fa-arrow-right-long"}`}></i>
                </div>
              </Link>
            ))}
          </div>
        ) : (
          <div className="desktop-empty-state">
            <i className="fa-solid fa-magnifying-glass" aria-hidden="true"></i>
            <p>
              {pick(
                `Tidak ditemukan fitur untuk "${searchQuery}"`,
                `No feature matched "${searchQuery}"`,
                `لا توجد ميزة مطابقة لـ "${searchQuery}"`
              )}
            </p>
            <button
              type="button"
              className="desktop-reset-btn"
              onClick={() => {
                setSearchQuery("");
                setSelectedCategory("all");
              }}
            >
              {pick("Tampilkan Semua Fitur", "Show All Features", "عرض جميع الميزات")}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
