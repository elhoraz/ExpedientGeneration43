"use client";

import { isAndroidNativeApp } from "@/lib/notificationHelper";
import { isIosDevice, isStandalonePwa } from "@/lib/webPushClient";

export type SaveImageMethod = "native_gallery" | "share_sheet" | "download" | "preview";

export interface SaveImageOptions {
  dataUrl?: string;
  blob?: Blob | null;
  filename: string;
  mimeType?: string;
  title?: string;
  text?: string;
}

function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => resolve(String(reader.result || ""));
    reader.onerror = () => reject(reader.error || new Error("Failed to read Blob"));
    reader.readAsDataURL(blob);
  });
}

async function dataUrlToBlob(dataUrl: string, fallbackMime = "image/png"): Promise<Blob> {
  const res = await fetch(dataUrl);
  const blob = await res.blob();
  return blob.type ? blob : new Blob([blob], { type: fallbackMime });
}

/**
 * Cross-platform image exporter optimized for:
 * - Android Native APK (saves straight to MediaStore gallery)
 * - iOS Safari & Home Screen Standalone PWA (uses native Share Sheet -> Save Image)
 * - Desktop & standard Android browsers (triggers standard file download)
 */
export async function saveGeneratedImage({
  dataUrl,
  blob,
  filename,
  mimeType = "image/png",
  title,
  text,
}: SaveImageOptions): Promise<SaveImageMethod> {
  if (typeof window === "undefined") return "preview";

  // 1. Android APK Native Bridge -> Direct MediaStore Gallery Save
  const nativeBridge = (window as unknown as {
    ExpedientNativeBridge?: {
      saveMediaToGallery?: (base64: string, name: string, mime: string) => boolean;
    };
  }).ExpedientNativeBridge;

  if (isAndroidNativeApp() && nativeBridge?.saveMediaToGallery) {
    try {
      const payloadUrl = dataUrl || (blob ? await blobToDataUrl(blob) : "");
      if (payloadUrl) {
        const saved = nativeBridge.saveMediaToGallery(payloadUrl, filename, mimeType);
        if (saved) return "native_gallery";
      }
    } catch (err) {
      console.warn("[saveGeneratedImage] Native gallery save notice:", err);
    }
  }

  // Resolve Blob for iOS Share Sheet (or URL download fallback)
  let resolvedBlob = blob || null;
  if (!resolvedBlob && dataUrl) {
    try {
      resolvedBlob = await dataUrlToBlob(dataUrl, mimeType);
    } catch {
      resolvedBlob = null;
    }
  }

  // 2. iOS Safari & Standalone Home Screen PWA -> Native Share Sheet ("Save Image")
  const onIos = isIosDevice();
  const inStandalone = isStandalonePwa();
  if ((onIos || inStandalone) && resolvedBlob && typeof File !== "undefined") {
    try {
      const file = new File([resolvedBlob], filename, { type: mimeType });
      if (navigator.canShare?.({ files: [file] }) && typeof navigator.share === "function") {
        await navigator.share({
          files: [file],
          title: title || filename,
          text,
        });
        return "share_sheet";
      }
    } catch (err) {
      const errName = (err as { name?: string })?.name;
      if (errName === "AbortError") {
        // User intentionally dismissed the Share Sheet without erroring
        return "share_sheet";
      }
    }

    // In iOS Standalone PWA without Web Share Level 2, <a download> silently fails or traps navigation
    if (onIos && inStandalone) {
      return "preview";
    }
  }

  // 3. Standard Desktop / Chrome Browser Download
  const resolvedUrl = dataUrl || (resolvedBlob ? URL.createObjectURL(resolvedBlob) : "");
  if (!resolvedUrl) return "preview";

  const link = document.createElement("a");
  link.download = filename;
  link.href = resolvedUrl;
  link.rel = "noopener";
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);

  if (!dataUrl && resolvedUrl.startsWith("blob:")) {
    setTimeout(() => URL.revokeObjectURL(resolvedUrl), 4000);
  }

  return "download";
}
