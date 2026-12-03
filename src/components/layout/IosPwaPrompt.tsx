"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useLanguage } from "@/lib/i18n/LanguageContext";
import {
  isIosStandalonePwa,
  isIosWebSafari,
  subscribeBrowserToWebPush,
} from "@/lib/webPushClient";

const DISMISS_A2HS_KEY = "expedient_ios_a2hs_dismissed_at";
const DISMISS_PUSH_KEY = "expedient_ios_push_dismissed_at";
const COOLDOWN_MS = 7 * 24 * 60 * 60 * 1000;

function isWithinCooldown(storageKey: string): boolean {
  try {
    const raw = localStorage.getItem(storageKey);
    if (!raw) return false;
    const elapsed = Date.now() - Number(raw);
    return Number.isFinite(elapsed) && elapsed >= 0 && elapsed < COOLDOWN_MS;
  } catch {
    return false;
  }
}

export default function IosPwaPrompt() {
  const pathname = usePathname();
  const { locale, isRTL } = useLanguage();
  const [mode, setMode] = useState<"none" | "a2hs" | "push">("none");
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (typeof window === "undefined") return;

    // Skip auth/install onboarding screens to keep those flows clean
    const hiddenRoutes = ["/login", "/register", "/forgot-password", "/download", "/offline"];
    if (hiddenRoutes.some((r) => pathname?.startsWith(r))) {
      setMode("none");
      return;
    }

    const timer = setTimeout(() => {
      if (isIosStandalonePwa()) {
        if (
          "Notification" in window &&
          Notification.permission === "default" &&
          Boolean(process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY) &&
          !isWithinCooldown(DISMISS_PUSH_KEY)
        ) {
          setMode("push");
          return;
        }
        setMode("none");
        return;
      }

      if (isIosWebSafari() && !isWithinCooldown(DISMISS_A2HS_KEY)) {
        setMode("a2hs");
      } else {
        setMode("none");
      }
    }, 1200);

    return () => clearTimeout(timer);
  }, [pathname]);

  if (mode === "none") return null;

  const dismissPrompt = () => {
    try {
      localStorage.setItem(
        mode === "push" ? DISMISS_PUSH_KEY : DISMISS_A2HS_KEY,
        String(Date.now())
      );
    } catch {}
    setMode("none");
  };

  const handleEnableIosPush = async () => {
    if (submitting) return;
    setSubmitting(true);
    try {
      const result = await subscribeBrowserToWebPush();
      if (result === "granted" || result === "denied" || result === "unsupported") {
        if (result === "denied") {
          try {
            localStorage.setItem(DISMISS_PUSH_KEY, String(Date.now()));
          } catch {}
        }
        setMode("none");
      }
    } finally {
      setSubmitting(false);
    }
  };

  const isDashboard =
    !pathname ||
    (pathname !== "/" &&
      !pathname.startsWith("/sovereign") &&
      !pathname.startsWith("/dossier"));

  return (
    <aside
      dir={isRTL ? "rtl" : "ltr"}
      aria-label={
        mode === "push"
          ? locale === "ar"
            ? "تفعيل إشعارات آيفون"
            : locale === "en"
            ? "Enable iPhone Notifications"
            : "Aktifkan Notifikasi iPhone"
          : locale === "ar"
          ? "تثبيت التطبيق على آيفون"
          : locale === "en"
          ? "Install App on iPhone"
          : "Pasang Aplikasi di iPhone"
      }
      style={{
        position: "fixed",
        left: "50%",
        transform: "translateX(-50%)",
        bottom: isDashboard
          ? "calc(76px + env(safe-area-inset-bottom, 0px))"
          : "calc(16px + env(safe-area-inset-bottom, 0px))",
        width: "min(460px, calc(100vw - 24px))",
        zIndex: 950,
        background: "var(--bg-card, #0f141e)",
        color: "var(--text-primary, #f2efe9)",
        border: "1px solid rgba(212, 175, 55, 0.42)",
        borderRadius: "16px",
        padding: "12px 14px",
        boxShadow: "0 14px 36px rgba(0, 0, 0, 0.48)",
        backdropFilter: "blur(14px)",
        display: "flex",
        alignItems: "center",
        gap: "12px",
      }}
    >
      <div
        aria-hidden="true"
        style={{
          width: "40px",
          height: "40px",
          borderRadius: "12px",
          background: "rgba(212, 175, 55, 0.14)",
          border: "1px solid rgba(212, 175, 55, 0.32)",
          color: "var(--gold-main, #d4af37)",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          flexShrink: 0,
          fontSize: "1.05rem",
        }}
      >
        <i className={mode === "push" ? "fa-solid fa-bell" : "fa-solid fa-mobile-screen-button"} />
      </div>

      <div style={{ flex: 1, minWidth: 0 }}>
        {mode === "a2hs" ? (
          <>
            <div style={{ fontSize: "0.84rem", fontWeight: 700, marginBottom: "2px" }}>
              {locale === "ar"
                ? "ثبّت البوابة على شاشة آيفون"
                : locale === "en"
                ? "Add Expedient 43 to iPhone"
                : "Pasang Expedient 43 di iPhone"}
            </div>
            <div style={{ fontSize: "0.75rem", color: "var(--text-secondary, #a1a8b5)", lineHeight: 1.4 }}>
              {locale === "ar" ? (
                <>
                  اضغط <i className="fa-solid fa-arrow-up-from-bracket" aria-hidden="true" /> ثم{" "}
                  <strong>Add to Home Screen</strong> لتفعيل الشاشة الكاملة والإشعارات.
                </>
              ) : locale === "en" ? (
                <>
                  Tap <i className="fa-solid fa-arrow-up-from-bracket" aria-hidden="true" /> then{" "}
                  <strong>Add to Home Screen</strong> for full-screen &amp; iOS 16.4+ alerts.
                </>
              ) : (
                <>
                  Ketuk <i className="fa-solid fa-arrow-up-from-bracket" aria-hidden="true" /> lalu{" "}
                  <strong>Add to Home Screen</strong> untuk layar penuh &amp; notifikasi iOS.
                </>
              )}
            </div>
          </>
        ) : (
          <>
            <div style={{ fontSize: "0.84rem", fontWeight: 700, marginBottom: "2px" }}>
              {locale === "ar"
                ? "فعّل إشعارات آيفون المباشرة"
                : locale === "en"
                ? "Enable iPhone Push Alerts"
                : "Aktifkan Notifikasi Chat iPhone"}
            </div>
            <div style={{ fontSize: "0.75rem", color: "var(--text-secondary, #a1a8b5)", lineHeight: 1.4 }}>
              {locale === "ar"
                ? "احصل على تنبيهات الرسائل والإعلانات مباشرة على شاشتك."
                : locale === "en"
                ? "Receive direct chat & cohort announcements while the app is closed."
                : "Terima info chat pribadi & pengumuman angkatan di layar iPhone."}
            </div>
          </>
        )}
      </div>

      {mode === "push" ? (
        <button
          type="button"
          onClick={handleEnableIosPush}
          disabled={submitting}
          style={{
            minHeight: "44px",
            padding: "8px 13px",
            borderRadius: "10px",
            border: "none",
            background: "linear-gradient(135deg, #d4af37, #b8860b)",
            color: "#060b14",
            fontWeight: 700,
            fontSize: "0.78rem",
            cursor: "pointer",
            whiteSpace: "nowrap",
            flexShrink: 0,
          }}
        >
          {submitting
            ? "..."
            : locale === "ar"
            ? "تفعيل"
            : locale === "en"
            ? "Enable"
            : "Aktifkan"}
        </button>
      ) : (
        <Link
          href="/panduan?tab=install"
          style={{
            minHeight: "44px",
            padding: "8px 12px",
            borderRadius: "10px",
            background: "rgba(212, 175, 55, 0.16)",
            border: "1px solid rgba(212, 175, 55, 0.45)",
            color: "var(--gold-main, #d4af37)",
            fontWeight: 700,
            fontSize: "0.76rem",
            textDecoration: "none",
            display: "inline-flex",
            alignItems: "center",
            whiteSpace: "nowrap",
            flexShrink: 0,
          }}
        >
          {locale === "ar" ? "الطريقة" : locale === "en" ? "Guide" : "Panduan"}
        </Link>
      )}

      <button
        type="button"
        onClick={dismissPrompt}
        aria-label={locale === "ar" ? "إغلاق" : locale === "en" ? "Dismiss" : "Tutup"}
        style={{
          minWidth: "44px",
          minHeight: "44px",
          borderRadius: "10px",
          border: "none",
          background: "transparent",
          color: "var(--text-secondary, #a1a8b5)",
          display: "inline-flex",
          alignItems: "center",
          justifyContent: "center",
          cursor: "pointer",
          flexShrink: 0,
          fontSize: "0.95rem",
        }}
      >
        <i className="fa-solid fa-xmark" aria-hidden="true" />
      </button>
    </aside>
  );
}
