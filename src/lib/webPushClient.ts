"use client";

import {
  isAndroidNativeApp,
  requestSystemNotificationPermission,
} from "@/lib/notificationHelper";

export function isIosDevice(): boolean {
  if (typeof window === "undefined" || typeof navigator === "undefined") return false;
  const ua = navigator.userAgent || "";
  const isTouchMac = navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1;
  return /iPhone|iPad|iPod/i.test(ua) || isTouchMac;
}

export function isStandalonePwa(): boolean {
  if (typeof window === "undefined") return false;
  return (
    Boolean((window.navigator as { standalone?: boolean }).standalone) ||
    window.matchMedia?.("(display-mode: standalone)")?.matches === true
  );
}

export function isIosWebSafari(): boolean {
  if (!isIosDevice() || isAndroidNativeApp()) return false;
  return !isStandalonePwa();
}

export function isIosStandalonePwa(): boolean {
  if (!isIosDevice() || isAndroidNativeApp()) return false;
  return isStandalonePwa();
}

/**
 * Requests browser/PWA notification permission under a user gesture,
 * subscribes via PushManager using NEXT_PUBLIC_VAPID_PUBLIC_KEY,
 * and persists the subscription to /api/push/subscribe.
 */
export async function subscribeBrowserToWebPush(): Promise<
  "granted" | "denied" | "default" | "unsupported"
> {
  const permission = await requestSystemNotificationPermission();
  if (permission !== "granted") {
    return permission;
  }

  if (
    typeof window === "undefined" ||
    !("serviceWorker" in navigator) ||
    !("PushManager" in window)
  ) {
    return permission;
  }

  const vapidKey = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;
  if (!vapidKey) {
    return permission;
  }

  try {
    const reg = await navigator.serviceWorker.ready;
    let sub = await reg.pushManager.getSubscription();
    if (!sub) {
      const padding = "=".repeat((4 - (vapidKey.length % 4)) % 4);
      const base64 = (vapidKey + padding).replace(/-/g, "+").replace(/_/g, "/");
      const rawData = window.atob(base64);
      const outputArray = new Uint8Array(rawData.length);
      for (let i = 0; i < rawData.length; i++) {
        outputArray[i] = rawData.charCodeAt(i);
      }
      sub = await reg.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: outputArray,
      });
    }

    await fetch("/api/push/subscribe", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(sub),
    });
  } catch (err) {
    console.warn("[WebPush] Subscription notice:", err);
  }

  return permission;
}
