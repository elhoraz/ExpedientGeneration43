import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..');

describe('MOB-01: Account Deletion Validation Logic', () => {
  function validateAccountDeletionPayload(body) {
    const confirmationText = String(body?.confirmation || "").trim().toUpperCase();
    if (confirmationText !== "HAPUS") {
      return { ok: false, error: "Konfirmasi tidak valid. Harap ketik 'HAPUS' untuk menyetujui penghapusan akun." };
    }
    return { ok: true };
  }

  it('MUST reject empty confirmation', () => {
    const res = validateAccountDeletionPayload({});
    assert.equal(res.ok, false);
  });

  it('MUST reject incorrect confirmation text', () => {
    const res = validateAccountDeletionPayload({ confirmation: "delete" });
    assert.equal(res.ok, false);
  });

  it('MUST accept valid "HAPUS" confirmation (case-insensitive & trimmed)', () => {
    assert.equal(validateAccountDeletionPayload({ confirmation: "HAPUS" }).ok, true);
    assert.equal(validateAccountDeletionPayload({ confirmation: "hapus " }).ok, true);
    assert.equal(validateAccountDeletionPayload({ confirmation: " Hapus" }).ok, true);
  });
});

describe('MOB-02: UGC Moderation Logic (Report & Block)', () => {
  function validateReportPayload(userId, body) {
    const { reported_user_id, reason } = body || {};
    if (!reported_user_id || !reason) {
      return { ok: false, error: "Target pengguna dan alasan pelaporan wajib diisi." };
    }
    if (reported_user_id === userId) {
      return { ok: false, error: "Anda tidak dapat melaporkan akun Anda sendiri." };
    }
    return { ok: true };
  }

  function validateBlockPayload(userId, body) {
    const { target_user_id, action = "block" } = body || {};
    if (!target_user_id) {
      return { ok: false, error: "Target pengguna wajib ditentukan." };
    }
    if (target_user_id === userId) {
      return { ok: false, error: "Anda tidak dapat memblokir akun Anda sendiri." };
    }
    if (action !== "block" && action !== "unblock") {
      return { ok: false, error: "Aksi tidak valid." };
    }
    return { ok: true };
  }

  it('MUST reject reporting oneself', () => {
    const res = validateReportPayload("user-123", { reported_user_id: "user-123", reason: "Spam" });
    assert.equal(res.ok, false);
    assert.equal(res.error, "Anda tidak dapat melaporkan akun Anda sendiri.");
  });

  it('MUST accept valid report for another user', () => {
    const res = validateReportPayload("user-123", { reported_user_id: "user-456", reason: "Spam atau Penipuan" });
    assert.equal(res.ok, true);
  });

  it('MUST reject blocking oneself', () => {
    const res = validateBlockPayload("user-123", { target_user_id: "user-123", action: "block" });
    assert.equal(res.ok, false);
    assert.equal(res.error, "Anda tidak dapat memblokir akun Anda sendiri.");
  });

  it('MUST accept blocking and unblocking valid target', () => {
    assert.equal(validateBlockPayload("user-123", { target_user_id: "user-456", action: "block" }).ok, true);
    assert.equal(validateBlockPayload("user-123", { target_user_id: "user-456", action: "unblock" }).ok, true);
  });
});

describe('MOB-03: Capacitor 6+ Android Configuration', () => {
  it('Capacitor config must define valid appId and androidScheme', async () => {
    // Dynamic import to verify syntax and properties
    const config = (await import('../capacitor.config.ts')).default;
    assert.equal(config.appId, 'com.expedient43.app');
    assert.equal(config.appName, 'Expedient 43');
    assert.equal(config.server?.androidScheme, 'https');
    assert.ok(config.plugins?.Keyboard);
    assert.ok(config.plugins?.StatusBar);
  });
});

describe('MOB-04: Free PWA Offline Ibadah, Web Push SW & iOS Standalone Polish', () => {
  it('Custom Service Worker handles push & notificationclick events for Web/iOS PWA', () => {
    const swWorkerPath = path.join(ROOT_DIR, 'worker/index.js');
    assert.ok(fs.existsSync(swWorkerPath), 'worker/index.js must exist');
    const workerSrc = fs.readFileSync(swWorkerPath, 'utf8');
    assert.ok(workerSrc.includes('addEventListener("push"'), 'Must handle incoming push events');
    assert.ok(workerSrc.includes('addEventListener("notificationclick"'), 'Must handle notification clicks cleanly');
    assert.ok(workerSrc.includes('showNotification'), 'Must render system push notification');
  });

  it('next.config.ts enables offline document fallback and runtime ibadah caching', () => {
    const nextCfg = fs.readFileSync(path.join(ROOT_DIR, 'next.config.ts'), 'utf8');
    assert.ok(nextCfg.includes('customWorkerSrc: "worker"'), 'Must inject worker/index.js into SW');
    assert.ok(nextCfg.includes('document: "/offline"'), 'Must configure /offline document fallback');
    assert.ok(nextCfg.includes('expedient-ibadah-pages'), 'Must cache core ibadah pages for offline use');
  });

  it('iOS PWA prompt & cross-platform saveMediaFile helper exist cleanly', () => {
    const promptSrc = fs.readFileSync(path.join(ROOT_DIR, 'src/components/layout/IosPwaPrompt.tsx'), 'utf8');
    const saveSrc = fs.readFileSync(path.join(ROOT_DIR, 'src/lib/saveMediaFile.ts'), 'utf8');
    assert.ok(promptSrc.includes('isIosWebSafari') && promptSrc.includes('isIosStandalonePwa'));
    assert.ok(promptSrc.includes('subscribeBrowserToWebPush'));
    assert.ok(saveSrc.includes('saveMediaToGallery') && saveSrc.includes('navigator.canShare'));
  });
});

describe('MOB-05: Web Landing vs App Mode (Android APK & iOS PWA) Entry Routing', () => {
  it('Normal web browsers visiting `/` stay on Landing Page while APK and PWA launchers route to `/login` or `/beranda`', async () => {
    const { isAppEntryServerRequest, getAppEntryRedirectPath } = await import('../src/lib/appShell.ts');

    const emptyParams = new URLSearchParams();
    const pwaParams = new URLSearchParams('source=pwa');
    const webUa = 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 Mobile/15E148 Safari/604.1';
    const desktopUa = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/131.0.0.0 Safari/537.36';
    const apkUa = 'Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 Chrome/128.0.0.0 Mobile Safari/537.36 ExpedientNativeApp/1.2.4';

    assert.equal(isAppEntryServerRequest('/', emptyParams, webUa), false, 'Mobile Safari must keep normal landing page');
    assert.equal(isAppEntryServerRequest('/', emptyParams, desktopUa), false, 'Desktop Chrome must keep normal landing page');
    assert.equal(isAppEntryServerRequest('/', emptyParams, apkUa), true, 'Android APK UA on `/` must trigger app entry');
    assert.equal(isAppEntryServerRequest('/', pwaParams, webUa), true, 'PWA start_url `?source=pwa` on `/` must trigger app entry');

    assert.equal(isAppEntryServerRequest('/quran', emptyParams, apkUa), false, 'Deep links inside APK must not be redirected');
    assert.equal(isAppEntryServerRequest('/beranda', pwaParams, webUa), false, 'Non-root paths must not be intercepted');

    assert.equal(getAppEntryRedirectPath(false), '/login');
    assert.equal(getAppEntryRedirectPath(true), '/beranda');
  });

  it('Manifest start_url, middleware, LandingContent, Login, and Sidebar implement loop-free app-mode flow', () => {
    const webmanifest = JSON.parse(fs.readFileSync(path.join(ROOT_DIR, 'public/manifest.webmanifest'), 'utf8'));
    const manifestJson = JSON.parse(fs.readFileSync(path.join(ROOT_DIR, 'public/manifest.json'), 'utf8'));
    const middlewareSrc = fs.readFileSync(path.join(ROOT_DIR, 'src/lib/supabase/middleware.ts'), 'utf8');
    const landingSrc = fs.readFileSync(path.join(ROOT_DIR, 'src/components/landing/LandingContent.tsx'), 'utf8');
    const loginSrc = fs.readFileSync(path.join(ROOT_DIR, 'src/app/login/page.tsx'), 'utf8');
    const sidebarSrc = fs.readFileSync(path.join(ROOT_DIR, 'src/components/layout/Sidebar.tsx'), 'utf8');

    assert.equal(webmanifest.start_url, '/?source=pwa');
    assert.equal(manifestJson.start_url, '/?source=pwa');
    assert.ok(middlewareSrc.includes('isAppEntryServerRequest') && middlewareSrc.includes('getAppEntryRedirectPath'));
    assert.ok(landingSrc.includes('isAppModeClient'));
    assert.ok(loginSrc.includes('isAppModeClient') && loginSrc.includes('href="/beranda"'));
    assert.ok(sidebarSrc.includes('isAppModeClient') && sidebarSrc.includes('item.href === "/"'));
  });
});
