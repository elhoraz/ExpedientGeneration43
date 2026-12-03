"use client";

import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import LoadingScreen from "./LoadingScreen";
import AppUpdateChecker from "./AppUpdateChecker";
import AppNotificationManager from "./AppNotificationManager";
import IosPwaPrompt from "./IosPwaPrompt";
import DynamicPageTranslator from "@/components/i18n/DynamicPageTranslator";
import CommandPalette from "@/components/layout/CommandPalette";
import { ToastProvider } from "./AegisToast";
import { ConfirmProvider } from "./AegisConfirm";
import { AuthProvider } from "@/components/providers/AuthContext";

import { createClient } from "@/lib/supabase/client";
import { initAegisSentinelWatcher } from "@/lib/sentinel/clientWatcher";

export default function ClientLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const [isOffline, setIsOffline] = useState(false);

  // Lazy-expose window.gsap on demand for legacy animation scripts without bloating initial root parse
  useEffect(() => {
    if (typeof window === "undefined" || (window as any).gsap) return;
    let cancelled = false;
    const loadGsap = () => {
      if (cancelled || (window as any).gsap) return;
      import("gsap")
        .then((mod) => {
          if (!cancelled && !(window as any).gsap) {
            (window as any).gsap = mod.default;
          }
        })
        .catch(() => {});
    };

    const ric = (window as any).requestIdleCallback;
    const idleId = typeof ric === "function" ? ric(loadGsap, { timeout: 1500 }) : setTimeout(loadGsap, 200);
    return () => {
      cancelled = true;
      if (typeof ric === "function" && typeof (window as any).cancelIdleCallback === "function") {
        (window as any).cancelIdleCallback(idleId);
      } else {
        clearTimeout(idleId as ReturnType<typeof setTimeout>);
      }
    };
  }, [pathname]);

  // Inisialisasi 24/7 Automated Error Watchdog (Aegis Sentinel)
  useEffect(() => {
    initAegisSentinelWatcher();
  }, []);

  // Handle Native Android Push Notification Tap & Pending Navigation
  useEffect(() => {
    if (typeof window === "undefined") return;

    const checkPendingNavigation = () => {
      try {
        if ((window as any).ExpedientNativeBridge?.getPendingNavigateUrl) {
          const pendingUrl = (window as any).ExpedientNativeBridge.getPendingNavigateUrl();
          if (pendingUrl && pendingUrl.trim().length > 0) {
            console.log("[NativeBridge] Redirecting to pending notification URL:", pendingUrl);
            let target = pendingUrl.trim();
            if (target.startsWith("http://") || target.startsWith("https://")) {
              try {
                const u = new URL(target);
                target = u.pathname + u.search + u.hash;
              } catch { }
            }
            if (target && window.location.pathname + window.location.search !== target) {
              window.location.href = target;
            }
          }
        }
      } catch (e) {
        console.warn("Error checking pending navigation:", e);
      }
    };

    checkPendingNavigation();
    const t1 = setTimeout(checkPendingNavigation, 600);
    const t2 = setTimeout(checkPendingNavigation, 1600);

    // Global listener for onNewIntent navigation
    (window as any).expedientNavigate = (path: string) => {
      if (path && window.location.pathname + window.location.search !== path) {
        window.location.href = path;
      }
    };

    return () => {
      clearTimeout(t1);
      clearTimeout(t2);
      delete (window as any).expedientNavigate;
    };
  }, []);


  // Handle Supabase Auth Hash Fragment verification (solves implicit flow and email redirects)
  useEffect(() => {
    if (typeof window === "undefined") return;
    const hash = window.location.hash;
    if (!hash || hash.length < 2) return;

    if (hash.includes("access_token=") || hash.includes("error_description=")) {
      const params = new URLSearchParams(hash.substring(1));
      const accessToken = params.get("access_token");
      const refreshToken = params.get("refresh_token");
      const errorDesc = params.get("error_description");

      if (accessToken) {
        const supabase = createClient();
        supabase.auth.setSession({
          access_token: accessToken,
          refresh_token: refreshToken || "",
        }).then(async ({ data, error }) => {
          if (!error && data.user) {
            try {
              await fetch("/api/auth/activate", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ userId: data.user.id }),
              });
            } catch { }
            window.history.replaceState(null, "", window.location.pathname);
            window.location.href = "/beranda";
          }
        });
      } else if (errorDesc) {
        window.history.replaceState(null, "", window.location.pathname);
        if (window.location.pathname !== "/login") {
          window.location.href = `/login?error=${encodeURIComponent(errorDesc)}&expired=true`;
        }
      }
    }
  }, []);

  // Network offline/online detector (Task 16)
  useEffect(() => {
    if (typeof window !== "undefined") {
      setIsOffline(!navigator.onLine);
      const handleOnline = () => setIsOffline(false);
      const handleOffline = () => setIsOffline(true);
      window.addEventListener("online", handleOnline);
      window.addEventListener("offline", handleOffline);
      return () => {
        window.removeEventListener("online", handleOnline);
        window.removeEventListener("offline", handleOffline);
      };
    }
  }, []);

  // Auto-recover from ChunkLoadError when a new deployment invalidates cached static chunks
  useEffect(() => {
    if (typeof window === "undefined") return;

    const handleChunkError = (event: any) => {
      const msg = String(
        event?.message ||
        event?.reason?.message ||
        event?.reason ||
        event ||
        ""
      );
      if (
        msg.includes("Failed to load chunk") ||
        msg.includes("ChunkLoadError") ||
        msg.includes("Loading chunk")
      ) {
        const lastReload = sessionStorage.getItem("chunk_reload_retry");
        const now = Date.now();
        if (!lastReload || now - Number(lastReload) > 10000) {
          sessionStorage.setItem("chunk_reload_retry", String(now));
          window.location.reload();
        }
      }
    };

    window.addEventListener("error", handleChunkError);
    window.addEventListener("unhandledrejection", handleChunkError);

    return () => {
      window.removeEventListener("error", handleChunkError);
      window.removeEventListener("unhandledrejection", handleChunkError);
    };
  }, []);



  // 1. Handle theme and meta color
  useEffect(() => {
    const savedTheme = localStorage.getItem("expedient_theme") || "dark";
    document.documentElement.setAttribute("data-theme", savedTheme);

    const metaThemeColor = document.querySelector('meta[name="theme-color"]');
    if (metaThemeColor) {
      metaThemeColor.setAttribute("content", savedTheme === "light" ? "#f6f5f1" : "#060b14");
    }
  }, []);

  // 2. Custom Cursor (Hanya Desktop & Showcase Routes)
  useEffect(() => {
    if (typeof window === "undefined") return;
    const isCoarseOnly = window.matchMedia && window.matchMedia('(pointer: coarse) and (hover: none)').matches;
    const hasFinePointer = window.matchMedia && window.matchMedia('(pointer: fine)').matches;
    if (window.innerWidth <= 1024 || isCoarseOnly || !hasFinePointer) return;

    const isLite = document.documentElement.getAttribute("data-perf") === "lite";
    if (isLite) return;

    const cursorDot = document.getElementById("cursorDot");
    const cursorRing = document.getElementById("cursorRing");
    if (!cursorDot || !cursorRing) return;

    let rafId: number | null = null;
    let mouseX = 0;
    let mouseY = 0;

    const moveCursor = (e: MouseEvent) => {
      const isShowcase = document.body.classList.contains("page-landing") || document.body.classList.contains("page-beranda");
      if (!isShowcase) return;

      mouseX = e.clientX;
      mouseY = e.clientY;
      if (!rafId) {
        rafId = requestAnimationFrame(() => {
          cursorDot.style.left = mouseX + "px";
          cursorDot.style.top = mouseY + "px";
          cursorRing.style.left = mouseX + "px";
          cursorRing.style.top = mouseY + "px";
          rafId = null;
        });
      }
    };
    document.addEventListener("mousemove", moveCursor);

    const handleMouseEnter = () => {
      cursorRing.style.transform = "translate(-50%, -50%) scale(1.5)";
      cursorRing.style.borderColor = "#d4af37";
    };
    const handleMouseLeave = () => {
      cursorRing.style.transform = "translate(-50%, -50%) scale(1)";
      cursorRing.style.borderColor = "rgba(212,175,55,0.5)";
    };

    const interactiveEls = document.querySelectorAll("a, button, .hover-trigger, .cursor-bind, input, textarea, select");
    interactiveEls.forEach((el) => {
      el.addEventListener("mouseenter", handleMouseEnter);
      el.addEventListener("mouseleave", handleMouseLeave);
    });

    return () => {
      if (rafId) cancelAnimationFrame(rafId);
      document.removeEventListener("mousemove", moveCursor);
      interactiveEls.forEach((el) => {
        el.removeEventListener("mouseenter", handleMouseEnter);
        el.removeEventListener("mouseleave", handleMouseLeave);
      });
    };
  }, []);

  // 3. Ambient Particles (Desktop High & Mid-End Balanced, hanya pada showcase routes `/` dan `/beranda`)
  useEffect(() => {
    if (typeof window === "undefined") return;

    const canvas = document.getElementById("particles-js") as HTMLCanvasElement;
    if (!canvas) return;

    const perfMode = document.documentElement.getAttribute("data-perf");
    const isLite = perfMode === "lite";
    const isShowcasePath = pathname === "/" || pathname === "/beranda";

    if (isLite || !isShowcasePath) {
      canvas.style.display = "none";
      return;
    }

    canvas.style.display = "block";
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;

    const isMobileMid = perfMode === "balanced" || window.innerWidth < 768;
    const count = isMobileMid ? 14 : 30;
    const particles: Array<{
      x: number; y: number; size: number; speedY: number; speedX: number;
      opacity: number; life: number; maxLife: number;
    }> = [];

    for (let i = 0; i < count; i++) {
      particles.push({
        x: Math.random() * canvas.width,
        y: Math.random() * canvas.height,
        size: Math.random() * 2 + 0.5,
        speedY: -(Math.random() * 0.3 + 0.1),
        speedX: (Math.random() - 0.5) * 0.2,
        opacity: Math.random() * 0.4 + 0.1,
        life: Math.random() * 200 + 100,
        maxLife: 300,
      });
    }

    let animId: number | null = null;
    const animate = () => {
      if (document.hidden) {
        animId = null;
        return;
      }

      ctx.clearRect(0, 0, canvas.width, canvas.height);
      particles.forEach((p) => {
        p.y += p.speedY;
        p.x += p.speedX;
        p.life--;
        if (p.life <= 0 || p.y < -10) {
          p.x = Math.random() * canvas.width;
          p.y = canvas.height + 10;
          p.life = p.maxLife;
        }
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(212, 175, 55, ${p.opacity})`;
        ctx.fill();
      });
      animId = requestAnimationFrame(animate);
    };
    animate();

    const handleVisibility = () => {
      if (!document.hidden && animId === null) {
        animate();
      }
    };
    const handleResize = () => {
      canvas.width = window.innerWidth;
      canvas.height = window.innerHeight;
    };
    window.addEventListener("resize", handleResize, { passive: true });
    document.addEventListener("visibilitychange", handleVisibility);

    return () => {
      if (animId !== null) cancelAnimationFrame(animId);
      window.removeEventListener("resize", handleResize);
      document.removeEventListener("visibilitychange", handleVisibility);
    };
  }, [pathname]);

  const isPublicMicrosite = pathname?.startsWith("/b/");

  return (
    <AuthProvider>
      <ConfirmProvider>
        <ToastProvider>
        {isOffline && (
          <div
            style={{
              position: "fixed",
              top: "16px",
              left: "50%",
              transform: "translateX(-50%)",
              zIndex: 999999,
              background: "rgba(25, 18, 12, 0.95)",
              border: "1px solid rgba(212, 175, 55, 0.5)",
              color: "#f3e5ab",
              padding: "10px 22px",
              borderRadius: "50px",
              fontSize: "0.82rem",
              fontWeight: 600,
              display: "flex",
              alignItems: "center",
              gap: "10px",
              boxShadow: "0 10px 30px rgba(0,0,0,0.8)",
              backdropFilter: "blur(12px)",
              pointerEvents: "none"
            }}
          >
            <i className="fa-solid fa-triangle-exclamation" style={{ color: "#e6a100" }}></i>
            <span>Koneksi internet terputus · Sinkronisasi real-time dijeda</span>
          </div>
        )}
        {!isPublicMicrosite && <LoadingScreen />}
        {!isPublicMicrosite && <AppUpdateChecker />}
        {!isPublicMicrosite && <AppNotificationManager />}
        {!isPublicMicrosite && <IosPwaPrompt />}
        <DynamicPageTranslator />
        {children}
        {!isPublicMicrosite && <CommandPalette />}
        </ToastProvider>
      </ConfirmProvider>
    </AuthProvider>
  );
}
