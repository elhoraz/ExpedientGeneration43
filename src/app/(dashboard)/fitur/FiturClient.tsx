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
  bg: string;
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

  // Curated 17 core features after consolidation (using original themed photography)
  const PORTAL_FEATURES: PortalFeature[] = useMemo(
    () => [
      // --- SOSIAL & ALUMNI (5) ---
      {
        id: "kta",
        category: "social",
        href: "/sovereign",
        bg: "https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?q=75&w=720&auto=format&fit=crop",
        icon: "fa-id-card",
        title: pick(
          "Kartu Alumni 3D & Pemindai QR",
          "3D Alumni ID & QR Scanner",
          "البطاقة ثلاثية الأبعاد وماسح QR"
        ),
        shortName: pick("KTA & Scan", "ID & Scan", "البطاقة والمسح"),
        desc: pick(
          "Identitas resmi KTA 3D interaktif, kode verifikasi QR, beserta kamera pemindai QR alumni dalam satu layar.",
          "Interactive 3D alumni ID card, verification QR code, and live alumni QR scanner in one showcase.",
          "بطاقة العضوية التفاعلية ثلاثية الأبعاد ورمز التحقق مع ماسح QR المدمج في واجهة واحدة."
        ),
        btnText: t.fitur.kta_btn,
        badge: pick("Identitas 3D + QR", "3D ID + QR", "هوية 3D + QR"),
      },
      {
        id: "chat",
        category: "social",
        href: "/chat",
        bg: "https://images.unsplash.com/photo-1529156069898-49953e39b3ac?q=75&w=720&auto=format&fit=crop",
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
        bg: "https://images.unsplash.com/photo-1524661135-423995f22d0b?q=75&w=720&auto=format&fit=crop",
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
        bg: "https://images.unsplash.com/photo-1511578314322-379afb476865?q=75&w=720&auto=format&fit=crop",
        icon: "fa-calendar-days",
        title: pick(
          "Agenda, Tiket & Dinding Doa",
          "Events, Pass & Prayer Wall",
          "الفعاليات والتذاكر وحائط الدعاء"
        ),
        shortName: t.fitur.launcher_event,
        desc: pick(
          "Jadwal acara reuni, RSVP kehadiran, kartu Pass QR digital, serta Dinding Doa alumni dalam satu halaman.",
          "Cohort gathering schedule, RSVP tracking, digital QR event pass, and shared alumni prayer wall.",
          "جدول الفعاليات وتأكيد الحضور وبطاقة الدخول الرقمية QR مع حائط الدعاء المتبادل للدفعة."
        ),
        btnText: t.fitur.launch_btn,
        badge: pick("Acara & Doa", "Events & Prayer", "فعاليات ودعاء"),
      },
      {
        id: "birthday",
        category: "social",
        href: "/birthday",
        bg: "https://images.unsplash.com/photo-1513151233558-d860c5398176?q=75&w=720&auto=format&fit=crop",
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

      // --- KAS & USAHA ALUMNI (2) ---
      {
        id: "baitul-maal",
        category: "kas",
        href: "/baitul-maal",
        bg: "https://images.unsplash.com/photo-1607604276583-eef5d076aa5f?q=75&w=720&auto=format&fit=crop",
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
        bg: "https://images.unsplash.com/photo-1441986300917-64674bd600d8?q=75&w=720&auto=format&fit=crop",
        icon: "fa-briefcase",
        title: pick(
          "Bisnis, Karir & Mentoring",
          "Business, Career & Mentoring",
          "الأعمال والمهن والإرشاد"
        ),
        shortName: pick("Bisnis & Karir", "Business & Career", "أعمال وإرشاد"),
        desc: pick(
          "Direktori wirausaha alumni, katalog jasa, pencocokan mentor senior, materi kajian, dan kolaborasi usaha.",
          "Alumni business directory, mentor matching, study materials, and entrepreneurial collaboration.",
          "دليل مشاريع الخريجين، التوفيق مع المرشدين، المواد التربوية، وفرص التعاون التجاري."
        ),
        btnText: pick("Buka Direktori", "Open Hub", "فتح الدليل"),
        badge: pick("Ekonomi + Karir", "Biz & Career", "أعمال ومهن"),
      },

      // --- IBADAH & KEILMUAN (7) ---
      {
        id: "quran",
        category: "spiritual",
        href: "/quran",
        bg: "https://images.unsplash.com/photo-1585036156171-384164a8c675?q=75&w=720&auto=format&fit=crop",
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
        bg: "https://images.unsplash.com/photo-1533227268428-f9ed0900fb3b?q=75&w=720&auto=format&fit=crop",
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
        bg: "https://images.unsplash.com/photo-1470252649378-9c29740c9fa8?q=75&w=720&auto=format&fit=crop",
        icon: "fa-hands-praying",
        title: pick(
          "Al-Ma'tsurat & Tasbih Digital",
          "Al-Ma'tsurat & Digital Tasbih",
          "المأثورات والسبحة الرقمية"
        ),
        shortName: t.fitur.launcher_matsurat,
        desc: pick(
          "Dzikir pagi-petang (Sughro & Kubro) lengkap dengan audio, doa rabithah, serta Tasbih Haptic 33/99.",
          "Morning & evening Al-Ma'tsurat dhikr with audio alongside an interactive 33/99 haptic digital tasbih.",
          "أذكار الصباح والمساء مع الصوت ودعاء الرابطة بالإضافة إلى سبحة رقمية تفاعلية ٣٣ و٩٩."
        ),
        btnText: pick("Mulai Dzikir", "Open Dhikr", "فتح الأذكار"),
        badge: pick("Dzikir + Tasbih", "Dhikr + Tasbih", "أذكار + سبحة"),
      },
      {
        id: "asmaul-husna",
        category: "spiritual",
        href: "/asmaul-husna",
        bg: "https://images.unsplash.com/photo-1542816417-0983c9c9ad53?q=75&w=720&auto=format&fit=crop",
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
        bg: "https://images.unsplash.com/photo-1544716278-ca5e3f4abd8c?q=75&w=720&auto=format&fit=crop",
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
        bg: "https://images.unsplash.com/photo-1509316975850-ff9c5deb0cd9?q=75&w=720&auto=format&fit=crop",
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
        bg: "https://images.unsplash.com/photo-1584551246679-0daf3d275d0f?q=75&w=720&auto=format&fit=crop",
        icon: "fa-microphone-lines",
        title: t.fitur.majlis_title,
        shortName: t.fitur.launcher_majlis,
        desc: t.fitur.majlis_desc,
        btnText: t.fitur.majlis_btn,
      },

      // --- MEDIA, ARSIP & UTILITAS (3) ---
      {
        id: "photobooth",
        category: "explore",
        href: "/photobooth",
        bg: "https://images.unsplash.com/photo-1526170375885-4d8ecf77b99f?q=75&w=720&auto=format&fit=crop",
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
        bg: "https://images.unsplash.com/photo-1589829545856-d10d557cf95f?q=75&w=720&auto=format&fit=crop",
        icon: "fa-scroll",
        title: t.fitur.wasiat_title,
        shortName: t.fitur.launcher_wasiat,
        desc: t.fitur.wasiat_desc,
        btnText: t.fitur.wasiat_btn,
      },
      {
        id: "panduan",
        category: "explore",
        href: "/panduan",
        bg: "https://images.unsplash.com/photo-1456513080510-7bf3a84b82f8?q=75&w=720&auto=format&fit=crop",
        icon: "fa-circle-question",
        title: pick(
          "Panduan & Pasang Aplikasi",
          "Guides & Install App",
          "الدليل وتثبيت التطبيق"
        ),
        shortName: pick("Panduan & APK", "Help & App", "الدليل والتطبيق"),
        desc: pick(
          "Dokumentasi fitur lengkap, FAQ alumni, serta pusat unduhan APK Android & pasang aplikasi PWA.",
          "Complete portal guides, alumni FAQ, plus Android APK & PWA installation instructions.",
          "دليل شامل لاستخدام الميزات والأسئلة الشائعة بالإضافة إلى تثبيت تطبيق أندرويد و PWA."
        ),
        btnText: t.fitur.panduan_btn,
        badge: pick("Bantuan + APK", "Guide + App", "دليل + تطبيق"),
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
        const rotateX = ((y - rect.height / 2) / (rect.height / 2)) * -10;
        const rotateY = ((x - rect.width / 2) / (rect.width / 2)) * 10;
        card.style.transform = `perspective(1000px) rotateX(${rotateX}deg) rotateY(${rotateY}deg) scale3d(1.02, 1.02, 1.02)`;
        card.style.transition = "none";
      };

      const onLeave = () => {
        card.style.transition = "transform 0.5s cubic-bezier(0.25, 1, 0.5, 1)";
        card.style.transform = "perspective(1000px) rotateX(0deg) rotateY(0deg) scale3d(1, 1, 1)";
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
            <Link href="/sovereign?scan=1" className="widget-action-btn secondary">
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

        {/* MINI APP DRAWER (17 FITUR TERKURASI) */}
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
          2. DESKTOP VIEW: THE SOVEREIGN 3D VAULT (> 900PX)
          ========================================================================= */}
      <div className="desktop-vault-view">
        <div className="desktop-header">
          <div className="vault-emblem">
            <i className="fa-solid fa-shield-halved"></i>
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

        {/* Cinematic 3D Vault Grid */}
        {filteredFeatures.length > 0 ? (
          <div className="cinematic-grid">
            {filteredFeatures.map((item, idx) => (
              <Link
                key={item.id}
                href={item.href}
                className="premium-card js-tilt-card desktop-card"
                ref={(el) => {
                  cardsRef.current[idx] = el;
                }}
              >
                <div className="card-bg">
                  <img
                    src={item.bg}
                    alt=""
                    loading="lazy"
                    decoding="async"
                    className="card-bg-img"
                  />
                </div>
                <div className="card-glow-layer"></div>
                {item.badge && <div className="card-badge-tag">{item.badge}</div>}
                <i className={`fa-solid ${item.icon} card-icon`} aria-hidden="true"></i>
                <div className="card-content">
                  <h3 className="card-title">{item.title}</h3>
                  <p className="card-desc">{item.desc}</p>
                  <div className="launch-btn">
                    <span>{item.btnText}</span>
                    <i className={`fa-solid ${isRTL ? "fa-arrow-left-long" : "fa-arrow-right-long"}`} aria-hidden="true"></i>
                  </div>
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
