"use client";

import { useEffect, useRef, useState, Suspense } from "react";
import Link from "next/link";
import Image from "next/image";
import { useSearchParams } from "next/navigation";
import { useCms } from "@/components/layout/CmsProvider";
import { useLanguage } from "@/lib/i18n/LanguageContext";
import LanguageSwitcher from "@/components/layout/LanguageSwitcher";
import { useDialogEscape } from "@/hooks/useDialogEscape";
import { executeThemeTransition } from "@/lib/theme/executeThemeTransition";
import { isAppModeClient } from "@/lib/appShell";
import { AuthCardSkeleton } from "@/components/ui/skeletons/SkeletonCore";
import "./login.css";

function LoginContent() {
  const [theme, setTheme] = useState<"dark" | "light">("dark");
  const [logoState, setLogoState] = useState<"exploding" | "united">("united");
  const [showPassword, setShowPassword] = useState(false);
  const [email, setEmail] = useState("");
  const [isBioLoading, setIsBioLoading] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const wrapperRef = useRef<HTMLDivElement>(null);
  const prismRef = useRef<HTMLDivElement>(null);
  const emailInputRef = useRef<HTMLInputElement>(null);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isAppMode, setIsAppMode] = useState(false);
  const { t } = useCms();
  const { t: tLang, locale } = useLanguage();

  useDialogEscape(isModalOpen, () => setIsModalOpen(false));
  
  const searchParams = useSearchParams();
  const errorMsg = searchParams.get("error");
  const successMsg = searchParams.get("success");
  const verifyMsg = searchParams.get("verify");
  const emailParam = searchParams.get("email");
  
  const [toastData, setToastData] = useState<{title: string, message: string, isError: boolean} | null>(null);

  useEffect(() => {
    if (emailParam && !email) {
      setEmail(emailParam);
    }
  }, [emailParam, email]);

  useEffect(() => {
    if (errorMsg) {
      setToastData({ title: tLang.login_extra.toast_access_denied_title, message: errorMsg, isError: true });
      const timer = setTimeout(() => setToastData(null), 8000);
      return () => clearTimeout(timer);
    } else if (successMsg) {
      setToastData({ title: tLang.login_extra.toast_access_granted_title, message: successMsg, isError: false });
      const timer = setTimeout(() => setToastData(null), 5000);
      return () => clearTimeout(timer);
    } else if (verifyMsg === "true") {
      setToastData({ title: tLang.login_extra.toast_reg_success_title, message: tLang.login_extra.toast_verified_desc, isError: false });
      const timer = setTimeout(() => setToastData(null), 6000);
      return () => clearTimeout(timer);
    }
  }, [errorMsg, successMsg, verifyMsg, tLang]);

  const showToast = (title: string, message: string, isError: boolean) => {
    setToastData({ title, message, isError });
    setTimeout(() => setToastData(null), isError ? 8000 : 5000);
  };

  useEffect(() => {
    setIsAppMode(isAppModeClient());
    const savedTheme = (localStorage.getItem("expedient_theme") as "dark" | "light") || "dark";
    setTheme(savedTheme);
    document.documentElement.setAttribute("data-theme", savedTheme);
    triggerLogoExplosion();
  }, []);

  const triggerLogoExplosion = () => {
    setLogoState("exploding");
    setTimeout(() => {
      setLogoState("united");
    }, 1000);
  };

  const toggleTheme = (e?: React.MouseEvent) => {
    if (navigator.vibrate) navigator.vibrate(50);
    triggerLogoExplosion();
    const nextTheme = theme === "dark" ? "light" : "dark";
    setTheme(nextTheme);
    executeThemeTransition(nextTheme, e);
  };

  const handleMouseMove = (e: React.MouseEvent) => {
    if (window.innerWidth > 768 && wrapperRef.current && prismRef.current) {
      const rect = wrapperRef.current.getBoundingClientRect();
      const x = e.clientX - rect.left;
      const y = e.clientY - rect.top;

      const centerX = rect.width / 2;
      const centerY = rect.height / 2;

      const rotateX = ((y - centerY) / centerY) * -4;
      const rotateY = ((x - centerX) / centerX) * 4;

      prismRef.current.style.transform = `perspective(2000px) rotateX(${rotateX}deg) rotateY(${rotateY}deg)`;
    }
  };

  const handleMouseLeave = () => {
    if (prismRef.current) {
      prismRef.current.style.transform = `perspective(2000px) rotateX(0deg) rotateY(0deg)`;
    }
  };

  const handleLoginBiometric = async () => {
    const trimmedEmail = email.trim();
    if (!trimmedEmail) {
      showToast(tLang.login_extra.toast_access_denied_title, tLang.login_extra.toast_fill_email_first, true);
      emailInputRef.current?.focus();
      return;
    }

    try {
      setIsBioLoading(true);

      const { startAuthentication } = await import("@simplewebauthn/browser");

      // 1. Ambil opsi login dari server
      const optResp = await fetch("/api/biometric/login-options?email=" + encodeURIComponent(trimmedEmail));
      let options: any = null;
      try {
        options = await optResp.json();
      } catch {
        const errText = await optResp.text().catch(() => "");
        throw new Error(errText || tLang.login_extra.toast_biometric_failed);
      }

      if (!optResp.ok || options?.error) {
        throw new Error(options?.error || tLang.login_extra.toast_biometric_failed);
      }

      // 2. Mulai autentikasi
      const authResp = await startAuthentication({ optionsJSON: options });

      // 3. Verifikasi
      const verifyResp = await fetch("/api/biometric/login-verify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(authResp)
      });

      let verifyJSON: any = null;
      try {
        verifyJSON = await verifyResp.json();
      } catch {
        const errText = await verifyResp.text().catch(() => "");
        throw new Error(errText || tLang.login_extra.toast_biometric_failed);
      }

      if (verifyJSON?.verified) {
        showToast(tLang.login_extra.toast_access_granted_title, tLang.login_extra.toast_biometric_success, false);
        window.location.href = verifyJSON.redirect_url || verifyJSON.action_link || "/beranda";
      } else {
        throw new Error(verifyJSON?.error || tLang.login_extra.toast_biometric_failed);
      }
    } catch (e: any) {
      console.error(e);
      showToast(tLang.login_extra.toast_access_denied_title, e.message || tLang.login_extra.toast_biometric_failed, true);
    } finally {
      setIsBioLoading(false);
    }
  };

  const handleFormSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (isSubmitting) return;

    const form = e.currentTarget;
    const formData = new FormData(form);
    const emailVal = String(formData.get("email") || "").trim().toLowerCase();
    const passwordVal = String(formData.get("password") || "");

    if (!emailVal || !passwordVal) {
      showToast(tLang.login_extra.toast_incomplete_title, tLang.login_extra.toast_incomplete_desc, true);
      return;
    }

    setIsSubmitting(true);

    try {
      const res = await fetch("/auth/login", {
        method: "POST",
        headers: {
          "Accept": "application/json",
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ email: emailVal, password: passwordVal }),
      });

      const data = await res.json().catch(() => ({}));

      if (!res.ok) {
        showToast(tLang.login_extra.toast_access_denied_title, data.error || tLang.login_extra.toast_invalid_creds, true);
        return;
      }

      if (data.unconfirmed && data.redirect) {
        window.location.href = data.redirect;
        return;
      }

      showToast(tLang.login_extra.toast_access_granted_title, tLang.login_extra.toast_welcome_redirect, false);
      window.location.href = data.redirect || "/beranda";
    } catch (err: any) {
      showToast(tLang.login_extra.toast_network_error_title, err.message || tLang.login_extra.toast_invalid_creds, true);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="login-page">
      <div className="ambient-field" id="ambientField">
        <div className="core-orb orb-1"></div>
        <div className="core-orb orb-2"></div>
        <div className="core-orb orb-3"></div>
      </div>

      {toastData && (
        <div
          id="toastAlert"
          role={toastData.isError ? "alert" : "status"}
          aria-live="polite"
          className={`quantum-toast ${toastData.isError ? 'toast-error' : 'toast-success'} show`}
          style={{ display: 'flex', alignItems: 'center', gap: '12px' }}
        >
          <div className="toast-icon" aria-hidden="true"><i className={`fa-solid ${toastData.isError ? 'fa-shield-virus' : 'fa-check-double'}`}></i></div>
          <div style={{ flex: 1 }}>
            <strong style={{ fontFamily: "'Playfair Display', serif", fontSize: "1rem" }}>{toastData.title}</strong><br/>
            <span style={{ fontSize: "0.82rem", color: "var(--text-secondary)" }}>{toastData.message}</span>
          </div>
          <button
            type="button"
            onClick={() => setToastData(null)}
            style={{ minWidth: 44, minHeight: 44, background: 'transparent', border: 'none', color: 'var(--text-secondary)', cursor: 'pointer', padding: '4px 8px', fontSize: '1rem', lineHeight: 1 }}
            title={tLang.login_extra.toast_close_notification}
            aria-label={tLang.login_extra.toast_close_notification}
          >
            <i className="fa-solid fa-xmark" aria-hidden="true"></i>
          </button>
        </div>
      )}

      <div className="login-top-bar">
        <LanguageSwitcher variant="pill" />
        <button type="button" className="toggle-widget" id="btnTheme" title={tLang.common.theme_toggle} onClick={toggleTheme}>
          <div className="icon-orb" aria-hidden="true">
            <i className={`fa-solid ${theme === "dark" ? "fa-moon" : "fa-sun"}`} id="toggleIcon"></i>
          </div>
          <span className="widget-text" id="themeText">
            {theme === "dark" ? tLang.common.theme_dark : tLang.common.theme_light}
          </span>
        </button>
      </div>

      <button type="button" className="toggle-widget install-app-btn" onClick={() => setIsModalOpen(true)} title={tLang.login.install_app}>
        <div className="icon-orb" aria-hidden="true">
          <i className="fa-solid fa-download"></i>
        </div>
        <span className="widget-text">
          {tLang.login.install_app}
        </span>
      </button>

      <div
        className="scene-wrapper"
        ref={wrapperRef}
        onMouseMove={handleMouseMove}
        onMouseLeave={handleMouseLeave}
      >
        <div className="auth-prism" ref={prismRef}>
          <div className="prism-header">
            <div className={`logo-container ${logoState}`} id="logoContainer">
              <Image src="/images/kristal-puncak.webp" width={120} height={120} className="logo-part part-1" alt="" aria-hidden="true" />
              <Image src="/images/tanduk-perak.webp" width={120} height={120} className="logo-part part-2" alt="" aria-hidden="true" />
              <Image src="/images/zamrud-hijau.webp" width={120} height={120} className="logo-part part-3" alt="" aria-hidden="true" />
              <Image src="/images/cincin-emas.webp" width={120} height={120} className="logo-part part-4" alt="" aria-hidden="true" />
              <Image src="/images/mahkota-emas.webp" width={120} height={120} className="logo-part part-5" alt="" aria-hidden="true" />
              <Image src={t('login_hero_image', '/images/logo-utuh.webp')} width={120} height={120} className="logo-utuh" alt="Expedient Logo" priority unoptimized />
            </div>
            <div className="subtitle-spec">{tLang.hero.title}</div>
            <h1 className="title-holo">{tLang.login.title}</h1>
          </div>

          <form action="/auth/login" method="POST" onSubmit={handleFormSubmit}>
            <div className="input-group">
              <input
                type="email"
                name="email"
                id="email"
                className="input-control"
                required
                placeholder=" "
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                ref={emailInputRef}
              />
              <label htmlFor="email" className="input-label">{tLang.login.email_label}</label>
              <div className="input-neon-line"></div>
            </div>

            <div className="input-group">
              <input
                type={showPassword ? "text" : "password"}
                id="inputPw"
                name="password"
                className="input-control"
                required
                placeholder=" "
              />
              <label htmlFor="inputPw" className="input-label">{tLang.login.pass_label}</label>
              <div className="input-neon-line"></div>
              <button
                type="button"
                className="icon-eye-btn"
                onClick={() => setShowPassword(!showPassword)}
                aria-label={showPassword ? tLang.login.pass_label : tLang.login.pass_label}
                aria-pressed={showPassword}
              >
                <i className={`fa-solid ${showPassword ? "fa-eye-slash" : "fa-eye"}`} aria-hidden="true"></i>
              </button>
            </div>

            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginTop: "-10px", marginBottom: "15px" }}>
              <label style={{ color: "var(--text-muted)", fontSize: "clamp(0.75rem,1.4vh,0.82rem)", display: "flex", alignItems: "center", gap: "8px", minHeight: 44, cursor: "pointer" }}>
                <input type="checkbox" name="remember" style={{ accentColor: "#d4af37", cursor: "pointer", width: 18, height: 18 }} />
                {tLang.login.remember_me}
              </label>
              <Link href="/forgot-password" className="login-forgot-link" style={{ fontSize: "clamp(0.75rem,1.4vh,0.82rem)", textDecoration: "none", minHeight: 44, display: "inline-flex", alignItems: "center" }}>
                <i className="fa-solid fa-key" style={{ fontSize: "0.75rem", marginInlineEnd: "4px" }} aria-hidden="true"></i>{tLang.login.forgot_pass}
              </Link>
            </div>

            <div className="btn-rack">
              <div className="magnetic-wrap">
                <button type="submit" className="btn-prime magnetic-btn" disabled={isSubmitting}>
                  {isSubmitting ? (
                    <>
                      <i className="fa-solid fa-circle-notch fa-spin" aria-hidden="true"></i> {tLang.login.btn_submitting}
                    </>
                  ) : (
                    <>
                      {tLang.login.btn_submit} <i className={`fa-solid ${locale === "ar" ? "fa-arrow-left-long" : "fa-arrow-right-long"}`} aria-hidden="true"></i>
                    </>
                  )}
                </button>
              </div>

              <div className="divider">
                <hr /><span>{tLang.common.alternative}</span><hr />
              </div>

              <div className="magnetic-wrap">
                <button
                  type="button"
                  className="btn-bio magnetic-btn"
                  onClick={handleLoginBiometric}
                  disabled={isBioLoading}
                >
                  {isBioLoading ? (
                    <>
                      <i className="fa-solid fa-circle-notch fa-spin" aria-hidden="true"></i> {tLang.common.loading}
                    </>
                  ) : (
                    <>
                      <i className="fa-solid fa-fingerprint" style={{ fontSize: "1.1rem" }} aria-hidden="true"></i> {tLang.login.btn_bio}
                    </>
                  )}
                </button>
              </div>
            </div>
          </form>

          <div className="register-link">
            {tLang.login.no_account} <Link href="/register">{tLang.login.register_link}</Link>
          </div>

          <div
            className="register-link return-link"
            style={{
              marginTop: "10px",
              paddingTop: "15px",
              display: "flex",
              justifyContent: isAppMode ? "center" : "space-between",
              flexWrap: "wrap",
              gap: "8px",
            }}
          >
            {isAppMode ? (
              <Link href="/beranda">
                <i className="fa-solid fa-compass" aria-hidden="true"></i>{" "}
                {locale === "ar"
                  ? "التصفح كزائر (المتحف والقرآن)"
                  : locale === "en"
                  ? "Browse as Guest (Museum & Quran)"
                  : "Jelajahi Tanpa Login (Mode Tamu)"}
              </Link>
            ) : (
              <>
                <Link href="/"><i className={`fa-solid ${locale === "ar" ? "fa-arrow-right" : "fa-arrow-left"}`} aria-hidden="true"></i> {tLang.login.back_home}</Link>
                <Link href="/download" className="login-download-link" style={{ fontWeight: 600 }}><i className="fa-brands fa-android" aria-hidden="true"></i> {tLang.hero.cta_download}</Link>
              </>
            )}
          </div>
        </div>
      </div>

      <div
        className={`install-modal ${isModalOpen ? "active" : ""}`}
        id="installModal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="loginInstallModalTitle"
        onClick={() => setIsModalOpen(false)}
      >
        <div className="install-content" onClick={(e) => e.stopPropagation()}>
          <h2 id="loginInstallModalTitle" className="install-title">{tLang.login.install_modal_title}</h2>
          <div className="install-step">
            <div className="step-icon"><i className="fa-brands fa-android" aria-hidden="true"></i></div>
            <div className="step-text">
              <h4>{tLang.login.install_android_step}</h4>
              <p>{tLang.login.install_android_desc}</p>
            </div>
          </div>
          <div className="install-step">
            <div className="step-icon"><i className="fa-brands fa-apple" aria-hidden="true"></i></div>
            <div className="step-text">
              <h4>{tLang.login.install_ios_step}</h4>
              <p>{tLang.login.install_ios_desc}</p>
            </div>
          </div>
          <button type="button" className="btn-prime magnetic-btn" style={{ marginTop: "20px", width: "100%", borderRadius: "10px", fontSize: "0.84rem" }} onClick={() => setIsModalOpen(false)}>{tLang.login.install_got_it}</button>
        </div>
      </div>
    </div>
  );
}

export default function LoginClient() {
  return (
    <Suspense fallback={<div className="login-page" style={{ width: "100%", minHeight: "100dvh" }}><AuthCardSkeleton /></div>}>
      <LoginContent />
    </Suspense>
  );
}
