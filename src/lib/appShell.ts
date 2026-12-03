export const APP_NATIVE_USER_AGENT_TOKEN = "ExpedientNativeApp";
export const PWA_ENTRY_SOURCE_PARAM = "source";
export const PWA_ENTRY_SOURCE_VALUE = "pwa";

/**
 * Determines on the server/middleware whether an incoming HTTP request to `/`
 * originated from the native Capacitor APK or an installed PWA launcher.
 * Normal desktop/mobile web browser requests always return `false`.
 */
export function isAppEntryServerRequest(
  pathname: string,
  searchParams: URLSearchParams,
  userAgent: string | null | undefined
): boolean {
  if (pathname !== "/") return false;
  const ua = userAgent || "";
  if (ua.toLowerCase().includes(APP_NATIVE_USER_AGENT_TOKEN.toLowerCase())) {
    return true;
  }
  return searchParams.get(PWA_ENTRY_SOURCE_PARAM) === PWA_ENTRY_SOURCE_VALUE;
}

/**
 * Target destination when entering App Mode:
 * - Authenticated users go straight to `/beranda`
 * - Guests go to `/login` (with optional guest link to `/beranda`)
 */
export function getAppEntryRedirectPath(isLoggedIn: boolean): "/beranda" | "/login" {
  return isLoggedIn ? "/beranda" : "/login";
}

/**
 * Detects whether the current window is running as an installed PWA
 * (iOS Safari Home Screen WebApp or Chrome/Edge standalone display mode).
 */
export function isStandalonePwa(): boolean {
  if (typeof window === "undefined") return false;
  const isIosStandalone = Boolean((window.navigator as { standalone?: boolean }).standalone);
  const isDisplayStandalone = window.matchMedia?.("(display-mode: standalone)")?.matches === true;
  return isIosStandalone || isDisplayStandalone;
}

/**
 * Pure runtime detector (safe to call inside React `useEffect`) checking
 * whether the current browser context is an installed PWA standalone window
 * or Capacitor native WebView shell. Returns `false` in normal web browsers.
 */
export function isAppModeClient(): boolean {
  if (typeof window === "undefined" || typeof navigator === "undefined") {
    return false;
  }

  const win = window as unknown as {
    ExpedientNativeBridge?: unknown;
    Capacitor?: { isNativePlatform?: () => boolean };
  };

  if (win.ExpedientNativeBridge) return true;
  if (win.Capacitor?.isNativePlatform?.()) return true;

  const ua = navigator.userAgent || "";
  if (ua.includes(APP_NATIVE_USER_AGENT_TOKEN)) return true;

  return isStandalonePwa();
}
