"use client";

import { useState, useEffect } from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import "@/app/landing.css";
import { useLanguage } from "@/lib/i18n/LanguageContext";
import { createClient } from "@/lib/supabase/client";
import { getAppEntryRedirectPath, isAppModeClient } from "@/lib/appShell";
import ThemeToggle from "@/components/layout/ThemeToggle";
import LanguageSwitcher from "@/components/layout/LanguageSwitcher";
import TiltCard from "@/components/features/TiltCard";
import HeritageVideoPlayer from "@/components/features/HeritageVideoPlayer";
import CelestialParticles from "@/components/landing/CelestialParticles";
import HistoryTimeline from "@/components/landing/HistoryTimeline";
import WisdomAsatidz from "@/components/landing/WisdomAsatidz";
import AppMockupShowcase from "@/components/landing/AppMockupShowcase";
import MobileDrawer from "@/components/landing/MobileDrawer";
import ScrollToTopIndicator from "@/components/landing/ScrollToTopIndicator";
import DailyWisdomWidget from "@/components/landing/DailyWisdomWidget";
import PolaroidMemories from "@/components/landing/PolaroidMemories";
import AnimatedStatsRibbon from "@/components/landing/AnimatedStatsRibbon";
import ScrollyManifesto from "@/components/landing/ScrollyManifesto";
import ScrollRevealInit from "@/components/landing/ScrollRevealInit";
import GlobalMouseSpotlight from "@/components/landing/GlobalMouseSpotlight";
import ArabesqueWatermark from "@/components/landing/ArabesqueWatermark";

interface LandingContentProps {
  totalAlumni: number;
  cms?: any[];
}

// Helper function to get content from CMS array with fallback
function getCms(contents: any[] | undefined, key: string, defaultValue: string) {
  if (!contents) return defaultValue;
  const item = contents.find((c: any) => c.content_key === key);
  return item ? item.content_value : defaultValue;
}

export default function LandingContent({ totalAlumni, cms = [] }: LandingContentProps) {
  const { t, locale, isRTL } = useLanguage();
  const router = useRouter();
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);
  const [activeSection, setActiveSection] = useState<string>("beranda");
  const currentYear = new Date().getFullYear();

  // Client fallback for already-pinned PWA icons / native shells without ?source=pwa:
  // Normal web browser visitors always stay on the full landing page.
  useEffect(() => {
    if (!isAppModeClient()) return;
    let active = true;
    const routeAppShell = async () => {
      try {
        const supabase = createClient();
        const { data } = await supabase.auth.getUser();
        if (!active) return;
        router.replace(getAppEntryRedirectPath(Boolean(data?.user)));
      } catch {
        if (active) router.replace("/login");
      }
    };
    void routeAppShell();
    return () => {
      active = false;
    };
  }, [router]);

  // Manage page-landing class on body and html
  useEffect(() => {
    document.body.classList.add("page-landing");
    document.documentElement.classList.add("page-landing");

    return () => {
      document.body.classList.remove("page-landing");
      document.documentElement.classList.remove("page-landing");
    };
  }, []);

  // Smooth scroll handler for anchor links within landing-wrapper
  useEffect(() => {
    const handleAnchorClick = (e: MouseEvent) => {
      const target = (e.target as HTMLElement).closest("a");
      if (!target) return;
      const href = target.getAttribute("href");
      if (href && href.startsWith("#") && href.length > 1) {
        const targetId = href.substring(1);
        const targetEl = document.getElementById(targetId);
        const wrapper = document.querySelector(".landing-wrapper") as HTMLElement | null;
        if (targetEl && wrapper) {
          e.preventDefault();
          const reduceMotion = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
          wrapper.scrollTo({
            top: targetEl.offsetTop - 70,
            behavior: reduceMotion ? "auto" : "smooth",
          });
        }
      }
    };

    document.addEventListener("click", handleAnchorClick);
    return () => document.removeEventListener("click", handleAnchorClick);
  }, []);

  // Real-time Scrollspy for Navigation and Mobile Drawer
  useEffect(() => {
    const sectionIds = ["beranda", "sejarah", "nasehat", "almamater", "aplikasi", "ekosistem"];
    const handleScrollSpy = () => {
      const wrapper = document.querySelector(".landing-wrapper") as HTMLElement | null;
      const currentScroll = wrapper ? wrapper.scrollTop : (window.scrollY || 0);
      const scrollPos = currentScroll + 160;

      for (let i = sectionIds.length - 1; i >= 0; i--) {
        const id = sectionIds[i];
        const el = document.getElementById(id);
        if (el) {
          const top = wrapper ? el.offsetTop : (el.getBoundingClientRect().top + window.scrollY);
          if (scrollPos >= top) {
            setActiveSection(id);
            break;
          }
        }
      }
    };

    const wrapper = document.querySelector(".landing-wrapper") as HTMLElement | null;
    if (wrapper) wrapper.addEventListener("scroll", handleScrollSpy, { passive: true });
    window.addEventListener("scroll", handleScrollSpy, { passive: true, capture: true });
    handleScrollSpy();

    return () => {
      if (wrapper) wrapper.removeEventListener("scroll", handleScrollSpy);
      window.removeEventListener("scroll", handleScrollSpy, { capture: true });
    };
  }, []);

  const shareWaUrl = `https://api.whatsapp.com/send?text=${encodeURIComponent(t?.cta?.share_wa_text || "Expedient 43 - Pondok Modern Arrisalah")}`;

  return (
    <>
      {/* Dynamic Ambient Mouse Cursor Glow for Desktop */}
      <GlobalMouseSpotlight />

      {/* Majestic Rotating 8-Point Islamic Star Watermark */}
      <ArabesqueWatermark />

      {/* Scroll Reveal Observer for Dynamic Page Entrances */}
      <ScrollRevealInit />

      {/* ====== FLOATING ISLAND NAVIGATION BAR ====== */}
      <header className="landing-nav-island">
        <Link href="/" className="nav-brand">
          <div className="nav-logo-wrap">
            <Image
              src="/images/logo-utuh.webp"
              alt="Logo Expedient 43"
              width={34}
              height={34}
              priority
              className="nav-logo-img"
            />
          </div>
          <div className="nav-brand-text">
            <span className="brand-title">EXPEDIENT 43</span>
            <span className="brand-subtitle">{t?.nav?.brand_sub}</span>
          </div>
        </Link>

        {/* Desktop Nav Links with Active Indicator (Hick's Law: 4 core anchors) */}
        <nav className="nav-links">
          <a href="#sejarah" className={`nav-link ${activeSection === "sejarah" ? "active" : ""}`}>
            {t?.nav?.sejarah}
          </a>
          <a href="#nasehat" className={`nav-link ${activeSection === "nasehat" ? "active" : ""}`}>
            {t?.nav?.nasehat}
          </a>
          <a href="#almamater" className={`nav-link ${activeSection === "almamater" ? "active" : ""}`}>
            {t?.nav?.almamater}
          </a>
          <a href="#ekosistem" className={`nav-link ${activeSection === "ekosistem" ? "active" : ""}`}>
            {t?.nav?.ecosystem}
          </a>
        </nav>

        <div className="nav-actions">
          {/* Quick Search Trigger Icon */}
          <button
            type="button"
            className="nav-search-trigger"
            onClick={() => {
              if (typeof navigator !== "undefined" && navigator.vibrate) navigator.vibrate(8);
              window.dispatchEvent(new KeyboardEvent("keydown", { key: "k", ctrlKey: true }));
            }}
            title={locale === "ar" ? "بحث سريع (Ctrl+K)" : locale === "en" ? "Quick Search (Ctrl+K)" : "Pencarian Instan (Ctrl+K)"}
            aria-label={locale === "ar" ? "بحث سريع" : locale === "en" ? "Quick Search" : "Cari Cepat"}
          >
            <i className="fa-solid fa-magnifying-glass" aria-hidden="true"></i>
          </button>

          {/* Desktop Language Switcher */}
          <div className="landing-desktop-lang">
            <LanguageSwitcher variant="pill" />
          </div>

          {/* Desktop Theme Toggle */}
          <ThemeToggle />

          {/* Visual Separator (Law of Proximity & Grouping) */}
          <div className="nav-action-divider" aria-hidden="true"></div>

          {/* Secondary Action: Login */}
          <Link href="/login" className="nav-login-link" title={t?.hero?.cta_login}>
            <i className="fa-solid fa-circle-user" aria-hidden="true"></i>
            <span>{t?.nav?.login}</span>
          </Link>

          {/* Primary Action Button: Fitts's Law Distinct Golden CTA */}
          <Link href="/beranda" className="nav-btn-portal" id="navCtaExplore">
            <span>{t?.nav?.explore_museum}</span>
            <i className={`fa-solid ${isRTL ? "fa-arrow-left" : "fa-arrow-right"}`} aria-hidden="true"></i>
          </Link>

          {/* Mobile Hamburger Button */}
          <button
            type="button"
            className="nav-hamburger-btn"
            onClick={() => {
              if (typeof navigator !== "undefined" && navigator.vibrate) navigator.vibrate(8);
              setIsDrawerOpen(true);
            }}
            aria-label={t?.nav?.open_nav}
          >
            <i className="fa-solid fa-bars-staggered" aria-hidden="true"></i>
          </button>
        </div>
      </header>

      {/* Mobile Drawer Sheet with Active Section Sync */}
      <MobileDrawer
        isOpen={isDrawerOpen}
        onClose={() => setIsDrawerOpen(false)}
        activeSection={activeSection}
      />

      <main className="landing-wrapper">
        {/* ====== HERO SECTION ====== */}
        <section className="landing-content" id="beranda">
          {/* 60 FPS Lightweight Celestial Canvas Background */}
          <CelestialParticles />

          {/* Almamater Dignified Tag */}
          <div className="tuku-heritage-badge">
            <span className="badge-bullet">•</span>
            <span>{locale === "ar" ? "معهد الرسالة الحديث · دفعة ٢٠٢٥" : locale === "en" ? "ARRISALAH MODERN BOARDING SCHOOL · CLASS OF 2025" : "PONDOK MODERN ARRISALAH · ALUMNI 2025"}</span>
          </div>

          {/* Clean Logo with Interactive Embossed Pesantren Stamp */}
          <div className="tuku-logo-wrapper">
            <Image
              src={getCms(cms, "landing_hero_image", "/images/logo-utuh.webp")}
              alt="Expedient Generation 43"
              width={150}
              height={150}
              priority
              className="tuku-logo-img"
              unoptimized={getCms(cms, "landing_hero_image", "/images/logo-utuh.webp").startsWith("data:")}
            />
            {/* Interactive Stamp - Cap Resmi Pesantren Arrisalah */}
            <div className="tuku-interactive-stamp" title={t?.ticker?.stamp_title}>
              <svg style={{ direction: "ltr" }} viewBox="0 0 100 100" className="stamp-svg-ring" aria-hidden="true">
                <path
                  id="stampCurvePath"
                  d="M 50, 50 m -36, 0 a 36,36 0 1,1 72,0 a 36,36 0 1,1 -72,0"
                  fill="none"
                />
                <text className="stamp-curved-text">
                  <textPath href="#stampCurvePath" startOffset="0%">
                    {t?.ticker?.stamp_curved}
                  </textPath>
                </text>
              </svg>
              <div className="stamp-center-emblem">43</div>
            </div>
          </div>

          <h1 className="landing-title-tuku">
            Expedient Generation
          </h1>

          <p className="landing-subtitle-tuku">
            {t?.hero?.subtitle}
          </p>

          {/* Official Cohort Social Media & Touchpoints */}
          <div className="tuku-ig-bar">
            <a
              href="https://www.instagram.com/expedientgeneration_/"
              target="_blank"
              rel="noopener noreferrer"
              className="tuku-ig-link"
              title="Instagram Resmi Angkatan 43: @expedientgeneration_"
            >
              <i className="fa-brands fa-instagram" aria-hidden="true"></i>
              <span className="tuku-ig-handle" dir="ltr" style={{ unicodeBidi: "isolate" }}>@expedientgeneration_</span>
              <span className="tuku-ig-sep" aria-hidden="true">•</span>
              <span className="tuku-ig-tag">Instagram</span>
            </a>

            <a
              href="https://www.youtube.com/@JiilulHashiif"
              target="_blank"
              rel="noopener noreferrer"
              className="tuku-ig-link tuku-yt-link"
              title="Kanal YouTube Resmi PG 643: @JiilulHashiif"
            >
              <i className="fa-brands fa-youtube" aria-hidden="true"></i>
              <span className="tuku-ig-handle" dir="ltr" style={{ unicodeBidi: "isolate" }}>@JiilulHashiif</span>
              <span className="tuku-ig-sep" aria-hidden="true">•</span>
              <span className="tuku-ig-tag">YouTube PG 643</span>
            </a>
          </div>

          {/* Action Button Group - Focused, Uncrowded */}
          <div className="tuku-cta-row">
            <Link href="/beranda" className="btn-tuku-primary" id="ctaExplore">
              <i className="fa-solid fa-compass"></i> {t?.hero?.cta_explore}
            </Link>
            <Link href="/login" className="btn-tuku-secondary" id="ctaLogin" title="Khusus Anggota Alumni">
              <i className="fa-solid fa-circle-user"></i> {t?.hero?.cta_login}
            </Link>
          </div>

          {/* Interactive Animated Stats Ribbon (Odometer ticking on scroll) */}
          <AnimatedStatsRibbon
            totalAlumni={totalAlumni}
            alumniLabel={t?.hero?.stat_alumni_label}
            gradYear={t?.hero?.stat_grad_year}
            gradLabel={t?.hero?.stat_grad_label}
            generationLabel={locale === "ar" ? "دفعة" : locale === "en" ? "Generation" : "Generasi"}
            ukhuwahLabel={locale === "ar" ? "أخوة" : locale === "en" ? "Brotherhood" : "Ukhuwah"}
          />

          <div className="scroll-hint">
            <span>{t?.hero?.scroll_hint}</span>
            <div className="scroll-line"></div>
          </div>
        </section>

        {/* ====== TUKU-STYLE RUNNING TICKER RIBBON (CSS-ONLY, ULTRA LIGHTWEIGHT) ====== */}
        <div className="tuku-running-ribbon" aria-hidden="true">
          <div className="tuku-ticker-track">
            <span className="ticker-segment">{t?.ticker?.seg_expedient}</span>
            <span className="ticker-dot">•</span>
            <span className="ticker-segment">{t?.ticker?.seg_pondok}</span>
            <span className="ticker-dot">•</span>
            <span className="ticker-segment">{t?.ticker?.seg_pg}</span>
            <span className="ticker-dot">•</span>
            <span className="ticker-segment">{t?.ticker?.seg_motto}</span>
            <span className="ticker-dot">•</span>
            <span className="ticker-segment">{t?.ticker?.seg_santri}</span>
            <span className="ticker-dot">•</span>
            <span className="ticker-segment">@expedientgeneration_</span>
            <span className="ticker-dot">•</span>
            {/* Duplicate for continuous infinite loop */}
            <span className="ticker-segment">{t?.ticker?.seg_expedient}</span>
            <span className="ticker-dot">•</span>
            <span className="ticker-segment">{t?.ticker?.seg_pondok}</span>
            <span className="ticker-dot">•</span>
            <span className="ticker-segment">{t?.ticker?.seg_pg}</span>
            <span className="ticker-dot">•</span>
            <span className="ticker-segment">{t?.ticker?.seg_motto}</span>
            <span className="ticker-dot">•</span>
            <span className="ticker-segment">{t?.ticker?.seg_santri}</span>
            <span className="ticker-dot">•</span>
            <span className="ticker-segment">@expedientgeneration_</span>
            <span className="ticker-dot">•</span>
          </div>
        </div>

        {/* Daily Wisdom Note (Secarik Nasihat Mahfuzhat Santri) */}
        <div className="tuku-wisdom-section reveal-on-scroll">
          <DailyWisdomWidget />
        </div>

        {/* Islamic Heritage Flourish Divider 1 */}
        <div className="islamic-flourish-divider" aria-hidden="true">
          <div className="flourish-line"></div>
          <div className="flourish-center">
            <span className="flourish-emblem">۞</span>
          </div>
          <div className="flourish-line"></div>
        </div>

        {/* ====== SECTION 1: SEJARAH & NAPAK TILAS PONDOK 1982 ====== */}
        <HistoryTimeline />

        {/* Islamic Heritage Flourish Divider 2 */}
        <div className="islamic-flourish-divider" aria-hidden="true">
          <div className="flourish-line"></div>
          <div className="flourish-center">
            <span className="flourish-emblem">۞</span>
          </div>
          <div className="flourish-line"></div>
        </div>

        {/* ====== SECTION 2: LEMBARAN POLAROID & KENANGAN SANTRI ====== */}
        <PolaroidMemories />

        {/* Islamic Heritage Flourish Divider 3 */}
        <div className="islamic-flourish-divider" aria-hidden="true">
          <div className="flourish-line"></div>
          <div className="flourish-center">
            <span className="flourish-emblem">۞</span>
          </div>
          <div className="flourish-line"></div>
        </div>

        {/* ====== SECTION 3: KALAM HIKMAH & NASEHAT ASATIDZ ====== */}
        <WisdomAsatidz />

        {/* Islamic Heritage Flourish Divider 4 */}
        <div className="islamic-flourish-divider" aria-hidden="true">
          <div className="flourish-line"></div>
          <div className="flourish-center">
            <span className="flourish-emblem">۞</span>
          </div>
          <div className="flourish-line"></div>
        </div>

        {/* ====== SECTION 3: ALMAMATER HERITAGE (BUMI SLAHUNG) ====== */}
        <section className="heritage-section" id="almamater">
          <div className="section-header reveal-on-scroll">
            <h2 className="section-title">
              {t?.almamater?.title}
            </h2>
            <p className="section-lead">
              {t?.almamater?.lead}
            </p>
          </div>

          <div className="heritage-pillars-grid reveal-stagger">
            <TiltCard className="pillar-card">
              <div className="pillar-photo-wrap">
                <Image
                  src="/assets/foto_putra/Hal 8.webp"
                  alt={t?.almamater?.p1_title || "Program Internasional"}
                  width={380}
                  height={220}
                  className="pillar-photo-img"
                  loading="lazy"
                />
                <div className="pillar-badge">{t?.almamater?.p1_badge}</div>
              </div>
              <h3 className="pillar-title">{t?.almamater?.p1_title}</h3>
              <p className="pillar-desc">{t?.almamater?.p1_desc}</p>
            </TiltCard>

            <TiltCard className="pillar-card">
              <div className="pillar-photo-wrap">
                <Image
                  src="/assets/foto_putra/Hal 4.webp"
                  alt={t?.almamater?.p2_title || "Pelopor Tepat Teknologi"}
                  width={380}
                  height={220}
                  className="pillar-photo-img"
                  loading="lazy"
                />
                <div className="pillar-badge">{t?.almamater?.p2_badge}</div>
              </div>
              <h3 className="pillar-title">{t?.almamater?.p2_title}</h3>
              <p className="pillar-desc">{t?.almamater?.p2_desc}</p>
            </TiltCard>

            <TiltCard className="pillar-card">
              <div className="pillar-photo-wrap">
                <Image
                  src="/assets/foto_putra/Hal 6.webp"
                  alt={t?.almamater?.p3_title || "Panca Jiwa Arrisalah"}
                  width={380}
                  height={220}
                  className="pillar-photo-img"
                  loading="lazy"
                />
                <div className="pillar-badge">{t?.almamater?.p3_badge}</div>
              </div>
              <h3 className="pillar-title">{t?.almamater?.p3_title}</h3>
              <p className="pillar-desc">{t?.almamater?.p3_desc}</p>
            </TiltCard>
          </div>

          {/* Video Dokumenter Profil & Suasana Almamater */}
          <div className="heritage-video-container reveal-on-scroll">
            <HeritageVideoPlayer />
          </div>
        </section>

        {/* ====== SECTION 4: SHOWCASE APLIKASI MOBILE 3D MOCKUP ====== */}
        <AppMockupShowcase />

        {/* ====== SECTION 5: THE PHILOSOPHY OF EXPEDIENT (IDENTITAS 43) ====== */}
        <section className="philosophy-section" id="filosofi">
          <div className="section-header reveal-on-scroll">
            <h2 className="section-title">{t?.philosophy?.title}</h2>
          </div>

          {/* Grand Epigraph Banner with Scrolly-Reading Text Illumination */}
          <div className="epigraph-card reveal-on-scroll">
            <ScrollyManifesto
              text={t?.philosophy?.epigraph_body}
              sourceText={t?.philosophy?.epigraph_author}
              isRTL={isRTL}
            />
          </div>

          <div className="philosophy-cards-row reveal-stagger">
            <div className="philo-card">
              <div className="philo-icon">
                <i className="fa-solid fa-bolt-lightning"></i>
              </div>
              <h3 className="philo-title">{t?.philosophy?.card1_title}</h3>
              <p className="philo-desc">{t?.philosophy?.card1_desc}</p>
            </div>

            <div className="philo-card">
              <div className="philo-icon">
                <i className="fa-solid fa-ring"></i>
              </div>
              <h3 className="philo-title">{t?.philosophy?.card2_title}</h3>
              <p className="philo-desc">{t?.philosophy?.card2_desc}</p>
            </div>
          </div>
        </section>

        {/* ====== SECTION 6: BENTO GRID EKOSISTEM DIGITAL ====== */}
        <section className="bento-section" id="ekosistem">
          <div className="section-header reveal-on-scroll">
            <h2 className="section-title">{t?.ecosystem?.title}</h2>
            <p className="section-lead">{t?.ecosystem?.lead}</p>
          </div>

          <div className="bento-grid reveal-stagger">
            {/* Bento 1: Radar Alumni (Wide Card with Live Sonar Radar Graphic) */}
            <div className="bento-card bento-wide bento-radar-card">
              {/* Dynamic Radar Sonar Viewport */}
              <div className="bento-sonar-viewport" aria-hidden="true">
                <div className="sonar-ring ring-1"></div>
                <div className="sonar-ring ring-2"></div>
                <div className="sonar-ring ring-3"></div>
                <div className="sonar-sweep-beam"></div>
                <div className="sonar-blip blip-slahung" title="Bumi Slahung">
                  <span className="blip-ping"></span>
                  <span className="blip-label">SLAHUNG</span>
                </div>
                <div className="sonar-blip blip-kairo" title="Kairo, Mesir">
                  <span className="blip-ping"></span>
                  <span className="blip-label">KAIRO</span>
                </div>
                <div className="sonar-blip blip-jakarta" title="Jakarta">
                  <span className="blip-ping"></span>
                  <span className="blip-label">JKT</span>
                </div>
              </div>

              <div className="bento-badge">
                <span className="radar-live-dot"></span>
                <span>{t?.ecosystem?.b1_badge}</span>
              </div>
              <div className="bento-content">
                <h3 className="bento-title">{t?.ecosystem?.b1_title}</h3>
                <p className="bento-desc">{t?.ecosystem?.b1_desc}</p>
                <div className="bento-meta-strip">
                  <span><i className="fa-solid fa-location-dot" aria-hidden="true"></i> Slahung, Ponorogo</span>
                  <span><i className="fa-solid fa-earth-asia" aria-hidden="true"></i> {totalAlumni > 0 ? `${totalAlumni}+ ` : ""}{locale === "ar" ? "خريج حول العالم" : locale === "en" ? "Global Alumni" : "Alumni Global"}</span>
                </div>
              </div>
              <div className="bento-action">
                <Link href="/radar" className="bento-link">
                  {t?.ecosystem?.b1_action} <i className={`fa-solid ${isRTL ? "fa-arrow-left" : "fa-arrow-right"}`} aria-hidden="true"></i>
                </Link>
              </div>
            </div>

            {/* Bento 2: 3D KTA */}
            <TiltCard className="bento-card bento-kta-card">
              <div className="bento-foil-sheen" aria-hidden="true"></div>
              <div className="bento-badge">
                <i className="fa-solid fa-id-card" aria-hidden="true"></i>
                <span>{t?.ecosystem?.b2_badge}</span>
              </div>
              <div className="bento-content">
                <h3 className="bento-title">{t?.ecosystem?.b2_title}</h3>
                <p className="bento-desc">{t?.ecosystem?.b2_desc}</p>
              </div>
              <div className="bento-action">
                <Link href="/sovereign" className="bento-link">
                  {t?.ecosystem?.b2_action} <i className={`fa-solid ${isRTL ? "fa-arrow-left" : "fa-arrow-right"}`} aria-hidden="true"></i>
                </Link>
              </div>
            </TiltCard>

            {/* Bento 3: Museum Digital */}
            <TiltCard className="bento-card">
              <div className="bento-badge">
                <i className="fa-solid fa-landmark" aria-hidden="true"></i>
                <span>{t?.ecosystem?.b3_badge}</span>
              </div>
              <div className="bento-content">
                <h3 className="bento-title">{t?.ecosystem?.b3_title}</h3>
                <p className="bento-desc">{t?.ecosystem?.b3_desc}</p>
              </div>
              <div className="bento-action">
                <Link href="/beranda" className="bento-link">
                  {t?.ecosystem?.b3_action} <i className={`fa-solid ${isRTL ? "fa-arrow-left" : "fa-arrow-right"}`} aria-hidden="true"></i>
                </Link>
              </div>
            </TiltCard>

            {/* Bento 4: Baitul Maal & Sinergi */}
            <TiltCard className="bento-card bento-amal-card">
              <div className="bento-badge">
                <i className="fa-solid fa-hand-holding-dollar" aria-hidden="true"></i>
                <span>{t?.ecosystem?.b4_badge}</span>
              </div>
              <div className="bento-content">
                <h3 className="bento-title">{t?.ecosystem?.b4_title}</h3>
                <p className="bento-desc">{t?.ecosystem?.b4_desc}</p>
              </div>
              <div className="bento-action">
                <Link href="/baitul-maal" className="bento-link">
                  {t?.ecosystem?.b4_action} <i className={`fa-solid ${isRTL ? "fa-arrow-left" : "fa-arrow-right"}`} aria-hidden="true"></i>
                </Link>
              </div>
            </TiltCard>

            {/* Bento 5: Audio Lounge & Realtime */}
            <TiltCard className="bento-card">
              <div className="bento-badge">
                <i className="fa-solid fa-headphones" aria-hidden="true"></i>
                <span>{t?.ecosystem?.b5_badge}</span>
              </div>
              <div className="bento-content">
                <h3 className="bento-title">{t?.ecosystem?.b5_title}</h3>
                <p className="bento-desc">{t?.ecosystem?.b5_desc}</p>
              </div>
              <div className="bento-action">
                <Link href="/chat/lounge" className="bento-link">
                  {t?.ecosystem?.b5_action} <i className={`fa-solid ${isRTL ? "fa-arrow-left" : "fa-arrow-right"}`} aria-hidden="true"></i>
                </Link>
              </div>
            </TiltCard>
          </div>
        </section>

        {/* ====== SECTION 7: CALL TO ACTION ====== */}
        <section className="cta-banner-section">
          <div className="cta-banner-box reveal-on-scroll">
            <h2 className="cta-banner-title">
              {t?.cta?.title}
            </h2>
            <p className="cta-banner-desc">
              {t?.cta?.desc}
            </p>
            <div className="cta-banner-buttons">
              <Link href="/beranda" className="btn-primary">
                <i className="fa-solid fa-landmark"></i> {t?.cta?.btn_explore}
              </Link>
              <Link href="/login" className="btn-secondary">
                <i className="fa-solid fa-circle-user"></i> {t?.cta?.btn_member}
              </Link>
              <Link href="/download" className="btn-secondary" style={{ display: "inline-flex", alignItems: "center", gap: "6px" }}>
                <i className="fa-brands fa-android"></i>
                <i className="fa-brands fa-apple"></i>
                <span>{locale === "ar" ? "تطبيق أندرويد و iOS" : locale === "en" ? "Android & iOS App" : "Aplikasi Android & iOS"}</span>
              </Link>
              <a
                href={shareWaUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="btn-secondary btn-share-wa"
                title={t?.cta?.btn_share_wa}
              >
                <i className="fa-brands fa-whatsapp"></i> {t?.cta?.btn_share_wa}
              </a>
            </div>
          </div>
        </section>

        {/* ====== FOOTER (BERBOBOT ALMAMATER) ====== */}
        <footer className="landing-footer reveal-on-scroll">
          <div className="footer-top-grid">
            <div className="footer-brand-col">
              <div className="footer-logo-row">
                <Image
                  src="/images/logo-utuh.webp"
                  alt="Logo Expedient 43"
                  width={40}
                  height={40}
                  className="footer-logo"
                />
                <div>
                  <div className="footer-brand-name">{t?.footer?.brand_title}</div>
                  <div className="footer-brand-sub">{t?.footer?.brand_sub}</div>
                </div>
              </div>
              <p className="footer-address">
                <strong>{t?.footer?.address_title}</strong><br />
                {t?.footer?.address_desc}
              </p>
              <div className="footer-motto">
                <em>&ldquo;{t?.footer?.motto}&rdquo;</em>
              </div>
              <div className="footer-ig-box footer-social-group">
                <a
                  href="https://www.instagram.com/expedientgeneration_/"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="footer-ig-link"
                  title="Akun Instagram Resmi Angkatan 43: @expedientgeneration_"
                >
                  <i className="fa-brands fa-instagram" aria-hidden="true"></i>
                  <span dir="ltr" style={{ unicodeBidi: "isolate" }}>@expedientgeneration_</span>
                  <span className="footer-ig-badge">Instagram</span>
                </a>

                <a
                  href="https://www.youtube.com/@JiilulHashiif"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="footer-ig-link footer-yt-link"
                  title="Kanal YouTube Resmi PG 643: @JiilulHashiif"
                >
                  <i className="fa-brands fa-youtube" style={{ color: "#ff3333" }} aria-hidden="true"></i>
                  <span dir="ltr" style={{ unicodeBidi: "isolate" }}>@JiilulHashiif</span>
                  <span className="footer-ig-badge footer-yt-badge">YouTube</span>
                </a>
              </div>
            </div>

            <div className="footer-links-col">
              <h4>{t?.footer?.col1_title}</h4>
              <ul>
                <li><a href="#beranda">{t?.footer?.nav_home}</a></li>
                <li><a href="#sejarah">{t?.footer?.nav_sejarah}</a></li>
                <li><a href="#nasehat">{t?.footer?.nav_nasehat}</a></li>
                <li><a href="#almamater">{t?.footer?.nav_almamater}</a></li>
                <li><a href="#aplikasi">{t?.footer?.nav_apk}</a></li>
                <li><a href="#ekosistem">{t?.footer?.nav_ecosystem}</a></li>
                <li><Link href="/radar">{t?.footer?.nav_radar}</Link></li>
              </ul>
            </div>

            <div className="footer-links-col">
              <h4>{t?.footer?.col3_title}</h4>
              <ul>
                <li><Link href="/quran">{t?.footer?.util_quran}</Link></li>
                <li><Link href="/matsurat">{t?.footer?.util_matsurat}</Link></li>
                <li><Link href="/asmaul-husna">{t?.footer?.util_asmaul}</Link></li>
                <li><Link href="/mahfuzhat">{t?.footer?.util_mahfuzhat}</Link></li>
                <li><Link href="/photobooth">{t?.footer?.util_photobooth}</Link></li>
                <li><Link href="/kiblat">{t?.footer?.util_kiblat}</Link></li>
                <li><Link href="/download">{locale === "ar" ? "تطبيق الموبايل (Android & iOS)" : locale === "en" ? "Mobile App (Android & iOS)" : "Aplikasi Mobile (Android & iOS)"}</Link></li>
              </ul>
            </div>
          </div>

          <div className="footer-bottom-bar">
            <div>
              &copy; {currentYear} {locale === "id" ? getCms(cms, "landing_footer_text", t?.footer?.copy_text || "") : t?.footer?.copy_text}
            </div>
            <div className="footer-meta-links">
              <LanguageSwitcher variant="pill" />
              <span aria-hidden="true">•</span>
              <Link href="/download">{locale === "ar" ? "تحميل التطبيق (Android & iOS)" : locale === "en" ? "Download App (Android & iOS)" : "Unduh Aplikasi (Android & iOS)"}</Link>
              <span aria-hidden="true">•</span>
              <Link href="/privacy">{t?.footer?.link_privacy || (locale === "ar" ? "سياسة الخصوصية" : locale === "en" ? "Privacy Policy" : "Kebijakan Privasi")}</Link>
              <span aria-hidden="true">•</span>
              <Link href="/delete-account">{t?.footer?.link_delete_account || (locale === "ar" ? "حذف الحساب" : locale === "en" ? "Delete Account" : "Hapus Akun")}</Link>
            </div>
          </div>
        </footer>
      </main>

      {/* Floating Circular Scroll to Top Indicator */}
      <ScrollToTopIndicator />
    </>
  );
}