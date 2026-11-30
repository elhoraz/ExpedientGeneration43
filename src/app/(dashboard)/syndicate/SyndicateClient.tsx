"use client";

import { useState, useEffect, useMemo } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import Image from "next/image";
import { createClient } from "@/lib/supabase/client";
import { useConfirm } from "@/components/layout/AegisConfirm";
import { getAvatarUrl } from "@/lib/avatar";
import { useLanguage } from "@/lib/i18n/LanguageContext";
import { getThemeConfig, slugify } from "@/lib/syndicate/themes";
import "./syndicate.css";

const TarbiyahClient = dynamic(() => import("../tarbiyah/TarbiyahClient"), { ssr: false });

type TarbiyahSubTab = "mentor" | "tender" | "materi" | "my_requests" | "inbox";

interface Props {
  initialPortofolio: any[];
  userId: string;
  viewerName?: string;
  initialTab?: "directory" | "mentoring";
  initialSubTab?: TarbiyahSubTab;
  currentUser?: {
    id: string;
    name: string;
    role: string;
    avatar?: string;
  };
  mentors?: any[];
  tenders?: any[];
  sentRequests?: any[];
  incomingRequests?: any[];
  initialMateri?: any[];
}

export default function SyndicateClient({
  initialPortofolio,
  userId,
  viewerName = "Rekan Alumni",
  initialTab = "directory",
  initialSubTab = "mentor",
  currentUser,
  mentors = [],
  tenders = [],
  sentRequests = [],
  incomingRequests = [],
  initialMateri = [],
}: Props) {
  const { t, locale } = useLanguage();
  const [activeMode, setActiveMode] = useState<"directory" | "mentoring">(initialTab);
  const [portofolio, setPortofolio] = useState<any[]>(initialPortofolio);
  const [filter, setFilter] = useState("all");
  const [searchQuery, setSearchQuery] = useState("");
  const { showConfirm, showAlert } = useConfirm();

  useEffect(() => {
    setActiveMode(initialTab);
  }, [initialTab]);

  const pendingIncomingCount = useMemo(
    () => incomingRequests.filter((r: any) => r.status === "Pending").length,
    [incomingRequests]
  );

  const handleModeSwitch = (mode: "directory" | "mentoring") => {
    setActiveMode(mode);
    if (typeof window !== "undefined") {
      const url = new URL(window.location.href);
      if (mode === "mentoring") {
        url.searchParams.set("tab", "mentoring");
      } else {
        url.searchParams.delete("tab");
      }
      window.history.replaceState(null, "", url.pathname + url.search);
    }
  };

  const resolvedUser = currentUser || {
    id: userId,
    name: viewerName,
    role: "member",
  };

  const handleFilter = (cat: string) => setFilter(cat);

  useEffect(() => {
    document.body.classList.add("page-syndicate");
    return () => {
      document.body.classList.remove("page-syndicate");
    };
  }, []);

  // Filtered Business calculation
  const filteredBiz = useMemo(() => {
    return portofolio.filter((biz) => {
      // 1. Category Filter
      const matchCategory = filter === "all" || biz.kategori === filter;
      if (!matchCategory) return false;

      // 2. Search Query Filter
      if (!searchQuery.trim()) return true;

      const q = searchQuery.toLowerCase();
      const matchName = biz.nama_bisnis?.toLowerCase().includes(q);
      const matchTagline = biz.tagline?.toLowerCase().includes(q);
      const matchDesc = biz.deskripsi?.toLowerCase().includes(q);
      const matchCity = biz.kota?.toLowerCase().includes(q);
      const matchOwner = (biz.profiles?.nama_panggilan || biz.profiles?.nama_lengkap || "")
        .toLowerCase()
        .includes(q);

      // Search inside products
      const matchProducts = Array.isArray(biz.produk_layanan) && biz.produk_layanan.some(
        (p: any) => p.nama?.toLowerCase().includes(q) || p.deskripsi?.toLowerCase().includes(q)
      );

      return matchName || matchTagline || matchDesc || matchCity || matchOwner || matchProducts;
    });
  }, [portofolio, filter, searchQuery]);

  const handleDelete = async (id: string) => {
    const isConfirmed = await showConfirm(
      locale === "ar" ? "تأكيد الحذف" : locale === "en" ? "Confirm Deletion" : "Konfirmasi Hapus",
      locale === "ar" 
        ? "هل أنت متأكد من رغبتك في حذف هذا المشروع التجاري وصفحته؟"
        : locale === "en"
        ? "Are you sure you want to delete this business profile and its webpage?"
        : "Apakah Anda yakin ingin menghapus data usaha ini beserta halaman profilnya?"
    );
    if (!isConfirmed) return;

    const supabase = createClient();
    const { error } = await supabase.from("syndicate").delete().eq("id", id);
    if (!error) {
      setPortofolio(portofolio.filter((b) => b.id !== id));
      showAlert(
        locale === "ar" ? "تم بنجاح" : locale === "en" ? "Success" : "Sukses",
        locale === "ar" ? "تم حذف بيانات المشروع بنجاح." : locale === "en" ? "Business listing successfully removed." : "Data usaha berhasil dihapus."
      );
    } else {
      showAlert(
        locale === "ar" ? "فشل" : locale === "en" ? "Failed" : "Gagal",
        `${error.message}`
      );
    }
  };

  return (
    <div className="syndicate-page">
      <div className="syndicate-shell">

      {/* Header Section */}
      <div className="syndicate-header">
        <h1 className="syndicate-title">
          {activeMode === "mentoring" ? t.tarbiyah.title : t.syndicate.title}
        </h1>
        <p className="syndicate-subtitle">
          {activeMode === "mentoring" ? t.tarbiyah.subtitle : t.syndicate.subtitle}
        </p>
      </div>

      {/* Mode Switcher: Direktori Usaha vs Mentoring & Karir */}
      <div className="syndicate-mode-tabs" role="tablist" aria-label="Syndicate & Career Navigation">
        <button
          type="button"
          role="tab"
          aria-selected={activeMode === "directory"}
          className={`syndicate-mode-btn ${activeMode === "directory" ? "active" : ""}`}
          onClick={() => handleModeSwitch("directory")}
        >
          <i className="fa-solid fa-store" aria-hidden="true"></i>
          <span>
            {locale === "ar"
              ? "دليل الأعمال"
              : locale === "en"
              ? "Business Directory"
              : "Direktori Usaha"}
          </span>
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={activeMode === "mentoring"}
          className={`syndicate-mode-btn ${activeMode === "mentoring" ? "active" : ""}`}
          onClick={() => handleModeSwitch("mentoring")}
        >
          <i className="fa-solid fa-user-graduate" aria-hidden="true"></i>
          <span>
            {locale === "ar"
              ? "الإرشاد والمهن"
              : locale === "en"
              ? "Mentoring & Career"
              : "Mentoring & Karir"}
          </span>
          {pendingIncomingCount > 0 && (
            <span className="syndicate-mode-badge">{pendingIncomingCount}</span>
          )}
        </button>
      </div>

      {activeMode === "mentoring" ? (
        <TarbiyahClient
          embedded
          initialSubTab={initialSubTab}
          currentUser={resolvedUser}
          mentors={mentors}
          tenders={tenders}
          sentRequests={sentRequests}
          incomingRequests={incomingRequests}
          initialMateri={initialMateri}
        />
      ) : (
        <>
      {/* Search Bar */}
      <div className="syndicate-search-container">
        <div className="syndicate-search-box">
          <i className="fa-solid fa-magnifying-glass" style={{ color: "var(--biz-gold)", fontSize: "1rem" }}></i>
          <input
            type="text"
            className="syndicate-search-input"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder={t.syndicate.search_placeholder}
          />
          {searchQuery && (
            <button
              onClick={() => setSearchQuery("")}
              style={{
                background: "transparent",
                border: "none",
                color: "var(--biz-text-muted)",
                cursor: "pointer",
                fontSize: "0.9rem",
                padding: "4px",
              }}
              aria-label="Clear search"
            >
              <i className="fa-solid fa-times"></i>
            </button>
          )}
        </div>
      </div>

      {/* Toolbar: Category Chips & Register Action */}
      <div className="syndicate-toolbar">
        <div className="syndicate-filter-chips">
          {["all", "F&B", "Teknologi", "Jasa", "Kreatif", "Retail", "Kesehatan", "Properti"].map((cat) => (
            <button
              key={cat}
              onClick={() => handleFilter(cat)}
              className={`syndicate-filter-btn ${filter === cat ? "active" : ""}`}
            >
              {cat === "all" ? t.syndicate.all_categories : cat}
            </button>
          ))}
        </div>

        <Link href="/syndicate/create" className="btn-add-business">
          <i className="fa-solid fa-plus"></i> {t.syndicate.add_business}
        </Link>
      </div>

      {/* Business Cards Grid */}
      <div className="syndicate-grid">
        {filteredBiz.length === 0 ? (
          <div className="syndicate-empty-state">
            <i className="fa-solid fa-store"></i>
            <h3>{t.syndicate.empty_title}</h3>
            <p>
              {searchQuery
                ? `${t.syndicate.empty_desc} ("${searchQuery}")`
                : t.syndicate.empty_desc}
            </p>
          </div>
        ) : (
          filteredBiz.map((biz) => {
            const ownerName = biz.profiles?.nama_panggilan || biz.profiles?.nama_lengkap || "Alumni";
            const ownerAvatar = getAvatarUrl(biz.profiles?.foto_profil, ownerName);
            const wa = biz.profiles?.no_whatsapp
              ? biz.profiles.no_whatsapp.replace(/^0/, "62").replace(/[^0-9]/g, "")
              : "";

            const logo = biz.logo_bisnis
              ? (biz.logo_bisnis.startsWith("http") || biz.logo_bisnis.startsWith("/")
                  ? biz.logo_bisnis
                  : `/uploads/bisnis/${biz.logo_bisnis}`)
              : "https://images.unsplash.com/photo-1600880292203-757bb62b4baf?ixlib=rb-4.0.3&auto=format&fit=crop&w=800&q=80";

            const coverPhoto = biz.banner_url
              ? (biz.banner_url.startsWith("http") || biz.banner_url.startsWith("/")
                  ? biz.banner_url
                  : `/uploads/bisnis/${biz.banner_url}`)
              : logo;

            const marketplaces = biz.marketplace_links || {};

            // Dynamic WhatsApp greeting message
            const waText = encodeURIComponent(
              `Halo Mas/Mbak ${ownerName}, saya ${viewerName} (Alumni Expedient 43).\n\nSaya melihat profil usaha "${biz.nama_bisnis}" di Direktori Bisnis Alumni dan tertarik untuk bertanya/bermitra.`
            );
            const waUrl = wa ? `https://wa.me/${wa}?text=${waText}` : "#";

            const bizTheme = getThemeConfig(biz.theme);
            const publicSlug = slugify(biz.nama_bisnis) || biz.id;

            return (
              <div key={biz.id} className="syndicate-card">
                
                {/* Banner / Card Cover */}
                <Link href={`/syndicate/${biz.id}`} style={{ textDecoration: "none", display: "block" }}>
                  <div className="biz-cover-wrapper">
                    {/* Category Pill with Theme Icon */}
                    <div className="biz-cat-badge">
                      <i className={`fa-solid ${bizTheme.icon}`} style={{ marginRight: "4px" }}></i>
                      {biz.kategori}
                    </div>

                    {/* Promo Alumni Indicator */}
                    {biz.promo_alumni && (
                      <div className="biz-promo-indicator">
                        <i className="fa-solid fa-gift" style={{ marginRight: "4px" }}></i> Promo KTA
                      </div>
                    )}

                    <Image
                      src={coverPhoto}
                      alt={biz.nama_bisnis || "Cover"}
                      width={400}
                      height={175}
                      style={{ width: "100%", height: "100%", objectFit: "cover" }}
                      unoptimized={coverPhoto.startsWith("data:") || coverPhoto.includes("ui-avatars.com") || coverPhoto.includes("supabase.co")}
                    />
                  </div>
                </Link>

                {/* Owner Info & Avatar */}
                <div className="biz-owner-row">
                  <Image
                    src={ownerAvatar}
                    alt={ownerName}
                    width={56}
                    height={56}
                    className="biz-owner-avatar"
                    unoptimized
                  />
                  <div className="biz-owner-meta">
                    <h4 className="biz-owner-name">{ownerName}</h4>
                    <span className="biz-founder-badge">
                      {locale === "ar" ? "مالك المشروع • دفعة ٤٣" : locale === "en" ? "Business Owner • Cohort 43" : "Pemilik Usaha • Alumni 43"}
                    </span>
                  </div>
                </div>

                {/* Body Content */}
                <div className="biz-card-body">
                  <Link href={`/syndicate/${biz.id}`} style={{ textDecoration: "none" }}>
                    <h2 className="biz-name">{biz.nama_bisnis}</h2>
                  </Link>

                  {biz.tagline && <div className="biz-tagline">&ldquo;{biz.tagline}&rdquo;</div>}

                  <div className="biz-desc">{biz.deskripsi}</div>

                  {/* Meta Tags: City, Products count & Vanity Web Pill */}
                  <div style={{ display: "flex", gap: "8px", flexWrap: "wrap", alignItems: "center", marginTop: "6px" }}>
                    {biz.kota && (
                      <span className="biz-city-tag">
                        <i className="fa-solid fa-location-dot" style={{ color: "#ef4444" }}></i> {biz.kota}
                      </span>
                    )}

                    {Array.isArray(biz.produk_layanan) && biz.produk_layanan.length > 0 && (
                      <span className="biz-city-tag" style={{ borderColor: "var(--biz-card-border)", color: "var(--biz-gold)" }}>
                        <i className="fa-solid fa-box-open"></i> {biz.produk_layanan.length} Produk/Jasa
                      </span>
                    )}

                    <Link
                      href={`/b/${publicSlug}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="biz-city-tag"
                      style={{ textDecoration: "none", borderColor: "var(--biz-card-border)", color: "var(--biz-gold)", fontWeight: 600 }}
                      title={`Buka laman publik /b/${publicSlug}`}
                    >
                      <i className="fa-solid fa-globe"></i> /b/{publicSlug}
                    </Link>
                  </div>

                  {/* Marketplace Icons if available */}
                  {(marketplaces.shopee || marketplaces.tokopedia || marketplaces.tiktok || marketplaces.gofood) && (
                    <div className="biz-marketplace-row">
                      <span style={{ fontSize: "0.72rem", color: "var(--biz-text-muted)", marginRight: "2px" }}>
                        {locale === "ar" ? "متوفر على:" : locale === "en" ? "Available on:" : "Tersedia di:"}
                      </span>
                      {marketplaces.shopee && (
                        <a href={marketplaces.shopee} target="_blank" rel="noopener noreferrer" className="biz-mkt-pill" title="Shopee">
                          <i className="fa-solid fa-bag-shopping" style={{ color: "#EE4D2D" }}></i>
                        </a>
                      )}
                      {marketplaces.tokopedia && (
                        <a href={marketplaces.tokopedia} target="_blank" rel="noopener noreferrer" className="biz-mkt-pill" title="Tokopedia">
                          <i className="fa-solid fa-store" style={{ color: "#03AC0E" }}></i>
                        </a>
                      )}
                      {marketplaces.tiktok && (
                        <a href={marketplaces.tiktok} target="_blank" rel="noopener noreferrer" className="biz-mkt-pill" title="TikTok Shop">
                          <i className="fa-brands fa-tiktok"></i>
                        </a>
                      )}
                      {marketplaces.gofood && (
                        <a href={marketplaces.gofood} target="_blank" rel="noopener noreferrer" className="biz-mkt-pill" title="GoFood">
                          <i className="fa-solid fa-motorcycle" style={{ color: "#E31B23" }}></i>
                        </a>
                      )}
                    </div>
                  )}
                </div>

                {/* Footer Action Buttons */}
                <div className="biz-footer-actions">
                  <a
                    href={waUrl}
                    target={wa ? "_blank" : "_self"}
                    rel="noopener noreferrer"
                    onClick={async (e) => {
                      if (!wa) {
                        e.preventDefault();
                        await showAlert(
                          locale === "ar" ? "غير متوفر" : locale === "en" ? "Not Available" : "Tidak Tersedia",
                          locale === "ar" ? "لم يقم صاحب المشروع بإضافة رقم واتساب بعد." : locale === "en" ? "The owner has not provided an active WhatsApp number." : "Pemilik usaha belum mencantumkan nomor WhatsApp yang aktif."
                        );
                      }
                    }}
                    className="biz-footer-btn btn-wa"
                    style={{ borderRight: "1px solid var(--biz-footer-border)" }}
                  >
                    <i className="fa-brands fa-whatsapp" style={{ fontSize: "1rem" }}></i> {t.syndicate.order_wa}
                  </a>

                  <Link href={`/syndicate/${biz.id}`} className="biz-footer-btn btn-site">
                    <i className="fa-solid fa-arrow-up-right-from-square"></i> {t.syndicate.view_details}
                  </Link>
                </div>

                {/* Owner Admin Actions (Edit / Delete) */}
                {biz.user_id === userId && (
                  <div className="biz-admin-row">
                    <Link
                      href={`/b/${publicSlug}`}
                      target="_blank"
                      className="biz-admin-btn-pub"
                      title="Buka Halaman Publik Mandiri"
                    >
                      <i className="fa-solid fa-arrow-up-right-from-square"></i> Web Publik
                    </Link>
                    <Link
                      href={`/syndicate/edit/${biz.id}`}
                      className="biz-admin-btn-edit"
                    >
                      <i className="fa-solid fa-pen-to-square"></i> {t.common.edit}
                    </Link>
                    <button
                      onClick={() => handleDelete(biz.id)}
                      className="biz-admin-btn-delete"
                    >
                      <i className="fa-solid fa-trash"></i> {t.common.delete}
                    </button>
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>
        </>
      )}
      </div>
    </div>
  );
}
