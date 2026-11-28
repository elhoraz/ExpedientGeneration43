"use client";

import QRCode from "qrcode";

export type CardThemeMode = "dark" | "light";

export interface CardIdentityData {
  nama: string;
  panggilan: string;
  nomorId: string;
  domisili: string;
  angkatanLabel: string;
  berlakuLabel: string;
  maskedCardNumber: string;
}

export interface ArtworkPaintTargets {
  cCtx: CanvasRenderingContext2D;
  pCtx?: CanvasRenderingContext2D | null;
  bCtx?: CanvasRenderingContext2D | null;
}

export interface LoadedCardAssets {
  crestImg?: HTMLImageElement | null;
  avatarImg?: HTMLImageElement | null;
  qrCanvas?: HTMLCanvasElement | null;
}

/**
 * Encodes PBR surface attributes into RGB channels of a single texture:
 * - R: Restrained holographic security foil mask (edge security line & seal rim ONLY)
 * - G: Micro-surface roughness (low = glossy piano lacquer, high = matte QR paper)
 * - B: Metalness (high = 24K stamped gold bullion)
 */
export function pbrSurface(holo: number, roughness: number, metalness: number): string {
  const r = Math.max(0, Math.min(255, Math.round(holo * 255)));
  const g = Math.max(10, Math.min(250, Math.round(roughness * 255)));
  const b = Math.max(4, Math.min(252, Math.round(metalness * 255)));
  return `rgb(${r}, ${g}, ${b})`;
}

const PBR_OBSIDIAN_LACQUER = pbrSurface(0.0, 0.14, 0.02);
const PBR_OBSIDIAN_SATIN_BACK = pbrSurface(0.0, 0.15, 0.02);
const PBR_SATIN_BAND = pbrSurface(0.0, 0.52, 0.02);
const PBR_GOLD_BULLION = pbrSurface(0.03, 0.24, 0.86);
const PBR_HOLO_FOIL = pbrSurface(0.42, 0.2, 0.88);
const PBR_PORTRAIT_GLASS = pbrSurface(0.0, 0.08, 0.03);
const PBR_MATTE_IVORY = pbrSurface(0.0, 0.88, 0.01);
const PBR_ENGRAVED_TYPE = pbrSurface(0.0, 0.24, 0.82);

let gyroPermissionRequested = false;

/** Requests iOS Safari Motion & Orientation sensor access safely once on user gesture. */
export async function requestDeviceGyroPermission(): Promise<boolean> {
  if (gyroPermissionRequested || typeof window === "undefined") return true;
  gyroPermissionRequested = true;
  const DeviceOri = window.DeviceOrientationEvent as
    | (typeof DeviceOrientationEvent & { requestPermission?: () => Promise<string> })
    | undefined;
  if (DeviceOri && typeof DeviceOri.requestPermission === "function") {
    try {
      const state = await DeviceOri.requestPermission();
      return state === "granted";
    } catch {
      return false;
    }
  }
  return true;
}

interface ResolvedFontStacks {
  serif: string;
  sans: string;
  tabular: string;
  signature: string;
}

let cachedFonts: ResolvedFontStacks | null = null;

function resolveVarFont(cssVar: string, fallback: string): string {
  if (typeof document === "undefined" || !document.body) return fallback;
  try {
    const el = document.createElement("span");
    el.style.fontFamily = `var(${cssVar}, ${fallback})`;
    el.style.position = "fixed";
    el.style.visibility = "hidden";
    el.style.pointerEvents = "none";
    document.body.appendChild(el);
    const computed = getComputedStyle(el).fontFamily;
    document.body.removeChild(el);
    return computed && computed.trim() ? computed : fallback;
  } catch {
    return fallback;
  }
}

/** Resolves actual next/font/google font families onto Canvas 2D contexts. */
export function resolveCardFontStacks(): ResolvedFontStacks {
  if (cachedFonts && typeof document !== "undefined") return cachedFonts;
  const resolved: ResolvedFontStacks = {
    serif: resolveVarFont("--font-playfair", '"Playfair Display", Georgia, serif'),
    sans: resolveVarFont("--font-inter", '"Inter", sans-serif'),
    tabular: resolveVarFont("--font-manrope", '"Manrope", "Inter", sans-serif'),
    signature: resolveVarFont(
      "--font-signature",
      '"Great Vibes", "Brush Script MT", "Snell Roundhand", cursive'
    ),
  };
  if (typeof document !== "undefined" && document.body) {
    cachedFonts = resolved;
  }
  return resolved;
}

/** Preloads card typography including calligraphic signature webfonts before Canvas painting. */
export async function ensureCardFontsLoaded(timeoutMs = 700): Promise<ResolvedFontStacks> {
  const fonts = resolveCardFontStacks();
  if (typeof document === "undefined" || !document.fonts) return fonts;
  try {
    await Promise.race([
      Promise.all([
        document.fonts.ready,
        document.fonts.load(`400 54px ${fonts.signature}`, "Elhoraz"),
        document.fonts.load(`700 32px ${fonts.serif}`),
        document.fonts.load(`600 22px ${fonts.sans}`),
        document.fonts.load(`700 24px ${fonts.tabular}`),
      ]),
      new Promise<void>((res) => setTimeout(res, timeoutMs)),
    ]);
  } catch {
    // Graceful fallback if font subsystem declines explicit load
  }
  return fonts;
}

const artworkImageCache = new Map<string, Promise<HTMLImageElement | null>>();
const artworkQrCache = new Map<string, Promise<HTMLCanvasElement | null>>();

const GOLD = "#d4af37";
const GOLD_BRIGHT = "#f5e19c";
const GOLD_DEEP = "#8f6b14";
const OBSIDIAN_0 = "#0d1320";
const OBSIDIAN_1 = "#070a12";
const OBSIDIAN_2 = "#030509";
const IVORY = "#f8fafc";
const SLATE_MUTED = "#94a3b8";

/** Formats a raw address string into a concise, dignified domicile label for card engraving. */
export function formatDomisiliLabel(raw?: string | null): string {
  if (!raw || !raw.trim()) return "Ponorogo · Jawa Timur";
  const cleaned = raw.trim().replace(/\s+/g, " ");
  if (cleaned.length <= 28) return cleaned;
  const parts = cleaned
    .split(/[,/-]/)
    .map((s) => s.trim())
    .filter(Boolean);
  if (parts.length >= 2) {
    const tail = `${parts[parts.length - 2]} · ${parts[parts.length - 1]}`;
    if (tail.length <= 30) return tail;
  }
  return cleaned.slice(0, 26).trim() + "…";
}

/** Generates and caches a crisp, zero-network local QR code canvas (`errorCorrectionLevel: H`). */
export function generateVerificationQrCanvas(
  verificationUrl: string,
  pixelSize = 480
): Promise<HTMLCanvasElement | null> {
  if (typeof document === "undefined" || !verificationUrl) {
    return Promise.resolve(null);
  }
  const cacheKey = `${verificationUrl}::${pixelSize}`;
  const cached = artworkQrCache.get(cacheKey);
  if (cached) return cached;

  const job = (async () => {
    try {
      const canvas = document.createElement("canvas");
      await QRCode.toCanvas(canvas, verificationUrl, {
        width: pixelSize,
        margin: 1,
        errorCorrectionLevel: "H",
        color: {
          dark: "#070a12",
          light: "#faf8f3",
        },
      });

      const { serif } = resolveCardFontStacks();
      const ctx = canvas.getContext("2d");
      if (ctx) {
        const c = canvas.width / 2;
        const r = canvas.width * 0.105;
        ctx.save();
        ctx.fillStyle = "#faf8f3";
        ctx.beginPath();
        ctx.arc(c, c, r + 5, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = "#070a12";
        ctx.beginPath();
        ctx.arc(c, c, r, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = GOLD;
        ctx.lineWidth = 3;
        ctx.stroke();

        ctx.fillStyle = GOLD_BRIGHT;
        ctx.font = `700 ${Math.round(r * 0.92)}px ${serif}`;
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText("43", c, c + 1);
        ctx.restore();
      }
      return canvas;
    } catch {
      artworkQrCache.delete(cacheKey);
      return null;
    }
  })();

  artworkQrCache.set(cacheKey, job);
  return job;
}

/** Loads and caches an artwork image safely so mode switches render zero-flicker frames. */
export function loadArtworkImage(url: string): Promise<HTMLImageElement | null> {
  if (!url || typeof Image === "undefined") {
    return Promise.resolve(null);
  }
  const cached = artworkImageCache.get(url);
  if (cached) return cached;

  const job = new Promise<HTMLImageElement | null>((resolve) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => resolve(img.naturalWidth > 0 ? img : null);
    img.onerror = () => {
      artworkImageCache.delete(url);
      resolve(null);
    };
    img.src = url;
  });

  artworkImageCache.set(url, job);
  return job;
}

/**
 * Fits a member's full name into 1 or 2 balanced lines without ever squishing glyph widths.
 */
function layoutDisplayName(
  ctx: CanvasRenderingContext2D,
  fullName: string,
  maxWidth: number,
  maxFontPx: number,
  minFontPx: number,
  family: string
): { lines: string[]; fontSize: number } {
  const normalized = (fullName || "ALUMNI EXPEDIENT").trim().replace(/\s+/g, " ").toUpperCase();

  // Try single line from maxFontPx down to a comfortable threshold
  const singleLineFloor = Math.round(maxFontPx * 0.72);
  for (let px = maxFontPx; px >= singleLineFloor; px -= 2) {
    ctx.font = `700 ${px}px ${family}`;
    if (ctx.measureText(normalized).width <= maxWidth) {
      return { lines: [normalized], fontSize: px };
    }
  }

  // Split into 2 balanced lines at word boundary closest to midpoint
  const words = normalized.split(" ");
  if (words.length >= 2) {
    let bestSplit = 1;
    let bestDiff = Infinity;
    for (let i = 1; i < words.length; i++) {
      const left = words.slice(0, i).join(" ");
      const right = words.slice(i).join(" ");
      const diff = Math.abs(left.length - right.length);
      if (diff < bestDiff) {
        bestDiff = diff;
        bestSplit = i;
      }
    }
    const line1 = words.slice(0, bestSplit).join(" ");
    const line2 = words.slice(bestSplit).join(" ");

    for (let px = Math.round(maxFontPx * 0.82); px >= minFontPx; px -= 2) {
      ctx.font = `700 ${px}px ${family}`;
      if (
        ctx.measureText(line1).width <= maxWidth &&
        ctx.measureText(line2).width <= maxWidth
      ) {
        return { lines: [line1, line2], fontSize: px };
      }
    }
    return { lines: [line1, line2], fontSize: minFontPx };
  }

  return { lines: [normalized], fontSize: minFontPx };
}

function marbleHash(x: number, y: number): number {
  let h = (Math.imul(x, 374761393) + Math.imul(y, 668265263)) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967295;
}

function marbleNoise(x: number, y: number): number {
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const fx = x - ix;
  const fy = y - iy;
  const ux = fx * fx * (3 - 2 * fx);
  const uy = fy * fy * (3 - 2 * fy);
  const a = marbleHash(ix, iy);
  const b = marbleHash(ix + 1, iy);
  const c = marbleHash(ix, iy + 1);
  const d = marbleHash(ix + 1, iy + 1);
  return a + (b - a) * ux + (c - a) * uy + (a - b - c + d) * ux * uy;
}

function marbleFbm(x: number, y: number, octaves: number): number {
  let value = 0;
  let amp = 0.5;
  let sx = x;
  let sy = y;
  for (let i = 0; i < octaves; i++) {
    value += amp * marbleNoise(sx, sy);
    sx = sx * 2.04 + 13.7;
    sy = sy * 2.04 + 29.3;
    amp *= 0.5;
  }
  return value;
}

export interface TextureTripletSet {
  colorCanvas: HTMLCanvasElement;
  pbrCanvas: HTMLCanvasElement;
  bumpCanvas: HTMLCanvasElement;
}

function createScaledCanvas(width: number, height: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  return [canvas, canvas.getContext("2d")!];
}

function drawUpscaled(src: HTMLCanvasElement, dstCtx: CanvasRenderingContext2D, w: number, h: number) {
  dstCtx.imageSmoothingEnabled = true;
  dstCtx.imageSmoothingQuality = "high";
  dstCtx.drawImage(src, 0, 0, w, h);
}

/**
 * Generates an organic geological Italian Calacatta Gold (Day) or Nero Marquina (Night)
 * marble texture triplet (Color, Metallic/Roughness PBR, & Bump) at 16:10 aspect ratio.
 */
export function createMarbleWallTextureSet(isDayMode: boolean, width: number): TextureTripletSet {
  const outW = Math.max(320, width);
  const outH = Math.round(outW * 0.625);
  const [colorCanvas, cCtx] = createScaledCanvas(outW, outH);
  const [pbrCanvas, pCtx] = createScaledCanvas(outW, outH);
  const [bumpCanvas, bCtx] = createScaledCanvas(outW, outH);

  const simW = outW <= 640 ? 320 : 624;
  const simH = Math.round(simW * 0.625);
  const [simC, simCCtx] = createScaledCanvas(simW, simH);
  const [simP, simPCtx] = createScaledCanvas(simW, simH);
  const [simB, simBCtx] = createScaledCanvas(simW, simH);

  const cImg = simCCtx.createImageData(simW, simH);
  const pImg = simPCtx.createImageData(simW, simH);
  const bImg = simBCtx.createImageData(simW, simH);
  const cData = cImg.data;
  const pData = pImg.data;
  const bData = bImg.data;

  for (let py = 0; py < simH; py++) {
    const ny = py / simH;
    for (let px = 0; px < simW; px++) {
      const nx = px / simW;
      const dx = nx - 0.5;
      const dy = ny - 0.5;
      const radial = Math.min(1, Math.hypot(dx * 1.12, dy * 1.15) / 0.72);

      const qx = nx * 2.8;
      const qy = ny * 1.85;
      const w1 = marbleFbm(qx + 4.2, qy + 1.9, 5);
      const w2 = marbleFbm(qx + 1.55 * w1 + 8.3, qy + 1.55 * w1 + 5.1, 5);
      const cloud = marbleFbm(nx * 2.3 + w1 * 0.75, ny * 1.6 + w2 * 0.75, 4);

      const diag = nx * 2.35 + ny * 1.45;
      const vein1 = Math.pow(1 - Math.abs(Math.sin((diag + w2 * 2.05) * Math.PI)), 22);
      const vein2 = Math.pow(
        1 - Math.abs(Math.sin((diag * 0.72 - ny * 1.1 + w1 * 1.9 + 0.35) * Math.PI)),
        8
      );
      const crispDetail = Math.pow(
        1 - Math.abs(Math.sin((nx * 4.4 + ny * 2.8 + w2 * 2.6) * Math.PI)),
        32
      );
      const goldGate = Math.max(0, Math.sin((nx * 3.1 - ny * 2.2 + w1 * 2.4) * Math.PI));
      const gMask = Math.min(
        1,
        crispDetail * goldGate * 1.15 + Math.pow(vein1, 2.2) * goldGate * 0.55
      );

      let r: number;
      let g: number;
      let b: number;
      if (isDayMode) {
        const baseR = 250 - radial * 15 - cloud * 10;
        const baseG = 247 - radial * 17 - cloud * 11;
        const baseB = 240 - radial * 21 - cloud * 13;
        r = baseR - vein2 * 16 - vein1 * 24 - crispDetail * 14;
        g = baseG - vein2 * 17 - vein1 * 25 - crispDetail * 15;
        b = baseB - vein2 * 18 - vein1 * 27 - crispDetail * 16;
        r = r * (1 - gMask * 0.68) + 202 * gMask * 0.68;
        g = g * (1 - gMask * 0.68) + 158 * gMask * 0.68;
        b = b * (1 - gMask * 0.68) + 60 * gMask * 0.68;
      } else {
        const lumGlow = (1 - radial) * 16 + cloud * 12;
        const baseR = 14 + lumGlow;
        const baseG = 15 + lumGlow;
        const baseB = 18 + lumGlow * 1.04;
        r = baseR + vein2 * 13 + vein1 * 20 + crispDetail * 14;
        g = baseG + vein2 * 13 + vein1 * 20 + crispDetail * 15;
        b = baseB + vein2 * 14 + vein1 * 22 + crispDetail * 17;
        r = r * (1 - gMask * 0.85) + 228 * gMask * 0.85;
        g = g * (1 - gMask * 0.85) + 186 * gMask * 0.85;
        b = b * (1 - gMask * 0.85) + 76 * gMask * 0.85;
      }

      const idx = (py * simW + px) * 4;
      cData[idx] = Math.max(0, Math.min(255, Math.round(r)));
      cData[idx + 1] = Math.max(0, Math.min(255, Math.round(g)));
      cData[idx + 2] = Math.max(0, Math.min(255, Math.round(b)));
      cData[idx + 3] = 255;

      // PBR map: honed stone (rough 0.78, metal 0.02) transitioning cleanly to 24K metallic cracks (rough 0.24, metal 0.86)
      const stoneRough = (isDayMode ? 0.82 : 0.76) - cloud * 0.08 + vein1 * 0.05;
      const pRough = stoneRough * (1 - gMask) + 0.24 * gMask;
      const pMetal = 0.02 * (1 - gMask) + 0.86 * gMask;
      pData[idx] = 0;
      pData[idx + 1] = Math.max(12, Math.min(250, Math.round(pRough * 255)));
      pData[idx + 2] = Math.max(4, Math.min(248, Math.round(pMetal * 255)));
      pData[idx + 3] = 255;

      // Micro-crystal grain + recessed fissures vs proud Kintsugi gold inlay bump
      const fineGrain = (marbleHash(px + 31, py + 73) - 0.5) * 14;
      const bumpVal =
        126 + (cloud - 0.5) * 28 - vein1 * 32 - vein2 * 14 + gMask * 68 + fineGrain;
      const bByte = Math.max(0, Math.min(255, Math.round(bumpVal)));
      bData[idx] = bByte;
      bData[idx + 1] = bByte;
      bData[idx + 2] = bByte;
      bData[idx + 3] = 255;
    }
  }

  simCCtx.putImageData(cImg, 0, 0);
  simPCtx.putImageData(pImg, 0, 0);
  simBCtx.putImageData(bImg, 0, 0);

  drawUpscaled(simC, cCtx, outW, outH);
  drawUpscaled(simP, pCtx, outW, outH);
  drawUpscaled(simB, bCtx, outW, outH);

  return { colorCanvas, pbrCanvas, bumpCanvas };
}

/** Convenience wrapper returning the color marble canvas (retains backwards compatibility). */
export function createMarbleWallCanvas(isDayMode: boolean, width: number): HTMLCanvasElement {
  return createMarbleWallTextureSet(isDayMode, width).colorCanvas;
}

/** Creates compact architectural travertine / Nero Marquina stone grain textures for desktop plinths & piers. */
export function createPlinthStoneTextureSet(
  isDayMode: boolean
): { colorCanvas: HTMLCanvasElement; bumpCanvas: HTMLCanvasElement } {
  const outW = 512;
  const outH = 256;
  const simW = 256;
  const simH = 128;
  const [colorCanvas, cCtx] = createScaledCanvas(outW, outH);
  const [bumpCanvas, bCtx] = createScaledCanvas(outW, outH);
  const [simC, simCCtx] = createScaledCanvas(simW, simH);
  const [simB, simBCtx] = createScaledCanvas(simW, simH);

  const cImg = simCCtx.createImageData(simW, simH);
  const bImg = simBCtx.createImageData(simW, simH);
  const cData = cImg.data;
  const bData = bImg.data;

  for (let py = 0; py < simH; py++) {
    const ny = py / simH;
    for (let px = 0; px < simW; px++) {
      const nx = px / simW;
      const band = marbleFbm(nx * 2.2, ny * 8.5, 4);
      const grit = (marbleHash(px * 3 + 17, py * 5 + 9) - 0.5) * 14;
      const streak = Math.pow(
        1 - Math.abs(Math.sin((nx * 1.4 + ny * 3.8 + band * 1.4) * Math.PI)),
        14
      );
      let r: number;
      let g: number;
      let b: number;
      if (isDayMode) {
        r = 240 - band * 14 - streak * 16 + grit * 0.35;
        g = 233 - band * 14 - streak * 17 + grit * 0.35;
        b = 218 - band * 15 - streak * 18 + grit * 0.35;
      } else {
        r = 18 + band * 12 + streak * 9 + grit * 0.25;
        g = 21 + band * 13 + streak * 9 + grit * 0.25;
        b = 28 + band * 14 + streak * 10 + grit * 0.25;
      }
      const idx = (py * simW + px) * 4;
      cData[idx] = Math.max(0, Math.min(255, Math.round(r)));
      cData[idx + 1] = Math.max(0, Math.min(255, Math.round(g)));
      cData[idx + 2] = Math.max(0, Math.min(255, Math.round(b)));
      cData[idx + 3] = 255;

      const bVal = Math.max(
        0,
        Math.min(255, Math.round(126 + (band - 0.5) * 42 - streak * 26 + grit * 1.6))
      );
      bData[idx] = bVal;
      bData[idx + 1] = bVal;
      bData[idx + 2] = bVal;
      bData[idx + 3] = 255;
    }
  }
  simCCtx.putImageData(cImg, 0, 0);
  simBCtx.putImageData(bImg, 0, 0);
  drawUpscaled(simC, cCtx, outW, outH);
  drawUpscaled(simB, bCtx, outW, outH);
  return { colorCanvas, bumpCanvas };
}

/** Creates seamless brushed gold / brass hairline bump map for physical 3D bezels & hardware. */
export function createBrushedMetalBumpCanvas(): HTMLCanvasElement {
  const w = 256;
  const h = 256;
  const [canvas, ctx] = createScaledCanvas(w, h);
  ctx.fillStyle = "#808080";
  ctx.fillRect(0, 0, w, h);

  for (let y = 0; y < h; y++) {
    const shade = 112 + Math.round(marbleHash(y, 13) * 32);
    ctx.fillStyle = `rgb(${shade},${shade},${shade})`;
    ctx.fillRect(0, y, w, 1);
  }
  for (let i = 0; i < 420; i++) {
    const x = Math.floor(marbleHash(i, 7) * w);
    const y = Math.floor(marbleHash(i, 19) * h);
    const len = 18 + Math.floor(marbleHash(i, 31) * 58);
    const v = 104 + Math.floor(marbleHash(i, 43) * 48);
    ctx.fillStyle = `rgba(${v},${v},${v},0.45)`;
    ctx.fillRect(x, y, len, 1);
  }
  return canvas;
}

let cachedObsidianTiles: {
  frontPbr: HTMLCanvasElement;
  backPbr: HTMLCanvasElement;
  bumpTile: HTMLCanvasElement;
} | null = null;

function getObsidianTileCanvases() {
  if (cachedObsidianTiles) return cachedObsidianTiles;
  const sz = 256;
  const [frontPbr, fpCtx] = createScaledCanvas(sz, sz);
  const [backPbr, bpCtx] = createScaledCanvas(sz, sz);
  const [bumpTile, bCtx] = createScaledCanvas(sz, sz);

  const fpImg = fpCtx.createImageData(sz, sz);
  const bpImg = bpCtx.createImageData(sz, sz);
  const bImg = bCtx.createImageData(sz, sz);
  const fp = fpImg.data;
  const bp = bpImg.data;
  const bd = bImg.data;

  for (let y = 0; y < sz; y++) {
    const lineJitter = (marbleHash(y, 5) - 0.5) * 0.016;
    for (let x = 0; x < sz; x++) {
      const micro = (marbleHash(x * 7 + y, y * 11 + 3) - 0.5) * 0.014;
      const streak = (marbleHash(x >> 2, y) - 0.5) * 0.014;
      const idx = (y * sz + x) * 4;

      // Keep roughness tightly in [0.125..0.175] & metalness [0.02..0.036] so Day Mode stays jet-black
      const rF = Math.max(0.125, Math.min(0.168, 0.142 + lineJitter + streak + micro * 0.6));
      const rB = Math.max(0.132, Math.min(0.175, 0.152 + lineJitter + streak + micro * 0.7));
      const mVal = Math.max(0.02, Math.min(0.036, 0.024 + (streak + lineJitter) * 0.25));

      fp[idx] = 0;
      fp[idx + 1] = Math.round(rF * 255);
      fp[idx + 2] = Math.round(mVal * 255);
      fp[idx + 3] = 255;

      bp[idx] = 0;
      bp[idx + 1] = Math.round(rB * 255);
      bp[idx + 2] = Math.round(mVal * 255);
      bp[idx + 3] = 255;

      // Tactile brushed-anodized micro-bump amplitude (2..26 out of 255, far below 168..255 typography relief)
      const grainBump = Math.max(
        2,
        Math.min(26, Math.round(12 + (lineJitter + streak) * 320 + micro * 280))
      );
      bd[idx] = grainBump;
      bd[idx + 1] = grainBump;
      bd[idx + 2] = grainBump;
      bd[idx + 3] = 255;
    }
  }
  fpCtx.putImageData(fpImg, 0, 0);
  bpCtx.putImageData(bpImg, 0, 0);
  bCtx.putImageData(bImg, 0, 0);

  cachedObsidianTiles = { frontPbr, backPbr, bumpTile };
  return cachedObsidianTiles;
}

function fillTiledOrSolid(
  ctx: CanvasRenderingContext2D,
  tile: HTMLCanvasElement,
  fallbackStyle: string,
  w: number,
  h: number
) {
  const pat = ctx.createPattern(tile, "repeat");
  ctx.fillStyle = pat || fallbackStyle;
  ctx.fillRect(0, 0, w, h);
}

function drawObsidianLacquerSurface(
  targets: ArtworkPaintTargets,
  w: number,
  h: number,
  isBackFace = false
) {
  const { cCtx, pCtx, bCtx } = targets;

  const grad = cCtx.createLinearGradient(0, 0, w * 0.85, h);
  grad.addColorStop(0, OBSIDIAN_0);
  grad.addColorStop(0.48, OBSIDIAN_1);
  grad.addColorStop(1, OBSIDIAN_2);
  cCtx.fillStyle = grad;
  cCtx.fillRect(0, 0, w, h);

  // Ultra-fine brushed anodized titanium horizontal striations
  cCtx.save();
  cCtx.globalAlpha = 0.032;
  for (let y = 0; y < h; y += 3) {
    cCtx.fillStyle = y % 6 === 0 ? "#2f415e" : "#000000";
    cCtx.fillRect(0, y, w, 1);
  }
  cCtx.restore();

  // Whisper-quiet concentric security compass arcs (anchored off-center for editorial depth)
  cCtx.save();
  cCtx.strokeStyle = "rgba(212, 175, 55, 0.045)";
  cCtx.lineWidth = 1.1;
  const ax = w * 0.82;
  const ay = h * 0.18;
  for (let r = 140; r <= 680; r += 54) {
    cCtx.beginPath();
    cCtx.arc(ax, ay, r, 0, Math.PI * 2);
    cCtx.stroke();
  }
  cCtx.restore();

  const tiles = pCtx || bCtx ? getObsidianTileCanvases() : null;
  if (pCtx && tiles) {
    fillTiledOrSolid(
      pCtx,
      isBackFace ? tiles.backPbr : tiles.frontPbr,
      isBackFace ? PBR_OBSIDIAN_SATIN_BACK : PBR_OBSIDIAN_LACQUER,
      w,
      h
    );
  }
  if (bCtx && tiles) {
    fillTiledOrSolid(bCtx, tiles.bumpTile, "#0c0c0c", w, h);
  }
}

function drawPortraitProtectiveGlint(
  targets: ArtworkPaintTargets,
  x: number,
  y: number,
  w: number,
  h: number,
  radius: number
) {
  const { cCtx, pCtx, bCtx } = targets;
  cCtx.save();
  cCtx.beginPath();
  cCtx.roundRect(x, y, w, h, radius);
  cCtx.clip();

  const glassSheen = cCtx.createLinearGradient(x, y, x + w * 0.72, y + h * 0.56);
  glassSheen.addColorStop(0, "rgba(255, 250, 232, 0.09)");
  glassSheen.addColorStop(0.28, "rgba(255, 255, 255, 0.025)");
  glassSheen.addColorStop(0.65, "rgba(255, 255, 255, 0)");
  cCtx.fillStyle = glassSheen;
  cCtx.fillRect(x, y, w, h);
  cCtx.restore();

  if (pCtx) {
    pCtx.fillStyle = PBR_PORTRAIT_GLASS;
    pCtx.beginPath();
    pCtx.roundRect(x, y, w, h, radius);
    pCtx.fill();
  }
  if (bCtx) {
    bCtx.strokeStyle = "#7c7c7c";
    bCtx.lineWidth = 3;
    bCtx.beginPath();
    bCtx.roundRect(x, y, w, h, radius);
    bCtx.stroke();
  }
}

function drawPrecisionPerimeterRule(
  targets: ArtworkPaintTargets,
  w: number,
  h: number,
  inset: number,
  radius: number
) {
  const { cCtx, pCtx, bCtx } = targets;

  const ruleGrad = cCtx.createLinearGradient(0, 0, w, h);
  ruleGrad.addColorStop(0, "rgba(245, 225, 156, 0.72)");
  ruleGrad.addColorStop(0.5, "rgba(212, 175, 55, 0.42)");
  ruleGrad.addColorStop(1, "rgba(143, 107, 20, 0.68)");

  cCtx.strokeStyle = ruleGrad;
  cCtx.lineWidth = 2.4;
  cCtx.beginPath();
  cCtx.roundRect(inset, inset, w - inset * 2, h - inset * 2, radius);
  cCtx.stroke();

  cCtx.strokeStyle = "rgba(212, 175, 55, 0.18)";
  cCtx.lineWidth = 1.1;
  cCtx.beginPath();
  cCtx.roundRect(inset + 10, inset + 10, w - (inset + 10) * 2, h - (inset + 10) * 2, radius - 6);
  cCtx.stroke();

  if (pCtx) {
    pCtx.strokeStyle = PBR_GOLD_BULLION;
    pCtx.lineWidth = 3.5;
    pCtx.beginPath();
    pCtx.roundRect(inset, inset, w - inset * 2, h - inset * 2, radius);
    pCtx.stroke();
  }
  if (bCtx) {
    bCtx.strokeStyle = "#a8a8a8";
    bCtx.lineWidth = 2.5;
    bCtx.beginPath();
    bCtx.roundRect(inset, inset, w - inset * 2, h - inset * 2, radius);
    bCtx.stroke();
  }
}

function drawPrecisionEmvChip(
  targets: ArtworkPaintTargets,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  const { cCtx, pCtx, bCtx } = targets;

  const grad = cCtx.createLinearGradient(x, y, x + w, y + h);
  grad.addColorStop(0, "#fae7a8");
  grad.addColorStop(0.45, "#d8b23c");
  grad.addColorStop(1, "#8f6912");
  cCtx.fillStyle = grad;
  cCtx.beginPath();
  cCtx.roundRect(x, y, w, h, r);
  cCtx.fill();

  if (pCtx) {
    pCtx.fillStyle = PBR_GOLD_BULLION;
    pCtx.beginPath();
    pCtx.roundRect(x, y, w, h, r);
    pCtx.fill();
  }
  if (bCtx) {
    bCtx.fillStyle = "#e8e8e8";
    bCtx.beginPath();
    bCtx.roundRect(x, y, w, h, r);
    bCtx.fill();
  }

  const etch = (ctx: CanvasRenderingContext2D, stroke: string) => {
    ctx.strokeStyle = stroke;
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.roundRect(x + 6, y + 6, w - 12, h - 12, Math.max(3, r - 4));
    ctx.stroke();

    const cx = x + w / 2;
    const cy = y + h / 2;
    ctx.beginPath();
    ctx.roundRect(cx - w * 0.18, cy - h * 0.24, w * 0.36, h * 0.48, 5);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(x + 6, cy - h * 0.12);
    ctx.lineTo(cx - w * 0.18, cy - h * 0.12);
    ctx.moveTo(x + 6, cy + h * 0.12);
    ctx.lineTo(cx - w * 0.18, cy + h * 0.12);
    ctx.moveTo(x + w - 6, cy - h * 0.12);
    ctx.lineTo(cx + w * 0.18, cy - h * 0.12);
    ctx.moveTo(x + w - 6, cy + h * 0.12);
    ctx.lineTo(cx + w * 0.18, cy + h * 0.12);
    ctx.stroke();
  };

  etch(cCtx, "rgba(58, 38, 4, 0.55)");
  if (pCtx) etch(pCtx, PBR_OBSIDIAN_LACQUER);
  if (bCtx) etch(bCtx, "#181818");
}

function drawOfficialCrestMedallion(
  targets: ArtworkPaintTargets,
  crestImg: HTMLImageElement | null | undefined,
  cx: number,
  cy: number,
  radius: number
) {
  const { cCtx, pCtx, bCtx } = targets;

  cCtx.save();
  const ringGrad = cCtx.createLinearGradient(cx - radius, cy - radius, cx + radius, cy + radius);
  ringGrad.addColorStop(0, GOLD_BRIGHT);
  ringGrad.addColorStop(0.5, GOLD);
  ringGrad.addColorStop(1, GOLD_DEEP);

  cCtx.strokeStyle = ringGrad;
  cCtx.lineWidth = 3.5;
  cCtx.beginPath();
  cCtx.arc(cx, cy, radius, 0, Math.PI * 2);
  cCtx.stroke();

  cCtx.strokeStyle = "rgba(212, 175, 55, 0.28)";
  cCtx.lineWidth = 1.2;
  cCtx.beginPath();
  cCtx.arc(cx, cy, radius + 7, 0, Math.PI * 2);
  cCtx.stroke();

  if (crestImg) {
    cCtx.beginPath();
    cCtx.arc(cx, cy, radius - 3, 0, Math.PI * 2);
    cCtx.clip();
    const s = radius * 2.02;
    cCtx.drawImage(crestImg, cx - s / 2, cy - s / 2, s, s);
  } else {
    cCtx.fillStyle = OBSIDIAN_1;
    cCtx.beginPath();
    cCtx.arc(cx, cy, radius - 3, 0, Math.PI * 2);
    cCtx.fill();
    cCtx.fillStyle = GOLD_BRIGHT;
    cCtx.font = `700 ${Math.round(radius * 0.64)}px "Playfair Display", Georgia, serif`;
    cCtx.textAlign = "center";
    cCtx.textBaseline = "middle";
    cCtx.fillText("43", cx, cy + 2);
  }
  cCtx.restore();

  // Holographic prism ONLY on the thin outer ring (center crest stays 100% crisp & untinted)
  if (pCtx) {
    pCtx.save();
    pCtx.strokeStyle = PBR_HOLO_FOIL;
    pCtx.lineWidth = 6;
    pCtx.beginPath();
    pCtx.arc(cx, cy, radius + 2, 0, Math.PI * 2);
    pCtx.stroke();
    pCtx.restore();
  }
  if (bCtx) {
    bCtx.strokeStyle = "#ffffff";
    bCtx.lineWidth = 4;
    bCtx.beginPath();
    bCtx.arc(cx, cy, radius, 0, Math.PI * 2);
    bCtx.stroke();
  }
}

function drawSlotGrommet(targets: ArtworkPaintTargets) {
  const { cCtx, pCtx, bCtx } = targets;
  // Matches createDieCutCardGeometry slotHole at centerY = 3.718 -> canvas (408..616, 84..136)
  cCtx.save();
  const gGrad = cCtx.createLinearGradient(404, 80, 620, 140);
  gGrad.addColorStop(0, GOLD_BRIGHT);
  gGrad.addColorStop(0.5, GOLD);
  gGrad.addColorStop(1, GOLD_DEEP);
  cCtx.strokeStyle = gGrad;
  cCtx.lineWidth = 4.5;
  cCtx.beginPath();
  cCtx.roundRect(408, 84, 208, 52, 26);
  cCtx.stroke();
  cCtx.restore();

  if (pCtx) {
    pCtx.strokeStyle = PBR_GOLD_BULLION;
    pCtx.lineWidth = 7;
    pCtx.beginPath();
    pCtx.roundRect(408, 84, 208, 52, 26);
    pCtx.stroke();
  }
  if (bCtx) {
    bCtx.strokeStyle = "#ffffff";
    bCtx.lineWidth = 5;
    bCtx.beginPath();
    bCtx.roundRect(408, 84, 208, 52, 26);
    bCtx.stroke();
  }
}

function drawQrPlate(
  targets: ArtworkPaintTargets,
  qrCanvas: HTMLCanvasElement | null | undefined,
  x: number,
  y: number,
  size: number,
  radius: number
) {
  const { cCtx, pCtx } = targets;

  cCtx.save();
  cCtx.fillStyle = "#faf8f3";
  cCtx.beginPath();
  cCtx.roundRect(x, y, size, size, radius);
  cCtx.fill();

  cCtx.strokeStyle = GOLD;
  cCtx.lineWidth = 4;
  cCtx.stroke();

  if (qrCanvas) {
    const pad = Math.round(size * 0.055);
    cCtx.drawImage(qrCanvas, x + pad, y + pad, size - pad * 2, size - pad * 2);
  }
  cCtx.restore();

  if (pCtx) {
    pCtx.fillStyle = PBR_MATTE_IVORY;
    pCtx.beginPath();
    pCtx.roundRect(x, y, size, size, radius);
    pCtx.fill();
  }
}

/** Paints Vertical Lanyard ID Card Front (1024x1624 logical coordinate space). */
export function drawIdFrontFace(
  targets: ArtworkPaintTargets,
  identity: CardIdentityData,
  _theme: CardThemeMode,
  assets: LoadedCardAssets
) {
  const W = 1024;
  const H = 1624;
  const { cCtx, pCtx, bCtx } = targets;
  const fonts = resolveCardFontStacks();

  drawObsidianLacquerSurface(targets, W, H, false);
  drawPrecisionPerimeterRule(targets, W, H, 34, 34);
  drawSlotGrommet(targets);

  // Subtle holographic security thread along left inner margin
  const threadGrad = cCtx.createLinearGradient(0, 120, 0, H - 120);
  threadGrad.addColorStop(0, "rgba(212,175,55,0)");
  threadGrad.addColorStop(0.2, "rgba(245,225,156,0.65)");
  threadGrad.addColorStop(0.5, "rgba(212,175,55,0.35)");
  threadGrad.addColorStop(0.8, "rgba(245,225,156,0.65)");
  threadGrad.addColorStop(1, "rgba(212,175,55,0)");
  cCtx.fillStyle = threadGrad;
  cCtx.fillRect(68, 110, 3.5, H - 220);
  if (pCtx) {
    pCtx.fillStyle = PBR_HOLO_FOIL;
    pCtx.fillRect(64, 110, 12, H - 220);
  }

  // Balanced Header: Official Crest + Institution Title (left) & 24K EMV Chip (right)
  drawOfficialCrestMedallion(targets, assets.crestImg, 186, 232, 62);

  cCtx.textAlign = "left";
  cCtx.fillStyle = GOLD_BRIGHT;
  cCtx.font = `700 30px ${fonts.serif}`;
  cCtx.letterSpacing = "4px";
  cCtx.fillText("EXPEDIENT 43", 274, 222);
  cCtx.letterSpacing = "0px";

  cCtx.fillStyle = SLATE_MUTED;
  cCtx.font = `500 20px ${fonts.sans}`;
  cCtx.fillText("Pondok Modern Arrisalah", 274, 258);

  drawPrecisionEmvChip(targets, 774, 186, 122, 92, 15);

  // Editorial Portrait Window (x=128, y=330, w=768, h=668 -> leaves generous room for metadata)
  const px = 128;
  const py = 330;
  const pw = 768;
  const ph = 668;

  cCtx.save();
  cCtx.beginPath();
  cCtx.roundRect(px, py, pw, ph, 22);
  cCtx.clip();

  const portBg = cCtx.createRadialGradient(
    px + pw / 2,
    py + ph * 0.38,
    40,
    px + pw / 2,
    py + ph / 2,
    pw * 0.75
  );
  portBg.addColorStop(0, "#172236");
  portBg.addColorStop(1, "#090e18");
  cCtx.fillStyle = portBg;
  cCtx.fillRect(px, py, pw, ph);

  if (assets.avatarImg) {
    const scale = Math.max(pw / assets.avatarImg.width, ph / assets.avatarImg.height);
    const dw = assets.avatarImg.width * scale;
    const dh = assets.avatarImg.height * scale;
    cCtx.drawImage(assets.avatarImg, px + (pw - dw) / 2, py + (ph - dh) / 2, dw, dh);

    const botShade = cCtx.createLinearGradient(0, py + ph * 0.65, 0, py + ph);
    botShade.addColorStop(0, "rgba(7, 10, 18, 0)");
    botShade.addColorStop(1, "rgba(7, 10, 18, 0.58)");
    cCtx.fillStyle = botShade;
    cCtx.fillRect(px, py, pw, ph);
  } else {
    if (assets.crestImg) {
      cCtx.globalAlpha = 0.14;
      cCtx.drawImage(assets.crestImg, px + pw / 2 - 200, py + ph / 2 - 200, 400, 400);
      cCtx.globalAlpha = 1.0;
    }
    cCtx.fillStyle = GOLD_BRIGHT;
    cCtx.font = `700 180px ${fonts.serif}`;
    cCtx.textAlign = "center";
    cCtx.textBaseline = "middle";
    cCtx.fillText(identity.nama.charAt(0).toUpperCase(), px + pw / 2, py + ph / 2);
  }
  cCtx.restore();

  cCtx.strokeStyle = GOLD;
  cCtx.lineWidth = 3.2;
  cCtx.beginPath();
  cCtx.roundRect(px, py, pw, ph, 22);
  cCtx.stroke();

  cCtx.strokeStyle = "rgba(245, 225, 156, 0.24)";
  cCtx.lineWidth = 1.2;
  cCtx.beginPath();
  cCtx.roundRect(px + 10, py + 10, pw - 20, ph - 20, 16);
  cCtx.stroke();

  drawPortraitProtectiveGlint(targets, px, py, pw, ph, 22);

  // Editorial Identity Block (Genuine resolved Playfair Display + crisp spacious metadata)
  cCtx.textAlign = "left";
  cCtx.textBaseline = "alphabetic";
  cCtx.fillStyle = GOLD;
  cCtx.font = `600 22px ${fonts.sans}`;
  cCtx.letterSpacing = "3px";
  cCtx.fillText("KARTU TANDA ALUMNI RESMI", 128, 1070);
  cCtx.letterSpacing = "0px";

  const { lines: nameLines, fontSize: namePx } = layoutDisplayName(
    cCtx,
    identity.nama,
    768,
    60,
    40,
    fonts.serif
  );

  cCtx.fillStyle = IVORY;
  cCtx.font = `700 ${namePx}px ${fonts.serif}`;
  const nameStartY = nameLines.length === 1 ? 1148 : 1134;
  const lineStep = Math.round(namePx * 1.16);
  nameLines.forEach((ln, idx) => {
    cCtx.fillText(ln, 128, nameStartY + idx * lineStep);
  });

  if (pCtx) {
    pCtx.fillStyle = PBR_ENGRAVED_TYPE;
    pCtx.font = `700 ${namePx}px ${fonts.serif}`;
    nameLines.forEach((ln, idx) => {
      pCtx.fillText(ln, 128, nameStartY + idx * lineStep);
    });
  }
  if (bCtx) {
    bCtx.fillStyle = "#b8b8b8";
    bCtx.font = `700 ${namePx}px ${fonts.serif}`;
    nameLines.forEach((ln, idx) => {
      bCtx.fillText(ln, 128, nameStartY + idx * lineStep);
    });
  }

  // Hairline gold divider above legible 2-column metadata grid
  const divY = 1254;
  cCtx.fillStyle = "rgba(212, 175, 55, 0.36)";
  cCtx.fillRect(128, divY, 768, 2);
  if (pCtx) {
    pCtx.fillStyle = PBR_GOLD_BULLION;
    pCtx.fillRect(128, divY, 768, 2);
  }

  // Left Column: Domisili & Angkatan
  cCtx.fillStyle = SLATE_MUTED;
  cCtx.font = `500 21px ${fonts.sans}`;
  cCtx.fillText("Domisili", 128, 1312);
  cCtx.fillStyle = IVORY;
  cCtx.font = `600 29px ${fonts.sans}`;
  cCtx.fillText(identity.domisili, 128, 1354);

  cCtx.fillStyle = SLATE_MUTED;
  cCtx.font = `500 21px ${fonts.sans}`;
  cCtx.fillText("Angkatan", 128, 1422);
  cCtx.fillStyle = GOLD_BRIGHT;
  cCtx.font = `600 27px ${fonts.sans}`;
  cCtx.fillText("Ke-43 · Expedient Generation", 128, 1464);

  // Right Column: Tabular Alumni ID & Verification Status
  cCtx.textAlign = "right";
  cCtx.fillStyle = SLATE_MUTED;
  cCtx.font = `500 21px ${fonts.sans}`;
  cCtx.fillText("Nomor Anggota", 896, 1312);
  cCtx.fillStyle = GOLD_BRIGHT;
  cCtx.font = `700 34px ${fonts.tabular}`;
  cCtx.fillText(identity.nomorId, 896, 1356);

  cCtx.fillStyle = SLATE_MUTED;
  cCtx.font = `500 21px ${fonts.sans}`;
  cCtx.fillText("Masa Berlaku", 896, 1422);
  cCtx.fillStyle = IVORY;
  cCtx.font = `600 27px ${fonts.sans}`;
  cCtx.fillText("Seumur Hidup", 896, 1464);
  cCtx.textAlign = "left";
}

/** Formats a member nickname or fallback name into graceful Title Case for calligraphy engraving. */
export function formatCalligraphyLabel(raw?: string | null): string {
  const cleaned = (raw || "Alumni").trim().replace(/\s+/g, " ");
  return cleaned
    .split(" ")
    .slice(0, 2)
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1).toLowerCase())
    .join(" ");
}

function traceSignatureFlourish(
  ctx: CanvasRenderingContext2D,
  sigCenterX: number,
  flourishHalf: number,
  fY: number,
  compact: boolean
) {
  ctx.beginPath();
  ctx.moveTo(sigCenterX - flourishHalf, fY + 1);
  ctx.bezierCurveTo(
    sigCenterX - flourishHalf * 0.28,
    fY - (compact ? 5 : 6),
    sigCenterX + flourishHalf * 0.34,
    fY + (compact ? 4 : 5),
    sigCenterX + flourishHalf,
    fY - 2.5
  );
  ctx.stroke();
}

/**
 * Paints a recessed smoked-obsidian banknote guilloche signature cartouche
 * stamped with luminous 24K gold calligraphic lettering, hand-drawn pen
 * flourish, left signatory badge, and right cohort hallmark seal.
 */
function drawSignaturePlaque(
  targets: ArtworkPaintTargets,
  x: number,
  y: number,
  w: number,
  h: number,
  radius: number,
  rawName: string,
  fonts: ResolvedFontStacks
) {
  const { cCtx, pCtx, bCtx } = targets;
  const sigText = formatCalligraphyLabel(rawName);
  const cx = x + w * 0.5;
  const cy = y + h * 0.5;
  const compact = h < 74;

  cCtx.save();
  // Recessed dark velvet obsidian substrate with perimeter gold trim
  const bgGrad = cCtx.createRadialGradient(cx, cy, h * 0.15, cx, cy, w * 0.58);
  bgGrad.addColorStop(0, "#101727");
  bgGrad.addColorStop(0.55, "#080c15");
  bgGrad.addColorStop(1, "#04060b");
  cCtx.fillStyle = bgGrad;
  cCtx.beginPath();
  cCtx.roundRect(x, y, w, h, radius);
  cCtx.fill();
  cCtx.strokeStyle = "rgba(212, 175, 55, 0.52)";
  cCtx.lineWidth = 2;
  cCtx.stroke();

  // Clip guilloche filaments inside cartouche
  cCtx.save();
  cCtx.beginPath();
  cCtx.roundRect(x + 2, y + 2, w - 4, h - 4, Math.max(4, radius - 2));
  cCtx.clip();

  const glow = cCtx.createRadialGradient(cx, cy, 4, cx, cy, w * 0.34);
  glow.addColorStop(0, "rgba(212, 175, 55, 0.13)");
  glow.addColorStop(1, "rgba(212, 175, 55, 0)");
  cCtx.fillStyle = glow;
  cCtx.fillRect(x, y, w, h);

  // Fine sinusoidal banknote guilloche waves
  cCtx.strokeStyle = "rgba(212, 175, 55, 0.085)";
  cCtx.lineWidth = 1;
  for (let i = 0; i < 6; i++) {
    const phase = i * 0.72;
    const baseY = y + h * (0.2 + i * 0.12);
    cCtx.beginPath();
    for (let sx = x; sx <= x + w; sx += 18) {
      const sy = baseY + Math.sin((sx - x) * 0.022 + phase) * (h * 0.13);
      if (sx === x) cCtx.moveTo(sx, sy);
      else cCtx.lineTo(sx, sy);
    }
    cCtx.stroke();
  }
  cCtx.restore();

  // Delicate interior hairline rule
  cCtx.strokeStyle = "rgba(212, 175, 55, 0.25)";
  cCtx.lineWidth = 1.2;
  cCtx.beginPath();
  cCtx.roundRect(x + 6, y + 6, w - 12, h - 12, Math.max(4, radius - 4));
  cCtx.stroke();

  // Left micro-hallmark badge ("PARAF SAH / PEMEGANG")
  const leftPad = compact ? 22 : 28;
  const accentH = Math.round(h * 0.44);
  cCtx.fillStyle = "rgba(212, 175, 55, 0.75)";
  cCtx.fillRect(x + leftPad, cy - accentH * 0.5, 2.5, accentH);
  cCtx.textAlign = "left";
  cCtx.textBaseline = "alphabetic";
  cCtx.fillStyle = GOLD_BRIGHT;
  cCtx.font = `700 ${compact ? 10.5 : 12}px ${fonts.sans}`;
  cCtx.letterSpacing = "1.6px";
  cCtx.fillText("PARAF SAH", x + leftPad + 11, cy - 2);
  cCtx.fillStyle = SLATE_MUTED;
  cCtx.font = `500 ${compact ? 9.5 : 10.5}px ${fonts.sans}`;
  cCtx.letterSpacing = "1.2px";
  cCtx.fillText("PEMEGANG", x + leftPad + 11, cy + (compact ? 11 : 13));
  cCtx.letterSpacing = "0px";

  // Right micro-seal medallion ("43")
  const sealX = x + w - (compact ? 38 : 46);
  const sealR = compact ? 16 : 19;
  cCtx.strokeStyle = "rgba(212, 175, 55, 0.58)";
  cCtx.lineWidth = 1.4;
  cCtx.beginPath();
  cCtx.arc(sealX, cy, sealR, 0, Math.PI * 2);
  cCtx.stroke();
  cCtx.fillStyle = "rgba(212, 175, 55, 0.12)";
  cCtx.fill();
  cCtx.textAlign = "center";
  cCtx.textBaseline = "middle";
  cCtx.fillStyle = GOLD_BRIGHT;
  cCtx.font = `700 ${compact ? 11 : 13}px ${fonts.tabular}`;
  cCtx.fillText("43", sealX, cy + 0.5);

  // Center luminous 24K gold calligraphic signature (`Great Vibes` / cursive script)
  const leftClear = x + leftPad + 98;
  const rightClear = sealX - sealR - 18;
  const maxTextW = Math.max(160, rightClear - leftClear);
  const sigCenterX = (leftClear + rightClear) * 0.5;
  let fontPx = compact ? 46 : 56;
  cCtx.font = `400 ${fontPx}px ${fonts.signature}`;
  let measuredW = cCtx.measureText(sigText).width;
  while (measuredW > maxTextW && fontPx > 28) {
    fontPx -= 2;
    cCtx.font = `400 ${fontPx}px ${fonts.signature}`;
    measuredW = cCtx.measureText(sigText).width;
  }

  const goldInk = cCtx.createLinearGradient(
    sigCenterX - measuredW * 0.6,
    y + 10,
    sigCenterX + measuredW * 0.6,
    y + h - 10
  );
  goldInk.addColorStop(0, "#d4af37");
  goldInk.addColorStop(0.35, "#fff4c9");
  goldInk.addColorStop(0.68, "#f3d87c");
  goldInk.addColorStop(1, "#c49422");

  cCtx.fillStyle = goldInk;
  cCtx.textAlign = "center";
  cCtx.textBaseline = "middle";
  cCtx.shadowColor = "rgba(212, 175, 55, 0.35)";
  cCtx.shadowBlur = 6;
  cCtx.fillText(sigText, sigCenterX, cy - (compact ? 2 : 3));
  cCtx.shadowBlur = 0;

  const flourishHalf = Math.min(maxTextW * 0.48, Math.max(66, measuredW * 0.62));
  const fY = cy + (compact ? 16 : 20);
  cCtx.strokeStyle = goldInk;
  cCtx.lineWidth = compact ? 1.5 : 1.8;
  cCtx.lineCap = "round";
  traceSignatureFlourish(cCtx, sigCenterX, flourishHalf, fY, compact);
  cCtx.restore();

  // Mirror hot-stamped gold foil metallic reflectance & micro-emboss into PBR/bump
  if (pCtx) {
    pCtx.save();
    pCtx.fillStyle = pbrSurface(0.0, 0.28, 0.04);
    pCtx.fillRect(x, y, w, h);
    pCtx.fillStyle = PBR_HOLO_FOIL;
    pCtx.textAlign = "center";
    pCtx.textBaseline = "middle";
    pCtx.font = `400 ${fontPx}px ${fonts.signature}`;
    pCtx.fillText(sigText, sigCenterX, cy - (compact ? 2 : 3));
    pCtx.strokeStyle = PBR_HOLO_FOIL;
    pCtx.lineWidth = compact ? 1.8 : 2.1;
    pCtx.lineCap = "round";
    traceSignatureFlourish(pCtx, sigCenterX, flourishHalf, fY, compact);
    pCtx.strokeStyle = PBR_GOLD_BULLION;
    pCtx.lineWidth = 1.6;
    pCtx.beginPath();
    pCtx.arc(sealX, cy, sealR, 0, Math.PI * 2);
    pCtx.stroke();
    pCtx.restore();
  }
  if (bCtx) {
    bCtx.save();
    bCtx.fillStyle = "rgba(255, 255, 255, 0.72)";
    bCtx.textAlign = "center";
    bCtx.textBaseline = "middle";
    bCtx.font = `400 ${fontPx}px ${fonts.signature}`;
    bCtx.fillText(sigText, sigCenterX, cy - (compact ? 2 : 3));
    bCtx.strokeStyle = "rgba(255, 255, 255, 0.6)";
    bCtx.lineWidth = compact ? 1.8 : 2.1;
    bCtx.lineCap = "round";
    traceSignatureFlourish(bCtx, sigCenterX, flourishHalf, fY, compact);
    bCtx.restore();
  }
}

/** Paints Vertical Lanyard ID Card Back (1024x1624 logical coordinate space). */
export function drawIdBackFace(
  targets: ArtworkPaintTargets,
  identity: CardIdentityData,
  _theme: CardThemeMode,
  assets: LoadedCardAssets
) {
  const W = 1024;
  const H = 1624;
  const { cCtx, pCtx } = targets;
  const fonts = resolveCardFontStacks();

  drawObsidianLacquerSurface(targets, W, H, true);

  // Subtle institutional crest guilloche watermark behind central verification vault
  if (assets.crestImg) {
    cCtx.save();
    cCtx.globalAlpha = 0.048;
    cCtx.drawImage(assets.crestImg, 272, 666, 480, 480);
    cCtx.restore();
  }

  drawPrecisionPerimeterRule(targets, W, H, 34, 34);
  drawSlotGrommet(targets);

  // Framed Matte Obsidian Magnetic Track (cleanly inset inside perimeter rule)
  cCtx.fillStyle = "#03050a";
  cCtx.beginPath();
  cCtx.roundRect(56, 178, W - 112, 154, 12);
  cCtx.fill();
  cCtx.strokeStyle = "rgba(212, 175, 55, 0.32)";
  cCtx.lineWidth = 2;
  cCtx.stroke();
  if (pCtx) {
    pCtx.fillStyle = PBR_SATIN_BAND;
    pCtx.fillRect(56, 178, W - 112, 154);
  }

  // Editorial Diplomatic Certificate Heading
  cCtx.textAlign = "center";
  cCtx.fillStyle = GOLD;
  cCtx.font = `600 18px ${fonts.sans}`;
  cCtx.letterSpacing = "3.5px";
  cCtx.fillText("DOKUMEN IDENTITAS RESMI", 512, 404);
  cCtx.letterSpacing = "0px";

  cCtx.fillStyle = GOLD_BRIGHT;
  cCtx.font = `700 40px ${fonts.serif}`;
  cCtx.fillText("Verifikasi Keanggotaan Resmi", 512, 456);

  // Delicate architectural rule flanked by gold diamond pip
  cCtx.fillStyle = "rgba(212, 175, 55, 0.35)";
  cCtx.fillRect(284, 486, 198, 1.8);
  cCtx.fillRect(542, 486, 198, 1.8);
  cCtx.save();
  cCtx.translate(512, 487);
  cCtx.rotate(Math.PI / 4);
  cCtx.fillStyle = GOLD_BRIGHT;
  cCtx.fillRect(-5, -5, 10, 10);
  cCtx.restore();

  cCtx.fillStyle = SLATE_MUTED;
  cCtx.font = `400 24px ${fonts.sans}`;
  const lines = [
    "Pemegang kartu tertera di balik adalah anggota sah",
    "Keluarga Besar Alumni Angkatan ke-43",
    "Pondok Modern Arrisalah, Slahung, Ponorogo.",
  ];
  lines.forEach((line, idx) => cCtx.fillText(line, 512, 542 + idx * 40));

  // Corner Precision Registration Brackets framing the QR Verification Vault
  cCtx.save();
  cCtx.strokeStyle = "rgba(212, 175, 55, 0.52)";
  cCtx.lineWidth = 2.4;
  const bx0 = 282;
  const by0 = 676;
  const bSize = 460;
  const arm = 34;
  const corners: Array<[number, number, number, number]> = [
    [bx0, by0, 1, 1],
    [bx0 + bSize, by0, -1, 1],
    [bx0, by0 + bSize, 1, -1],
    [bx0 + bSize, by0 + bSize, -1, -1],
  ];
  for (const [cx, cy, dx, dy] of corners) {
    cCtx.beginPath();
    cCtx.moveTo(cx + arm * dx, cy);
    cCtx.lineTo(cx, cy);
    cCtx.lineTo(cx, cy + arm * dy);
    cCtx.stroke();
  }
  cCtx.restore();

  // Crisp Local High-DPI Verification QR Plate (exact centered match to 3D idBackQrBezel)
  drawQrPlate(targets, assets.qrCanvas, 312, 706, 400, 26);

  cCtx.fillStyle = GOLD;
  cCtx.font = `600 20px ${fonts.sans}`;
  cCtx.letterSpacing = "1.5px";
  cCtx.fillText("PINDAI QR VERIFIKASI DARING", 512, 1172);
  cCtx.letterSpacing = "0px";

  // Authorized Signature Plaque (x=172, y=1232, w=680, h=84 -> synced with 3D idBackSigBezel)
  drawSignaturePlaque(targets, 172, 1232, 680, 84, 14, identity.panggilan, fonts);

  cCtx.fillStyle = SLATE_MUTED;
  cCtx.font = `600 16px ${fonts.sans}`;
  cCtx.letterSpacing = "1.6px";
  cCtx.fillText("TANDA TANGAN & IDENTITAS SAH PEMEGANG", 512, 1354);
  cCtx.letterSpacing = "0px";

  // Subtle hairline & Official Registry Seal Footer
  cCtx.fillStyle = "rgba(212, 175, 55, 0.28)";
  cCtx.fillRect(172, 1396, 680, 1.5);

  cCtx.fillStyle = GOLD_BRIGHT;
  cCtx.font = `700 25px ${fonts.tabular}`;
  cCtx.letterSpacing = "2px";
  cCtx.fillText(`${identity.nomorId}  ·  ANGKATAN KE-43`, 512, 1448);
  cCtx.letterSpacing = "0px";

  cCtx.fillStyle = SLATE_MUTED;
  cCtx.font = `500 19px ${fonts.sans}`;
  cCtx.fillText("PONDOK MODERN ARRISALAH · SLAHUNG, PONOROGO", 512, 1486);
  cCtx.textAlign = "left";
}

/** Paints Horizontal Wallet KTA Card Front (1024x640 ISO ID-1 proportion). */
export function drawKtaFrontFace(
  targets: ArtworkPaintTargets,
  identity: CardIdentityData,
  _theme: CardThemeMode,
  assets: LoadedCardAssets
) {
  const W = 1024;
  const H = 640;
  const { cCtx, pCtx, bCtx } = targets;
  const fonts = resolveCardFontStacks();

  drawObsidianLacquerSurface(targets, W, H, false);

  if (assets.crestImg) {
    cCtx.save();
    cCtx.globalAlpha = 0.055;
    cCtx.drawImage(assets.crestImg, 322, 110, 420, 420);
    cCtx.restore();
  }

  drawPrecisionPerimeterRule(targets, W, H, 24, 28);

  // Top Header: Official Crest + Expedient 43 Title
  drawOfficialCrestMedallion(targets, assets.crestImg, 114, 112, 46);

  cCtx.textAlign = "left";
  cCtx.fillStyle = GOLD_BRIGHT;
  cCtx.font = `700 30px ${fonts.serif}`;
  cCtx.letterSpacing = "4px";
  cCtx.fillText("EXPEDIENT GENERATION", 182, 106);
  cCtx.letterSpacing = "0px";

  cCtx.fillStyle = SLATE_MUTED;
  cCtx.font = `500 18px ${fonts.sans}`;
  cCtx.fillText("Pondok Modern Arrisalah · Alumni Angkatan ke-43", 182, 136);

  // Mid-left 24K Gold EMV Chip + Contactless Wave
  drawPrecisionEmvChip(targets, 72, 202, 108, 82, 13);

  cCtx.save();
  cCtx.strokeStyle = "rgba(212, 175, 55, 0.55)";
  cCtx.lineWidth = 2.6;
  cCtx.lineCap = "round";
  for (let r = 12; r <= 28; r += 8) {
    cCtx.beginPath();
    cCtx.arc(204, 243, r, -Math.PI * 0.34, Math.PI * 0.34);
    cCtx.stroke();
  }
  cCtx.restore();

  // Sharp Tabular Credential Number + Custom-Drawn Security Pips (Zero Bump Smudge!)
  const suffix = identity.nomorId.replace("EXP-", "");
  const digitFont = `700 34px ${fonts.tabular}`;
  const drawCredentialLine = (ctx: CanvasRenderingContext2D, color: string) => {
    ctx.save();
    ctx.fillStyle = color;
    ctx.font = digitFont;
    ctx.letterSpacing = "2.5px";
    ctx.textBaseline = "alphabetic";
    ctx.fillText("4300", 72, 356);
    ctx.fillText("2026", 190, 356);

    // 4 crisp circular geometric security pips (never thick fuzzy monospace bullets)
    for (let i = 0; i < 4; i++) {
      ctx.beginPath();
      ctx.arc(320 + i * 20, 344, 4.3, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.fillText(suffix, 412, 356);
    ctx.letterSpacing = "0px";
    ctx.restore();
  };

  drawCredentialLine(cCtx, GOLD_BRIGHT);
  if (pCtx) {
    drawCredentialLine(pCtx, PBR_GOLD_BULLION);
  }
  if (bCtx) {
    drawCredentialLine(bCtx, "#c8c8c8");
  }

  // Bottom-Left Member Name (Auto-fitted in genuine Playfair Display)
  cCtx.fillStyle = GOLD;
  cCtx.font = `600 17px ${fonts.sans}`;
  cCtx.letterSpacing = "2.5px";
  cCtx.fillText("PEMEGANG KARTU", 72, 428);
  cCtx.letterSpacing = "0px";

  const { lines: ktaLines, fontSize: ktaPx } = layoutDisplayName(
    cCtx,
    identity.nama,
    620,
    40,
    26,
    fonts.serif
  );
  cCtx.fillStyle = IVORY;
  cCtx.font = `700 ${ktaPx}px ${fonts.serif}`;
  const ktaBaseY = ktaLines.length === 1 ? 482 : 468;
  ktaLines.forEach((ln, idx) => {
    cCtx.fillText(ln, 72, ktaBaseY + idx * Math.round(ktaPx * 1.14));
  });

  cCtx.fillStyle = SLATE_MUTED;
  cCtx.font = `500 21px ${fonts.sans}`;
  cCtx.fillText(`${identity.domisili}  ·  ${identity.nomorId}`, 72, 566);

  // Right Chamfered Portrait Window (x=736, y=194, w=224, h=376, r=20)
  const ax = 736;
  const ay = 194;
  const aw = 224;
  const ah = 376;

  cCtx.save();
  cCtx.beginPath();
  cCtx.roundRect(ax, ay, aw, ah, 20);
  cCtx.clip();
  cCtx.fillStyle = "#111a2a";
  cCtx.fillRect(ax, ay, aw, ah);

  if (assets.avatarImg) {
    const s = Math.max(aw / assets.avatarImg.width, ah / assets.avatarImg.height);
    const dw = assets.avatarImg.width * s;
    const dh = assets.avatarImg.height * s;
    cCtx.drawImage(assets.avatarImg, ax + (aw - dw) / 2, ay + (ah - dh) / 2, dw, dh);
  } else {
    cCtx.fillStyle = GOLD_BRIGHT;
    cCtx.font = `700 92px ${fonts.serif}`;
    cCtx.textAlign = "center";
    cCtx.textBaseline = "middle";
    cCtx.fillText(identity.nama.charAt(0).toUpperCase(), ax + aw / 2, ay + ah / 2);
  }
  cCtx.restore();

  cCtx.strokeStyle = GOLD;
  cCtx.lineWidth = 3;
  cCtx.beginPath();
  cCtx.roundRect(ax, ay, aw, ah, 20);
  cCtx.stroke();

  drawPortraitProtectiveGlint(targets, ax, ay, aw, ah, 20);
}

/** Paints Horizontal Wallet KTA Card Back (1024x640 ISO ID-1 proportion). */
export function drawKtaBackFace(
  targets: ArtworkPaintTargets,
  identity: CardIdentityData,
  _theme: CardThemeMode,
  assets: LoadedCardAssets
) {
  const W = 1024;
  const H = 640;
  const { cCtx, pCtx } = targets;
  const fonts = resolveCardFontStacks();

  drawObsidianLacquerSurface(targets, W, H, true);

  if (assets.crestImg) {
    cCtx.save();
    cCtx.globalAlpha = 0.045;
    cCtx.drawImage(assets.crestImg, 210, 220, 320, 320);
    cCtx.restore();
  }

  drawPrecisionPerimeterRule(targets, W, H, 24, 28);

  // Framed Satin Magnetic Band inset inside perimeter rule
  cCtx.fillStyle = "#03050a";
  cCtx.beginPath();
  cCtx.roundRect(46, 62, W - 92, 92, 10);
  cCtx.fill();
  cCtx.strokeStyle = "rgba(212, 175, 55, 0.3)";
  cCtx.lineWidth = 1.8;
  cCtx.stroke();
  if (pCtx) {
    pCtx.fillStyle = PBR_SATIN_BAND;
    pCtx.fillRect(46, 62, W - 92, 92);
  }

  // Signature Plaque + Official Verification Text on Left (synced with 3D ktaBackSigBezel)
  drawSignaturePlaque(targets, 68, 198, 560, 68, 10, identity.panggilan, fonts);

  cCtx.textAlign = "left";
  cCtx.fillStyle = GOLD;
  cCtx.font = `600 15px ${fonts.sans}`;
  cCtx.letterSpacing = "2px";
  cCtx.fillText("TANDA TANGAN & PARAF SAH", 68, 294);
  cCtx.letterSpacing = "0px";

  cCtx.fillStyle = GOLD_BRIGHT;
  cCtx.font = `700 28px ${fonts.serif}`;
  cCtx.fillText("Kartu Tanda Alumni Resmi", 68, 354);

  cCtx.fillStyle = SLATE_MUTED;
  cCtx.font = `400 21px ${fonts.sans}`;
  cCtx.fillText("Keluarga Besar Alumni Angkatan ke-43", 68, 396);
  cCtx.fillText("Pondok Modern Arrisalah · Slahung, Ponorogo", 68, 428);

  cCtx.fillStyle = "rgba(212, 175, 55, 0.28)";
  cCtx.fillRect(68, 488, 540, 1.5);

  cCtx.fillStyle = GOLD_BRIGHT;
  cCtx.font = `700 23px ${fonts.tabular}`;
  cCtx.fillText(`${identity.nomorId}  ·  TERVERIFIKASI  ·  SEUMUR HIDUP`, 68, 548);

  // Right High-DPI Local Verification QR Plate
  drawQrPlate(targets, assets.qrCanvas, 694, 198, 262, 20);
  cCtx.textAlign = "center";
  cCtx.fillStyle = GOLD;
  cCtx.font = `600 17px ${fonts.sans}`;
  cCtx.fillText("Pindai Verifikasi", 825, 496);
  cCtx.textAlign = "left";
}

/**
 * Creates a procedural satin herringbone twill lanyard strap texture triplet
 * (color, woven PBR roughness/metalness, and tactile herringbone ridge bump).
 */
export function createWovenStrapTextureSet(): TextureTripletSet {
  const w = 256;
  const h = 512;
  const [colorCanvas, ctx] = createScaledCanvas(w, h);
  const [pbrCanvas, pCtx] = createScaledCanvas(w, h);
  const [bumpCanvas, bCtx] = createScaledCanvas(w, h);
  const fonts = resolveCardFontStacks();

  ctx.fillStyle = "#0e131d";
  ctx.fillRect(0, 0, w, h);
  pCtx.fillStyle = pbrSurface(0.0, 0.58, 0.06);
  pCtx.fillRect(0, 0, w, h);
  bCtx.fillStyle = "#262626";
  bCtx.fillRect(0, 0, w, h);

  // Herringbone satin twill weave ridges
  const drawHerringbone = (targetCtx: CanvasRenderingContext2D, stroke: string, lineWidth: number) => {
    targetCtx.strokeStyle = stroke;
    targetCtx.lineWidth = lineWidth;
    for (let y = -16; y < h + 16; y += 8) {
      targetCtx.beginPath();
      targetCtx.moveTo(0, y);
      targetCtx.lineTo(w / 2, y + 9);
      targetCtx.lineTo(w, y);
      targetCtx.stroke();
    }
  };
  drawHerringbone(ctx, "rgba(255, 255, 255, 0.06)", 2.2);
  drawHerringbone(bCtx, "#929292", 2.4);

  // Woven 24K gold edge selvedge stripes (metallic luster & raised edge stitch)
  const paintSelvedge = (targetCtx: CanvasRenderingContext2D, fill: string) => {
    targetCtx.fillStyle = fill;
    targetCtx.fillRect(10, 0, 5, h);
    targetCtx.fillRect(w - 15, 0, 5, h);
  };
  paintSelvedge(ctx, "rgba(212, 175, 55, 0.62)");
  paintSelvedge(pCtx, pbrSurface(0.02, 0.24, 0.84));
  paintSelvedge(bCtx, "#dcdcdc");

  const paintStrapWordmark = (targetCtx: CanvasRenderingContext2D, fill: string) => {
    targetCtx.save();
    targetCtx.translate(w / 2, h / 2);
    targetCtx.rotate(-Math.PI / 2);
    targetCtx.fillStyle = fill;
    targetCtx.font = `600 20px ${fonts.sans}`;
    targetCtx.letterSpacing = "5px";
    targetCtx.textAlign = "center";
    targetCtx.textBaseline = "middle";
    targetCtx.fillText("EXPEDIENT 43 · ARRISALAH", 0, 0);
    targetCtx.restore();
  };
  paintStrapWordmark(ctx, "rgba(212, 175, 55, 0.38)");
  paintStrapWordmark(pCtx, pbrSurface(0.02, 0.26, 0.8));
  paintStrapWordmark(bCtx, "#d2d2d2");

  return { colorCanvas, pbrCanvas, bumpCanvas };
}

/** Creates a procedural satin woven ribbon strap texture printed with subtle cohort branding. */
export function createWovenStrapCanvas(): HTMLCanvasElement {
  return createWovenStrapTextureSet().colorCanvas;
}
