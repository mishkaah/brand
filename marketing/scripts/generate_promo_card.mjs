#!/usr/bin/env node
/**
 * Flagship Obsidian (#08080A) + Champagne Gold (#E5CFA0 -> #B89655) promo card renderer
 * for Mishkaah (`content_queue.json` -> studio PNGs).
 *
 * Supported layouts (`visual_card.layout`):
 *   - `device_hero` (default): Real Preview 4 WebP screenshot inside a beveled Obsidian/Titanium
 *     phone chassis with single seamless iOS status bar, Dynamic Island, gold specular rim,
 *     ambient studio lighting, and floating frosted-glass metric pill.
 *   - `comparison_split`: Two overlapping beveled phones (e.g., Dark Arabic + Light English search)
 *     with depth shadows, subtle label badges, and crisp editorial headline.
 *   - `editorial_quote`: Asymmetric gallery-grade typographic poster with oversized subtle gold
 *     arch ornament, monumental headline, and unboxed numbered pillars (no boxes).
 *
 * Formats:
 *   - 1080x1350 (Telegram / Instagram 4:5 portrait)
 *   - 1200x675  (X / Twitter 16:9 landscape)
 *
 * Pipeline:
 *   1. Inlines canonical NicheMark Bezier paths, bundled @fontsource WOFF2 fonts
 *      (Amiri, Noto Sans Arabic, Inter, Newsreader), and real WebP screenshots as base64 data URIs
 *      for 100% offline HarfBuzz Arabic shaping.
 *   2. Captures 2x supersampled PNG via headless Chrome/Chromium.
 *   3. Downsamples cleanly with Lanczos3 via `sharp` (from landing/node_modules) or `magick`.
 *
 * Usage:
 *   node scripts/generate_promo_card.mjs --id bilingual-fast-search --format both
 *   node scripts/generate_promo_card.mjs --id mishkaah-covenant-privacy --format 1080x1350
 *   node scripts/generate_promo_card.mjs --all --format both
 */

import { execFileSync } from 'node:child_process';
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  statSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, isAbsolute, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);
const MARKETING_DIR = resolve(__dirname, '..');
const REPO_ROOT = resolve(MARKETING_DIR, '..', '..');
const DEFAULT_QUEUE_PATH = join(MARKETING_DIR, 'content_queue.json');
const DEFAULT_OUT_DIR = join(MARKETING_DIR, 'output');
const SCREENS_DIR = join(REPO_ROOT, 'landing', 'public', 'screens');
const FONTSOURCE_DIR = join(REPO_ROOT, 'landing', 'node_modules', '@fontsource');
const LANDING_SHARP_PATH = join(REPO_ROOT, 'landing', 'node_modules', 'sharp', 'lib', 'index.js');

const FORMATS = {
  '1080x1350': { width: 1080, height: 1350, orientation: 'portrait' },
  '1200x675': { width: 1200, height: 675, orientation: 'landscape' },
};

const VALID_SCREEN_IDS = new Set(['home', 'library', 'search', 'mushaf', 'adhkar']);

// Canonical Mishkaah Arch Niche emblem (verbatim geometry from landing/src/components/NicheMark.astro)
const ARCH_PATH =
  'M 8,256 A 248,248 0 0 1 504,256 L 504,376 A 128,128 0 0 1 376,504 L 136,504 A 128,128 0 0 1 8,376 Z';

const CALLIGRAPHY_PATHS = [
  'M753.55 583.62 C753.55 585.227 752.127 588.38 749.28 593.08 C746.313 598.153 743.84 600.753 741.86 600.88 C739.507 601.127 734.683 599.763 727.39 596.79 C719.223 593.457 712.42 589.747 706.98 585.66 Q693.62 614.79 672.65 614.79 Q670.05 614.79 670.05 609.60 Q670.05 596.24 677.10 596.24 Q687.12 596.24 694.36 589.37 Q699.93 584.18 707.53 570.82 Q709.39 567.48 711.99 564.14 Q712.54 564.14 714.03 565.25 Q721.82 551.15 731.84 550.22 Q739.63 549.48 745.57 558.02 Q753.55 569.33 753.55 583.62 Z M739.26 579.35 Q738.52 574.53 733.14 571.38 Q728.69 568.78 725.53 569.15 Q720.89 569.52 720.34 571.75 Q720.15 572.86 727.48 576.20 Q734.81 579.54 739.26 579.35 Z',
  'M677.10 596.24 Q679.70 596.24 679.70 601.43 Q679.70 614.79 672.65 614.79 Q662.07 614.79 655.58 606.44 Q653.54 604.03 651.68 599.39 Q650.20 595.68 650.01 595.68 Q642.59 615.35 627.56 615.35 Q621.44 615.35 617.64 610.62 Q613.83 605.89 614.39 599.95 Q602.51 620.54 584.33 620.54 Q566.33 620.54 566.15 600.88 Q553.16 620.36 533.68 620.36 Q531.08 620.36 531.08 615.16 Q531.08 601.80 538.13 601.80 Q549.45 601.80 557.43 594.75 Q559.65 592.71 570.60 581.77 Q573.57 578.80 574.68 579.17 Q575.79 579.54 575.42 582.32 Q574.50 586.59 574.68 589.56 Q575.98 602.18 588.23 602.18 Q600.29 602.18 609.01 593.83 Q612.53 590.30 617.91 582.32 Q621.81 576.76 623.48 577.13 Q624.59 577.50 623.67 580.84 Q622.18 585.66 622.18 587.15 Q622.18 596.42 633.87 596.79 Q642.41 596.98 645.93 591.60 Q648.53 586.40 651.13 581.39 Q655.02 573.97 657.06 574.90 Q657.44 575.27 657.06 580.65 Q656.51 587.89 663.56 592.34 Q669.68 596.24 677.10 596.24 Z',
  'M560.95 401.97 Q560.95 409.39 557.24 421.45 Q550.00 437.60 539.06 463.02 Q536.27 469.88 534.97 469.32 Q533.49 468.77 537.76 455.59 Q541.65 447.06 548.33 431.84 Q552.60 421.82 552.60 416.07 Q552.60 407.72 542.02 407.72 Q528.11 407.72 447.21 443.53 Q364.27 480.46 364.27 490.48 Q364.27 492.52 388.39 504.76 Q421.23 521.46 429.21 525.92 Q454.45 540.76 482.46 565.25 Q496.57 577.87 510.48 590.30 Q524.95 601.80 538.13 601.80 Q540.73 601.80 540.73 607.00 Q540.73 620.36 533.68 620.36 Q521.06 620.36 509.37 611.64 Q507.88 610.53 485.62 589.93 Q476.71 581.39 458.53 566.37 Q460.57 575.64 460.57 583.44 Q460.57 600.69 454.45 608.86 Q445.73 620.73 427.91 628.89 Q410.10 637.06 394.33 637.06 Q391.73 637.06 391.73 631.86 Q391.73 618.50 398.78 618.50 Q416.41 618.50 436.26 607.37 Q454.63 597.17 454.63 591.41 Q454.63 578.24 420.31 550.78 Q403.05 539.09 358.52 507.73 Q356.48 506.25 356.48 501.61 Q356.48 494.37 360.56 483.05 Q364.27 472.48 367.98 468.21 Q375.96 459.12 450.92 425.16 Q528.85 389.72 548.33 389.72 Q560.95 389.72 560.95 401.97 Z',
  'M398.78 618.50 Q401.38 618.50 401.38 623.70 Q401.38 637.06 394.33 637.06 Q367.05 637.06 360.19 580.65 L351.84 513.48 Q342.93 445.76 331.61 419.78 Q331.24 418.86 333.56 409.95 Q335.88 401.04 336.44 401.04 Q337.18 401.04 340.71 410.13 Q344.97 420.34 347.57 430.54 Q354.81 459.12 360.56 504.02 Q368.91 567.66 370.77 578.05 Q377.44 618.50 398.78 618.50 Z',
  'M326.98 527.21 Q329.02 527.21 322.34 545.96 Q320.11 551.71 305.64 570.63 Q321.04 583.62 321.04 596.05 Q321.04 614.05 314.17 622.59 Q309.53 628.15 300.16 633.35 Q290.79 638.54 285.41 638.54 Q272.80 638.54 272.80 619.06 Q272.80 599.21 289.87 576.57 Q286.90 574.16 271.31 551.71 Q269.09 550.96 268.90 549.48 Q268.53 547.07 268.90 539.83 Q269.27 532.04 270.38 531.30 Q270.94 530.93 278.36 536.31 Q295.80 548.74 294.69 550.22 Q293.58 552.08 285.41 549.85 Q288.57 555.23 299.14 565.07 Q311.58 550.04 320.48 536.86 Q326.98 527.21 326.98 527.21 Z M315.10 604.03 Q315.10 599.39 295.80 582.32 Q279.85 601.25 279.85 609.60 Q279.85 618.50 288.01 618.50 Q295.80 618.50 306.01 612.20 Q315.10 606.44 315.10 604.03 Z',
  'M756.70 630.56 Q757.07 631.68 755.40 635.39 Q753.73 639.10 752.99 639.47 Q729.43 648.01 705.86 656.73 Q675.80 668.04 662.63 675.65 Q661.89 674.17 662.72 670.18 Q663.56 666.19 664.86 665.63 Q706.60 646.71 756.70 630.56 Z',
  'M620.88 509.40 L611.60 526.10 L592.31 514.78 L601.59 498.08 Z M641.48 535.19 L632.20 551.89 L613.46 540.95 L605.67 555.05 L586.37 543.73 L595.65 527.03 L614.39 537.98 L622.18 523.88 Z',
  'M598.43 433.88 Q598.43 451.70 582.29 451.70 Q574.50 451.70 574.50 442.05 Q574.50 430.92 581.55 420.34 Q583.59 414.22 584.70 414.22 Q585.81 414.22 585.07 415.70 Q583.96 418.30 583.96 420.34 Q598.43 428.88 598.43 433.88 Z M593.79 437.78 Q593.79 436.85 588.32 432.86 Q582.85 428.88 582.29 428.88 Q581.73 428.88 580.34 432.77 Q578.95 436.67 578.95 438.34 Q578.95 442.23 583.40 442.23 Q585.26 442.23 589.52 440.66 Q593.79 439.08 593.79 437.78 Z',
  'M477.08 348.35 Q477.64 349.46 475.97 353.17 Q474.30 356.88 473.56 357.25 Q449.99 365.79 426.43 374.51 Q396.37 386.01 383.20 393.62 Q382.45 391.95 383.20 388.05 Q384.12 383.97 385.24 383.42 Q427.17 364.49 477.08 348.35 Z',
  'M322.52 485.65 L313.25 502.35 L294.32 491.22 L286.53 505.13 L267.23 493.82 L276.51 477.12 L295.43 488.25 L303.23 474.33 Z',
];

let cachedFontCss = null;

function escapeHtml(str) {
  return String(str ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');
}

function formatInlineDots(escapedText) {
  return escapedText.replaceAll(' · ', '<span class="inline-dot">•</span>');
}

function buildFontFaceCss() {
  if (cachedFontCss !== null) return cachedFontCss;
  const specs = [
    { family: 'Amiri', weight: 400, file: join(FONTSOURCE_DIR, 'amiri/files/amiri-arabic-400-normal.woff2') },
    { family: 'Amiri', weight: 700, file: join(FONTSOURCE_DIR, 'amiri/files/amiri-arabic-700-normal.woff2') },
    { family: 'Amiri', weight: 400, file: join(FONTSOURCE_DIR, 'amiri/files/amiri-latin-400-normal.woff2') },
    { family: 'Amiri', weight: 700, file: join(FONTSOURCE_DIR, 'amiri/files/amiri-latin-700-normal.woff2') },
    { family: 'Noto Sans Arabic', weight: 400, file: join(FONTSOURCE_DIR, 'noto-sans-arabic/files/noto-sans-arabic-arabic-400-normal.woff2') },
    { family: 'Noto Sans Arabic', weight: 500, file: join(FONTSOURCE_DIR, 'noto-sans-arabic/files/noto-sans-arabic-arabic-500-normal.woff2') },
    { family: 'Noto Sans Arabic', weight: 600, file: join(FONTSOURCE_DIR, 'noto-sans-arabic/files/noto-sans-arabic-arabic-600-normal.woff2') },
    { family: 'Noto Sans Arabic', weight: 700, file: join(FONTSOURCE_DIR, 'noto-sans-arabic/files/noto-sans-arabic-arabic-700-normal.woff2') },
    { family: 'Inter', weight: 400, file: join(FONTSOURCE_DIR, 'inter/files/inter-latin-400-normal.woff2') },
    { family: 'Inter', weight: 500, file: join(FONTSOURCE_DIR, 'inter/files/inter-latin-500-normal.woff2') },
    { family: 'Inter', weight: 600, file: join(FONTSOURCE_DIR, 'inter/files/inter-latin-600-normal.woff2') },
    { family: 'Inter', weight: 700, file: join(FONTSOURCE_DIR, 'inter/files/inter-latin-700-normal.woff2') },
    { family: 'Newsreader', weight: 400, file: join(FONTSOURCE_DIR, 'newsreader/files/newsreader-latin-400-normal.woff2') },
    { family: 'Newsreader', weight: 500, file: join(FONTSOURCE_DIR, 'newsreader/files/newsreader-latin-500-normal.woff2') },
  ];

  const rules = [];
  for (const spec of specs) {
    if (!existsSync(spec.file)) continue;
    const b64 = readFileSync(spec.file).toString('base64');
    rules.push(
      `@font-face { font-family: '${spec.family}'; font-style: normal; font-weight: ${spec.weight}; font-display: block; src: url(data:font/woff2;base64,${b64}) format('woff2'); }`
    );
  }
  cachedFontCss = rules.join('\n');
  return cachedFontCss;
}

function buildNicheMarkSvg(sizePx, suffix = 'card') {
  const pathsHtml = CALLIGRAPHY_PATHS.map((d) => `<path d="${d}" />`).join('\n      ');
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" width="${sizePx}" height="${sizePx}" aria-hidden="true">
  <defs>
    <clipPath id="nicheClip-${suffix}">
      <path d="${ARCH_PATH}" />
    </clipPath>
    <linearGradient id="nicheBg-${suffix}" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="#1E1C22" />
      <stop offset="100%" stop-color="#0B0B0E" />
    </linearGradient>
    <linearGradient id="nicheRim-${suffix}" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="#F0DCAC" stop-opacity="0.82" />
      <stop offset="100%" stop-color="#8C6E36" stop-opacity="0.34" />
    </linearGradient>
    <linearGradient id="nicheMark-${suffix}" gradientUnits="userSpaceOnUse" x1="260" y1="340" x2="760" y2="680">
      <stop offset="0%" stop-color="#F5E4B8" />
      <stop offset="100%" stop-color="#B89655" />
    </linearGradient>
    <radialGradient id="nicheGlow-${suffix}" cx="50%" cy="32%" r="58%">
      <stop offset="0%" stop-color="#D4B575" stop-opacity="0.28" />
      <stop offset="55%" stop-color="#C8A96A" stop-opacity="0.06" />
      <stop offset="100%" stop-color="#C8A96A" stop-opacity="0" />
    </radialGradient>
  </defs>
  <g clip-path="url(#nicheClip-${suffix})">
    <path d="${ARCH_PATH}" fill="url(#nicheBg-${suffix})" />
    <path d="${ARCH_PATH}" fill="url(#nicheGlow-${suffix})" />
    <g transform="translate(256, 266) scale(0.68) translate(-512, -512)" fill="url(#nicheMark-${suffix})" fill-rule="nonzero">
      ${pathsHtml}
    </g>
  </g>
  <path d="${ARCH_PATH}" fill="none" stroke="url(#nicheRim-${suffix})" stroke-width="7" />
</svg>`;
}

function resolveScreenAsset(screenPathOrId, theme = 'dark') {
  const safeTheme = theme === 'light' ? 'light' : 'dark';
  let absPath = '';
  let inferredTheme = safeTheme;

  if (screenPathOrId && (screenPathOrId.includes('/') || screenPathOrId.endsWith('.webp') || screenPathOrId.endsWith('.png'))) {
    absPath = isAbsolute(screenPathOrId) ? screenPathOrId : join(SCREENS_DIR, screenPathOrId);
    if (absPath.toLowerCase().includes('light')) inferredTheme = 'light';
    else if (absPath.toLowerCase().includes('dark')) inferredTheme = 'dark';
  } else {
    const id = VALID_SCREEN_IDS.has(screenPathOrId) ? screenPathOrId : 'home';
    absPath = join(SCREENS_DIR, `${id}-${safeTheme}.webp`);
  }

  if (!existsSync(absPath)) {
    throw new Error(`Screenshot asset not found: ${absPath}`);
  }

  const lower = absPath.toLowerCase();
  const mime = lower.endsWith('.png') ? 'image/png' : lower.endsWith('.jpg') || lower.endsWith('.jpeg') ? 'image/jpeg' : 'image/webp';
  const b64 = readFileSync(absPath).toString('base64');
  return {
    dataUri: `data:${mime};base64,${b64}`,
    theme: inferredTheme,
    topColor: inferredTheme === 'light' ? '#FFFFFF' : '#09090B',
    absPath,
  };
}

function buildStatusBarHtml(theme, compact = false) {
  const ink = theme === 'light' ? '#09090B' : '#F4F1EA';
  const trackOpacity = theme === 'light' ? '0.32' : '0.38';
  const h = compact ? 30 : 38;
  const fontSize = compact ? 10 : 12.5;
  const islandW = compact ? 74 : 96;
  const islandH = compact ? 18 : 23;
  const iconH = compact ? 9 : 11;

  return `<div class="ios-status-bar" style="height:${h}px;background:${theme === 'light' ? '#FFFFFF' : '#09090B'};color:${ink};">
    <span class="ios-time" style="font-size:${fontSize}px;">9:41</span>
    <span class="ios-island" style="width:${islandW}px;height:${islandH}px;">
      <span class="ios-camera"></span>
    </span>
    <span class="ios-indicators">
      <svg width="${compact ? 12 : 14}" height="${iconH}" viewBox="0 0 18 12" fill="${ink}" aria-hidden="true">
        <rect x="0" y="7" width="3" height="5" rx="1" />
        <rect x="4.5" y="5" width="3" height="7" rx="1" />
        <rect x="9" y="2.5" width="3" height="9.5" rx="1" />
        <rect x="13.5" y="0" width="3" height="12" rx="1" />
      </svg>
      <svg width="${compact ? 11 : 13}" height="${iconH}" viewBox="0 0 16 12" fill="none" aria-hidden="true">
        <path d="M8 9.6a1.15 1.15 0 1 1 0 2.3 1.15 1.15 0 0 1 0-2.3Z" fill="${ink}"/>
        <path d="M4.8 7.6a4.7 4.7 0 0 1 6.4 0" stroke="${ink}" stroke-width="1.5" stroke-linecap="round"/>
        <path d="M2 4.8a8.6 8.6 0 0 1 12 0" stroke="${ink}" stroke-width="1.5" stroke-linecap="round"/>
      </svg>
      <svg width="${compact ? 18 : 22}" height="${iconH}" viewBox="0 0 25 12" fill="none" aria-hidden="true">
        <rect x="0.75" y="1" width="20.5" height="10" rx="2.8" stroke="${ink}" stroke-opacity="${trackOpacity}" stroke-width="1.2"/>
        <rect x="2.6" y="2.8" width="16.8" height="6.4" rx="1.5" fill="${ink}"/>
        <path d="M22.8 4v4a1.6 1.6 0 0 0 0-4Z" fill="${ink}" fill-opacity="${trackOpacity}"/>
      </svg>
    </span>
  </div>`;
}

function buildPhoneFrameHtml({ asset, widthPx, bezelPx = 10, outerRadiusPx = 56, compactStatus = false, extraClass = '', labelHtml = '' }) {
  const innerRadius = Math.max(20, outerRadiusPx - bezelPx);
  return `<div class="phone-wrap ${extraClass}" style="width:${widthPx}px;">
    ${labelHtml}
    <div class="phone-shell" style="border-radius:${outerRadiusPx}px;padding:${bezelPx}px;">
      <span class="hw-btn hw-action"></span>
      <span class="hw-btn hw-vol-up"></span>
      <span class="hw-btn hw-vol-down"></span>
      <span class="hw-btn hw-power"></span>
      <div class="phone-bezel-specular" style="border-radius:${outerRadiusPx - 1}px;"></div>
      <div class="phone-screen" style="border-radius:${innerRadius}px;background:${asset.topColor};">
        ${buildStatusBarHtml(asset.theme, compactStatus)}
        <img class="phone-shot" src="${asset.dataUri}" alt="" />
      </div>
    </div>
  </div>`;
}

function buildAmbientArchSvg(width, height, variant = 'hero') {
  if (variant === 'editorial') {
    const cx = width > height ? 170 : 120;
    const w = width > height ? 540 : 760;
    const h = width > height ? 780 : 1040;
    const top = width > height ? 95 : 440;
    return `<svg class="ambient-svg" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" width="${width}" height="${height}" aria-hidden="true">
      <defs>
        <linearGradient id="edArchStroke" x1="0" y1="0" x2="0.8" y2="1">
          <stop offset="0%" stop-color="#F0DCAC" stop-opacity="0.28" />
          <stop offset="52%" stop-color="#C8A96A" stop-opacity="0.10" />
          <stop offset="100%" stop-color="#B89655" stop-opacity="0.02" />
        </linearGradient>
        <linearGradient id="edArchFill" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#C8A96A" stop-opacity="0.06" />
          <stop offset="65%" stop-color="#C8A96A" stop-opacity="0.015" />
          <stop offset="100%" stop-color="#08080A" stop-opacity="0" />
        </linearGradient>
        <radialGradient id="edKeyLight" cx="${width > height ? '76%' : '82%'}" cy="${width > height ? '24%' : '18%'}" r="58%">
          <stop offset="0%" stop-color="#D4B575" stop-opacity="0.16" />
          <stop offset="45%" stop-color="#C8A96A" stop-opacity="0.05" />
          <stop offset="100%" stop-color="#08080A" stop-opacity="0" />
        </radialGradient>
      </defs>
      <rect width="${width}" height="${height}" fill="url(#edKeyLight)" />
      <g transform="translate(${cx - w / 2}, ${top})">
        <path d="M 0,${w * 0.52} A ${w / 2},${w * 0.52} 0 0 1 ${w},${w * 0.52} L ${w},${h} L 0,${h} Z"
              fill="url(#edArchFill)" stroke="url(#edArchStroke)" stroke-width="1.6" />
        <path d="M 38,${w * 0.52 + 12} A ${(w - 76) / 2},${(w - 76) * 0.52} 0 0 1 ${w - 38},${w * 0.52 + 12} L ${w - 38},${h} L 38,${h} Z"
              fill="none" stroke="url(#edArchStroke)" stroke-width="0.9" stroke-opacity="0.55" />
      </g>
    </svg>`;
  }

  // Subtle architectural arch crown framing the phone stage (never crossing behind headline/subline)
  const archW = width > height ? 540 : 760;
  const archCx = width > height ? width * 0.25 : width * 0.5;
  const archTop = width > height ? 78 : 422;
  const glowCx = width > height ? '26%' : '50%';
  const glowCy = width > height ? '56%' : '64%';

  return `<svg class="ambient-svg" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" width="${width}" height="${height}" aria-hidden="true">
    <defs>
      <radialGradient id="stageGlow" cx="${glowCx}" cy="${glowCy}" r="${width > height ? '42%' : '50%'}">
        <stop offset="0%" stop-color="#DFC48A" stop-opacity="0.22" />
        <stop offset="40%" stop-color="#C8A96A" stop-opacity="0.08" />
        <stop offset="100%" stop-color="#08080A" stop-opacity="0" />
      </radialGradient>
      <radialGradient id="topWash" cx="${width > height ? '78%' : '50%'}" cy="0%" r="55%">
        <stop offset="0%" stop-color="#C8A96A" stop-opacity="0.11" />
        <stop offset="100%" stop-color="#08080A" stop-opacity="0" />
      </radialGradient>
      <linearGradient id="haloArc" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stop-color="#F0DCAC" stop-opacity="0.24" />
        <stop offset="55%" stop-color="#C8A96A" stop-opacity="0.08" />
        <stop offset="100%" stop-color="#B89655" stop-opacity="0" />
      </linearGradient>
    </defs>
    <rect width="${width}" height="${height}" fill="url(#topWash)" />
    <rect width="${width}" height="${height}" fill="url(#stageGlow)" />
    <path d="M ${archCx - archW / 2},${height} L ${archCx - archW / 2},${archTop + archW * 0.48} A ${archW / 2},${archW * 0.48} 0 0 1 ${archCx + archW / 2},${archTop + archW * 0.48} L ${archCx + archW / 2},${height}"
          fill="none" stroke="url(#haloArc)" stroke-width="1.25" />
    <line x1="${width * 0.06}" y1="0" x2="${width * 0.94}" y2="0" stroke="url(#haloArc)" stroke-width="1" />
  </svg>`;
}

function getSharedCss(fontCss, width, height) {
  return `${fontCss}
* { box-sizing: border-box; margin: 0; padding: 0; }
html, body {
  width: ${width}px;
  height: ${height}px;
  overflow: hidden;
  background: #08080A;
  color: #F6F3EC;
  -webkit-font-smoothing: antialiased;
  text-rendering: optimizeLegibility;
}
.canvas {
  position: relative;
  width: ${width}px;
  height: ${height}px;
  overflow: hidden;
  background: linear-gradient(168deg, #101014 0%, #09090B 48%, #060608 100%);
}
.ambient-svg {
  position: absolute;
  inset: 0;
  pointer-events: none;
  z-index: 1;
}
.noise-veil {
  position: absolute;
  inset: 0;
  pointer-events: none;
  z-index: 2;
  opacity: 0.032;
  background-image: radial-gradient(rgba(255,255,255,0.6) 0.6px, transparent 0.6px);
  background-size: 3px 3px;
}
.inline-dot {
  display: inline-block;
  margin: 0 9px;
  color: #C8A96A;
  opacity: 0.72;
  font-size: 0.8em;
  vertical-align: middle;
}
.brand-lockup {
  display: inline-flex;
  align-items: center;
  gap: 13px;
}
.brand-titles {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  line-height: 1;
  gap: 4px;
}
.brand-ar {
  font-family: 'Amiri', serif;
  font-weight: 700;
  color: #E5CFA0;
  line-height: 1.05;
}
.brand-en {
  font-family: 'Inter', sans-serif;
  font-weight: 600;
  letter-spacing: 0.24em;
  color: rgba(229, 207, 160, 0.72);
  direction: ltr;
}
.eyebrow {
  display: inline-flex;
  align-items: center;
  gap: 10px;
  color: #E5CFA0;
  font-family: 'Noto Sans Arabic', sans-serif;
  font-weight: 600;
}
.eyebrow-diamond {
  width: 6px;
  height: 6px;
  transform: rotate(45deg);
  background: #D4B575;
  flex-shrink: 0;
  box-shadow: 0 0 12px rgba(212, 181, 117, 0.65);
}
.eyebrow-en {
  font-family: 'Inter', sans-serif;
  font-weight: 600;
  letter-spacing: 0.16em;
  color: rgba(229, 207, 160, 0.72);
  direction: ltr;
}
.glass-pill {
  display: inline-flex;
  align-items: center;
  gap: 12px;
  background: linear-gradient(135deg, rgba(24, 24, 29, 0.86) 0%, rgba(12, 12, 15, 0.90) 100%);
  border: 1px solid rgba(229, 207, 160, 0.34);
  backdrop-filter: blur(18px);
  -webkit-backdrop-filter: blur(18px);
  border-radius: 999px;
  box-shadow:
    0 18px 46px rgba(0, 0, 0, 0.62),
    inset 0 1px 0 rgba(255, 243, 214, 0.22);
}
.glass-pill-dot {
  width: 7px;
  height: 7px;
  border-radius: 999px;
  background: linear-gradient(180deg, #F4E3B4, #B89655);
  box-shadow: 0 0 10px rgba(229, 207, 160, 0.65);
  flex-shrink: 0;
}
.glass-pill-ar {
  font-family: 'Noto Sans Arabic', sans-serif;
  font-weight: 600;
  color: #F4E6C1;
  line-height: 1.3;
  white-space: nowrap;
}
.glass-pill-sep {
  width: 1px;
  height: 16px;
  background: rgba(229, 207, 160, 0.26);
  flex-shrink: 0;
}
.glass-pill-en {
  font-family: 'Inter', sans-serif;
  font-weight: 500;
  color: #C4BEB2;
  direction: ltr;
  white-space: nowrap;
}

/* Realistic Beveled Titanium Phone Chassis */
.phone-wrap {
  position: relative;
  flex-shrink: 0;
}
.phone-shell {
  position: relative;
  width: 100%;
  background: linear-gradient(155deg, #4A4439 0%, #242327 18%, #101014 48%, #201E22 82%, #3A342B 100%);
  box-shadow:
    0 0 0 1px rgba(240, 220, 172, 0.34),
    0 46px 96px rgba(0, 0, 0, 0.86),
    0 18px 42px rgba(0, 0, 0, 0.62),
    0 0 90px rgba(200, 169, 106, 0.14);
}
.phone-bezel-specular {
  position: absolute;
  inset: 1px;
  pointer-events: none;
  border: 1px solid rgba(255, 245, 220, 0.16);
  z-index: 4;
}
.hw-btn {
  position: absolute;
  background: linear-gradient(180deg, #524A3E, #232125, #474036);
  width: 3px;
  border-radius: 2px;
  z-index: 0;
}
.hw-action { left: -3px; top: 13%; height: 4.2%; }
.hw-vol-up { left: -3px; top: 20.5%; height: 7.4%; }
.hw-vol-down { left: -3px; top: 29.8%; height: 7.4%; }
.hw-power { right: -3px; top: 23.5%; height: 11%; }
.phone-screen {
  position: relative;
  width: 100%;
  overflow: hidden;
  display: flex;
  flex-direction: column;
  z-index: 2;
  box-shadow: inset 0 0 0 0.75px rgba(255,255,255,0.08);
}
.ios-status-bar {
  position: relative;
  width: 100%;
  flex-shrink: 0;
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 0 22px;
  direction: ltr;
  z-index: 3;
}
.ios-time {
  font-family: 'Inter', sans-serif;
  font-weight: 600;
  letter-spacing: -0.015em;
  width: 44px;
}
.ios-island {
  position: absolute;
  left: 50%;
  top: 50%;
  transform: translate(-50%, -50%);
  border-radius: 999px;
  background: #000000;
  display: flex;
  align-items: center;
  justify-content: flex-end;
  padding-right: 7px;
  box-shadow: 0 0 0 0.5px rgba(255,255,255,0.06);
}
.ios-camera {
  width: 7px;
  height: 7px;
  border-radius: 999px;
  background: radial-gradient(circle at 35% 35%, #23304A 0%, #090C12 65%, #000 100%);
  box-shadow: inset 0 0 0 0.75px rgba(255,255,255,0.1);
}
.ios-indicators {
  display: inline-flex;
  align-items: center;
  gap: 5px;
}
.phone-shot {
  display: block;
  width: 100%;
  height: auto;
  flex-shrink: 0;
}

/* Frosted bottom bar for device portrait / comparison cards */
.frosted-footer {
  position: absolute;
  left: 0;
  right: 0;
  bottom: 0;
  z-index: 20;
  height: 88px;
  padding: 0 58px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  background: linear-gradient(180deg, rgba(8, 8, 10, 0.84) 0%, rgba(8, 8, 10, 0.98) 100%);
  border-top: 1px solid rgba(229, 207, 160, 0.24);
  backdrop-filter: blur(22px);
  -webkit-backdrop-filter: blur(22px);
}
.footer-slogan {
  font-family: 'Amiri', serif;
  font-weight: 700;
  font-size: 21px;
  color: #E5CFA0;
  line-height: 1.4;
}
.footer-status {
  font-family: 'Noto Sans Arabic', sans-serif;
  font-weight: 400;
  font-size: 13.5px;
  color: #A8A296;
  margin-top: 1px;
}
.footer-link-block {
  display: flex;
  align-items: center;
  gap: 14px;
  direction: ltr;
}
.footer-url {
  font-family: 'Inter', sans-serif;
  font-weight: 600;
  font-size: 20px;
  color: #F6F3EC;
  letter-spacing: -0.01em;
}
.footer-sep {
  width: 4px;
  height: 4px;
  transform: rotate(45deg);
  background: #C8A96A;
}
.footer-handle {
  font-family: 'Inter', sans-serif;
  font-weight: 500;
  font-size: 17px;
  color: #D4B575;
}
.pair-badge {
  position: absolute;
  top: -42px;
  left: 50%;
  transform: translateX(-50%);
  display: inline-flex;
  align-items: center;
  gap: 8px;
  padding: 7px 16px;
  border-radius: 999px;
  white-space: nowrap;
  font-size: 14px;
  font-family: 'Inter', 'Noto Sans Arabic', sans-serif;
  font-weight: 600;
  letter-spacing: 0.02em;
  box-shadow: 0 10px 26px rgba(0, 0, 0, 0.45);
}
.pair-badge-dark {
  background: rgba(16, 16, 20, 0.90);
  border: 1px solid rgba(229, 207, 160, 0.36);
  color: #F0DCAC;
}
.pair-badge-light {
  background: rgba(247, 244, 237, 0.95);
  border: 1px solid rgba(24, 24, 27, 0.16);
  color: #16161A;
}`;
}

function buildDeviceHeroHtml(post, spec, fontCss) {
  const { width, height, orientation } = spec;
  const isPortrait = orientation === 'portrait';
  const vc = post.visual_card || {};
  const screenId = vc.screen_id || 'home';
  const screenTheme = vc.screen_theme || 'dark';
  const asset = resolveScreenAsset(vc.screen_path || screenId, screenTheme);

  const kickerAr = escapeHtml(vc.kicker_ar || 'مِشْكَاة');
  const kickerEn = escapeHtml(vc.kicker_en || 'MISHKAAH');
  const headlineAr = escapeHtml(vc.headline_ar || post.id).replaceAll('\n', '<br />');
  const sublineAr = escapeHtml(vc.subline_ar || vc.body_ar || '');
  const metricAr = formatInlineDots(escapeHtml(vc.highlight_metric_ar || ''));
  const metricEn = formatInlineDots(escapeHtml(vc.highlight_metric_en || ''));
  const footerNoteAr = formatInlineDots(
    escapeHtml(vc.footer_note_ar || 'متاح الآن عبر الويب · الجوال في تجربة مغلقة')
  );
  const footerUrl = escapeHtml(vc.footer_url || 'web.mishkaah.org');

  const nicheSvg = buildNicheMarkSvg(isPortrait ? 56 : 48, `${post.id}-${orientation}`);
  const ambientSvg = buildAmbientArchSvg(width, height, 'hero');

  if (isPortrait) {
    const phoneHtml = buildPhoneFrameHtml({
      asset,
      widthPx: 442,
      bezelPx: 9.5,
      outerRadiusPx: 56,
      compactStatus: false,
      extraClass: 'hero-phone-portrait',
    });

    return `<!DOCTYPE html>
<html lang="ar" dir="rtl">
<head>
<meta charset="utf-8" />
<style>
${getSharedCss(fontCss, width, height)}
.header-band {
  position: relative;
  z-index: 10;
  padding: 46px 66px 0;
  display: flex;
  flex-direction: column;
  align-items: center;
  text-align: center;
}
.top-meta {
  width: 100%;
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 24px;
}
.brand-ar { font-size: 27px; }
.brand-en { font-size: 10px; }
.eyebrow { font-size: 18px; }
.eyebrow-en { font-size: 12px; }
.headline {
  font-family: 'Amiri', serif;
  font-weight: 700;
  font-size: 72px;
  line-height: 1.42;
  color: #F8F5EE;
  letter-spacing: -0.004em;
  max-width: 920px;
  text-shadow: 0 12px 36px rgba(0, 0, 0, 0.5);
}
.subline {
  margin-top: 10px;
  font-family: 'Noto Sans Arabic', sans-serif;
  font-weight: 400;
  font-size: 23px;
  line-height: 1.5;
  color: #BEB8AC;
  max-width: 820px;
}
.inline-metric-pill {
  margin-top: 18px;
  padding: 9px 24px;
}
.glass-pill-ar { font-size: 17px; }
.glass-pill-en { font-size: 13px; }
.stage {
  position: absolute;
  left: 0;
  right: 0;
  bottom: 0;
  top: 472px;
  z-index: 6;
  display: flex;
  justify-content: center;
  align-items: flex-start;
  padding-top: 8px;
}
.stage-rim-left, .stage-rim-right {
  position: absolute;
  bottom: 112px;
  z-index: 5;
  width: 175px;
  font-family: 'Inter', sans-serif;
  font-size: 11px;
  letter-spacing: 0.2em;
  text-transform: uppercase;
  color: rgba(229, 207, 160, 0.40);
  direction: ltr;
}
.stage-rim-left { left: 54px; }
.stage-rim-right { right: 54px; text-align: right; }
</style>
</head>
<body>
  <div class="canvas">
    ${ambientSvg}
    <div class="noise-veil"></div>
    <header class="header-band">
      <div class="top-meta">
        <div class="brand-lockup">
          ${nicheSvg}
          <div class="brand-titles">
            <span class="brand-ar">مِشْكَاة</span>
            <span class="brand-en">MISHKAAH</span>
          </div>
        </div>
        <div class="eyebrow">
          <span class="eyebrow-diamond"></span>
          <span>${kickerAr}</span>
          <span class="eyebrow-en">${kickerEn}</span>
        </div>
      </div>
      <h1 class="headline">${headlineAr}</h1>
      ${sublineAr ? `<p class="subline">${sublineAr}</p>` : ''}
      ${
        metricAr
          ? `<div class="glass-pill inline-metric-pill">
        <span class="glass-pill-dot"></span>
        <span class="glass-pill-ar">${metricAr}</span>
        ${metricEn ? `<span class="glass-pill-sep"></span><span class="glass-pill-en">${metricEn}</span>` : ''}
      </div>`
          : ''
      }
    </header>

    <div class="stage">
      ${phoneHtml}
      <span class="stage-rim-left">LIVE WEB PREVIEW</span>
      <span class="stage-rim-right">NO ADS · NO LOGIN</span>
    </div>

    <footer class="frosted-footer">
      <div>
        <div class="footer-slogan">نَصٌّ مَصُون.. وَعِلْمٌ مَأْمُون</div>
        <div class="footer-status">${footerNoteAr}</div>
      </div>
      <div class="footer-link-block">
        <span class="footer-url">${footerUrl}</span>
        <span class="footer-sep"></span>
        <span class="footer-handle">@mishkaah_org</span>
      </div>
    </footer>
  </div>
</body>
</html>`;
  }

  // Landscape 1200x675 — Golden-ratio RTL split (copy on RIGHT, elevated phone on LEFT)
  const phoneHtml = buildPhoneFrameHtml({
    asset,
    widthPx: 324,
    bezelPx: 8.5,
    outerRadiusPx: 46,
    compactStatus: true,
    extraClass: 'hero-phone-landscape',
  });

  return `<!DOCTYPE html>
<html lang="ar" dir="rtl">
<head>
<meta charset="utf-8" />
<style>
${getSharedCss(fontCss, width, height)}
.split {
  position: relative;
  z-index: 6;
  width: 100%;
  height: 100%;
  display: flex;
  flex-direction: row;
  align-items: stretch;
}
.copy-col {
  width: 660px;
  padding: 50px 64px 44px 20px;
  display: flex;
  flex-direction: column;
  justify-content: space-between;
}
.top-meta {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 18px;
}
.brand-ar { font-size: 25px; }
.brand-en { font-size: 9.5px; }
.eyebrow { font-size: 16px; }
.eyebrow-en { font-size: 11px; }
.copy-main {
  margin: auto 0;
  padding: 18px 0 8px;
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 20px;
}
.headline {
  font-family: 'Amiri', serif;
  font-weight: 700;
  font-size: 60px;
  line-height: 1.40;
  color: #F8F5EE;
  letter-spacing: -0.004em;
}
.subline {
  font-family: 'Noto Sans Arabic', sans-serif;
  font-weight: 400;
  font-size: 21px;
  line-height: 1.6;
  color: #C2BCB0;
  max-width: 560px;
}
.metric-pill {
  padding: 11px 24px;
  margin-top: 4px;
}
.glass-pill-ar { font-size: 17px; }
.glass-pill-en { font-size: 13px; }
.copy-footer {
  border-top: 1px solid rgba(229, 207, 160, 0.2);
  padding-top: 18px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
}
.footer-status { font-size: 13.5px; margin-top: 0; }
.footer-url { font-size: 17px; }
.footer-handle { font-size: 14px; }
.device-col {
  flex: 1;
  position: relative;
  display: flex;
  align-items: flex-start;
  justify-content: center;
  padding-top: 56px;
  padding-right: 14px;
}
.hero-phone-landscape {
  transform: rotate(-1.8deg);
}
</style>
</head>
<body>
  <div class="canvas">
    ${ambientSvg}
    <div class="noise-veil"></div>
    <div class="split">
      <div class="copy-col">
        <div class="top-meta">
          <div class="brand-lockup">
            ${nicheSvg}
            <div class="brand-titles">
              <span class="brand-ar">مِشْكَاة</span>
              <span class="brand-en">MISHKAAH</span>
            </div>
          </div>
          <div class="eyebrow">
            <span class="eyebrow-diamond"></span>
            <span>${kickerAr}</span>
          </div>
        </div>

        <main class="copy-main">
          <h1 class="headline">${headlineAr}</h1>
          ${sublineAr ? `<p class="subline">${sublineAr}</p>` : ''}
          ${
            metricAr
              ? `<div class="glass-pill metric-pill">
            <span class="glass-pill-dot"></span>
            <span class="glass-pill-ar">${metricAr}</span>
            ${metricEn ? `<span class="glass-pill-sep"></span><span class="glass-pill-en">${metricEn}</span>` : ''}
          </div>`
              : ''
          }
        </main>

        <footer class="copy-footer">
          <div class="footer-status">${footerNoteAr}</div>
          <div class="footer-link-block">
            <span class="footer-url">${footerUrl}</span>
            <span class="footer-sep"></span>
            <span class="footer-handle">@mishkaah_org</span>
          </div>
        </footer>
      </div>

      <div class="device-col">
        ${phoneHtml}
      </div>
    </div>
  </div>
</body>
</html>`;
}

function buildComparisonSplitHtml(post, spec, fontCss) {
  const { width, height, orientation } = spec;
  const isPortrait = orientation === 'portrait';
  const vc = post.visual_card || {};

  const primaryAsset = resolveScreenAsset(
    vc.screen_path || vc.screen_id || 'search',
    vc.screen_theme || 'dark'
  );
  const secCfg = vc.secondary_screen || {};
  const secondaryAsset = resolveScreenAsset(
    secCfg.path || `${vc.screen_id || 'search'}-${primaryAsset.theme === 'dark' ? 'light' : 'dark'}.webp`,
    secCfg.theme || (primaryAsset.theme === 'dark' ? 'light' : 'dark')
  );

  const primaryRawLabel = vc.primary_label || (primaryAsset.theme === 'dark' ? 'العربية · «الكرسي»' : 'Light');
  const secondaryRawLabel = secCfg.label || 'English · "Cave"';
  const primaryDir = /[\u0600-\u06FF]/.test(primaryRawLabel) ? 'rtl' : 'ltr';
  const secondaryDir = /[\u0600-\u06FF]/.test(secondaryRawLabel) ? 'rtl' : 'ltr';
  const primaryLabel = escapeHtml(primaryRawLabel);
  const secondaryLabel = escapeHtml(secondaryRawLabel);

  const kickerAr = escapeHtml(vc.kicker_ar || 'البحث الفوري');
  const kickerEn = escapeHtml(vc.kicker_en || 'INSTANT SEARCH');
  const headlineAr = escapeHtml(vc.headline_ar || post.id).replaceAll('\n', '<br />');
  const sublineAr = escapeHtml(vc.subline_ar || vc.body_ar || '');
  const metricAr = formatInlineDots(escapeHtml(vc.highlight_metric_ar || ''));
  const metricEn = formatInlineDots(escapeHtml(vc.highlight_metric_en || ''));
  const footerNoteAr = formatInlineDots(
    escapeHtml(vc.footer_note_ar || 'متاح الآن عبر الويب · الجوال في تجربة مغلقة')
  );
  const footerUrl = escapeHtml(vc.footer_url || 'web.mishkaah.org');

  const nicheSvg = buildNicheMarkSvg(isPortrait ? 54 : 46, `${post.id}-${orientation}`);
  const ambientSvg = buildAmbientArchSvg(width, height, 'comparison');

  if (isPortrait) {
    const backPhone = buildPhoneFrameHtml({
      asset: secondaryAsset,
      widthPx: 382,
      bezelPx: 9,
      outerRadiusPx: 50,
      compactStatus: true,
      extraClass: 'cmp-back',
      labelHtml: `<span dir="${secondaryDir}" class="pair-badge ${secondaryAsset.theme === 'light' ? 'pair-badge-light' : 'pair-badge-dark'}">${secondaryLabel}</span>`,
    });
    const frontPhone = buildPhoneFrameHtml({
      asset: primaryAsset,
      widthPx: 406,
      bezelPx: 9.5,
      outerRadiusPx: 52,
      compactStatus: false,
      extraClass: 'cmp-front',
      labelHtml: `<span dir="${primaryDir}" class="pair-badge ${primaryAsset.theme === 'light' ? 'pair-badge-light' : 'pair-badge-dark'}">${primaryLabel}</span>`,
    });

    return `<!DOCTYPE html>
<html lang="ar" dir="rtl">
<head>
<meta charset="utf-8" />
<style>
${getSharedCss(fontCss, width, height)}
.header-band {
  position: relative;
  z-index: 12;
  padding: 46px 64px 0;
  display: flex;
  flex-direction: column;
  align-items: center;
  text-align: center;
}
.top-meta {
  width: 100%;
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 30px;
}
.brand-ar { font-size: 26px; }
.brand-en { font-size: 10px; }
.eyebrow { font-size: 18px; }
.eyebrow-en { font-size: 12px; }
.headline {
  font-family: 'Amiri', serif;
  font-weight: 700;
  font-size: 70px;
  line-height: 1.40;
  color: #F8F5EE;
  max-width: 920px;
}
.subline {
  margin-top: 10px;
  font-family: 'Noto Sans Arabic', sans-serif;
  font-weight: 400;
  font-size: 22.5px;
  line-height: 1.5;
  color: #BEB8AC;
  max-width: 820px;
}
.cmp-stage {
  position: absolute;
  left: 0;
  right: 0;
  top: 468px;
  bottom: 0;
  z-index: 6;
}
.cmp-back {
  position: absolute !important;
  left: 96px;
  top: 48px;
  transform: rotate(-4.5deg);
  z-index: 6;
  opacity: 0.96;
}
.cmp-front {
  position: absolute !important;
  right: 92px;
  top: 0;
  transform: rotate(2.6deg);
  z-index: 9;
}
.cmp-front .phone-shell {
  box-shadow:
    0 0 0 1px rgba(240, 220, 172, 0.44),
    -34px 48px 88px rgba(0, 0, 0, 0.90),
    0 18px 46px rgba(0, 0, 0, 0.65),
    0 0 96px rgba(200, 169, 106, 0.16);
}
</style>
</head>
<body>
  <div class="canvas">
    ${ambientSvg}
    <div class="noise-veil"></div>
    <header class="header-band">
      <div class="top-meta">
        <div class="brand-lockup">
          ${nicheSvg}
          <div class="brand-titles">
            <span class="brand-ar">مِشْكَاة</span>
            <span class="brand-en">MISHKAAH</span>
          </div>
        </div>
        <div class="eyebrow">
          <span class="eyebrow-diamond"></span>
          <span>${kickerAr}</span>
          <span class="eyebrow-en">${kickerEn}</span>
        </div>
      </div>
      <h1 class="headline">${headlineAr}</h1>
      ${sublineAr ? `<p class="subline">${sublineAr}</p>` : ''}
    </header>

    <div class="cmp-stage">
      ${backPhone}
      ${frontPhone}
    </div>

    <footer class="frosted-footer">
      <div>
        <div class="footer-slogan">نَصٌّ مَصُون.. وَعِلْمٌ مَأْمُون</div>
        <div class="footer-status">${footerNoteAr}</div>
      </div>
      <div class="footer-link-block">
        <span class="footer-url">${footerUrl}</span>
        <span class="footer-sep"></span>
        <span class="footer-handle">@mishkaah_org</span>
      </div>
    </footer>
  </div>
</body>
</html>`;
  }

  // Landscape 1200x675 — copy right (~44%), overlapping phones left (~56%) with clean separation
  const backPhone = buildPhoneFrameHtml({
    asset: secondaryAsset,
    widthPx: 274,
    bezelPx: 7.5,
    outerRadiusPx: 40,
    compactStatus: true,
    extraClass: 'cmp-back-l',
    labelHtml: `<span dir="${secondaryDir}" class="pair-badge ${secondaryAsset.theme === 'light' ? 'pair-badge-light' : 'pair-badge-dark'}" style="font-size:12px;top:-36px;padding:5px 13px;">${secondaryLabel}</span>`,
  });
  const frontPhone = buildPhoneFrameHtml({
    asset: primaryAsset,
    widthPx: 288,
    bezelPx: 8,
    outerRadiusPx: 42,
    compactStatus: true,
    extraClass: 'cmp-front-l',
    labelHtml: `<span dir="${primaryDir}" class="pair-badge ${primaryAsset.theme === 'light' ? 'pair-badge-light' : 'pair-badge-dark'}" style="font-size:12px;top:-36px;padding:5px 13px;">${primaryLabel}</span>`,
  });

  return `<!DOCTYPE html>
<html lang="ar" dir="rtl">
<head>
<meta charset="utf-8" />
<style>
${getSharedCss(fontCss, width, height)}
.split {
  position: relative;
  z-index: 6;
  width: 100%;
  height: 100%;
  display: flex;
  flex-direction: row;
}
.copy-col {
  width: 536px;
  padding: 46px 52px 40px 12px;
  display: flex;
  flex-direction: column;
  justify-content: space-between;
}
.top-meta {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 14px;
}
.brand-ar { font-size: 24px; }
.brand-en { font-size: 9px; }
.eyebrow { font-size: 15px; }
.copy-main {
  margin: auto 0;
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 16px;
}
.headline {
  font-family: 'Amiri', serif;
  font-weight: 700;
  font-size: 52px;
  line-height: 1.38;
  color: #F8F5EE;
}
.subline {
  font-family: 'Noto Sans Arabic', sans-serif;
  font-weight: 400;
  font-size: 19.5px;
  line-height: 1.58;
  color: #C2BCB0;
  max-width: 450px;
}
.metric-pill {
  padding: 9px 20px;
  margin-top: 4px;
}
.glass-pill-ar { font-size: 15.5px; }
.glass-pill-en { font-size: 11.5px; }
.copy-footer {
  border-top: 1px solid rgba(229, 207, 160, 0.2);
  padding-top: 16px;
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 5px;
}
.footer-status { font-size: 13px; margin-top: 0; }
.footer-url { font-size: 17px; }
.footer-handle { font-size: 14px; }
.devices-col {
  position: relative;
  flex: 1;
}
.cmp-back-l {
  position: absolute !important;
  left: 34px;
  top: 114px;
  transform: rotate(-3.5deg);
  z-index: 6;
}
.cmp-front-l {
  position: absolute !important;
  left: 334px;
  top: 78px;
  transform: rotate(2deg);
  z-index: 9;
}
.cmp-front-l .phone-shell {
  box-shadow:
    0 0 0 1px rgba(240, 220, 172, 0.44),
    -26px 40px 72px rgba(0, 0, 0, 0.90),
    0 14px 32px rgba(0, 0, 0, 0.65),
    0 0 80px rgba(200, 169, 106, 0.14);
}
</style>
</head>
<body>
  <div class="canvas">
    ${ambientSvg}
    <div class="noise-veil"></div>
    <div class="split">
      <div class="copy-col">
        <div class="top-meta">
          <div class="brand-lockup">
            ${nicheSvg}
            <div class="brand-titles">
              <span class="brand-ar">مِشْكَاة</span>
              <span class="brand-en">MISHKAAH</span>
            </div>
          </div>
          <div class="eyebrow">
            <span class="eyebrow-diamond"></span>
            <span>${kickerAr}</span>
          </div>
        </div>

        <main class="copy-main">
          <h1 class="headline">${headlineAr}</h1>
          ${sublineAr ? `<p class="subline">${sublineAr}</p>` : ''}
          ${
            metricAr
              ? `<div class="glass-pill metric-pill">
            <span class="glass-pill-dot"></span>
            <span class="glass-pill-ar">${metricAr}</span>
            ${metricEn ? `<span class="glass-pill-sep"></span><span class="glass-pill-en">${metricEn}</span>` : ''}
          </div>`
              : ''
          }
        </main>

        <footer class="copy-footer">
          <div class="footer-link-block">
            <span class="footer-url">${footerUrl}</span>
            <span class="footer-sep"></span>
            <span class="footer-handle">@mishkaah_org</span>
          </div>
          <div class="footer-status">${footerNoteAr}</div>
        </footer>
      </div>

      <div class="devices-col">
        ${backPhone}
        ${frontPhone}
      </div>
    </div>
  </div>
</body>
</html>`;
}

function buildEditorialQuoteHtml(post, spec, fontCss) {
  const { width, height, orientation } = spec;
  const isPortrait = orientation === 'portrait';
  const vc = post.visual_card || {};

  const kickerAr = escapeHtml(vc.kicker_ar || 'عهد مِشْكَاة');
  const kickerEn = escapeHtml(vc.kicker_en || 'THE COVENANT');
  const headlineAr = escapeHtml(vc.headline_ar || post.id).replaceAll('\n', '<br />');
  const headlineEn = escapeHtml(vc.headline_en || '');
  const sublineAr = escapeHtml(vc.subline_ar || vc.body_ar || '');
  const footerNoteAr = formatInlineDots(
    escapeHtml(vc.footer_note_ar || 'اقرأ عهد الخصوصية كاملاً')
  );
  const footerUrl = escapeHtml(vc.footer_url || 'mishkaah.org/privacy');

  const rawPillars = Array.isArray(vc.pillars) && vc.pillars.length > 0 ? vc.pillars : null;
  const pillarsHtml = rawPillars
    ? `<div class="pillars">
      ${rawPillars
        .slice(0, 3)
        .map(
          (p, idx) => `<div class="pillar-row">
        <span class="pillar-num">${escapeHtml(p.num || String(idx + 1).padStart(2, '0'))}</span>
        <div class="pillar-copy">
          <div class="pillar-ar">${escapeHtml(p.ar || '')}</div>
          ${p.en ? `<div class="pillar-en">${escapeHtml(p.en)}</div>` : ''}
        </div>
      </div>`
        )
        .join('\n      ')}
    </div>`
    : sublineAr
      ? `<p class="editorial-sub">${sublineAr}</p>`
      : '';

  const nicheSvg = buildNicheMarkSvg(isPortrait ? 58 : 48, `${post.id}-${orientation}`);
  const ambientSvg = buildAmbientArchSvg(width, height, 'editorial');

  if (isPortrait) {
    return `<!DOCTYPE html>
<html lang="ar" dir="rtl">
<head>
<meta charset="utf-8" />
<style>
${getSharedCss(fontCss, width, height)}
.poster {
  position: relative;
  z-index: 6;
  width: 100%;
  height: 100%;
  padding: 74px 78px 66px;
  display: flex;
  flex-direction: column;
  justify-content: space-between;
}
.top-meta {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding-bottom: 28px;
  border-bottom: 1px solid rgba(229, 207, 160, 0.22);
}
.brand-ar { font-size: 28px; }
.brand-en { font-size: 10px; }
.eyebrow { font-size: 19px; }
.eyebrow-en { font-size: 12px; }
.main-block {
  margin: auto 0;
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  text-align: right;
  padding: 20px 0;
}
.quote-ornament {
  display: flex;
  align-items: center;
  gap: 14px;
  margin-bottom: 30px;
}
.orn-diamond {
  width: 10px;
  height: 10px;
  transform: rotate(45deg);
  background: linear-gradient(135deg, #F5E4B8, #B89655);
  box-shadow: 0 0 18px rgba(229, 207, 160, 0.45);
}
.orn-line {
  width: 84px;
  height: 1.5px;
  background: linear-gradient(90deg, rgba(229, 207, 160, 0), rgba(229, 207, 160, 0.72));
}
.headline {
  font-family: 'Amiri', serif;
  font-weight: 700;
  font-size: 82px;
  line-height: 1.38;
  color: #F8F5EE;
  max-width: 860px;
}
.headline-en {
  margin-top: 22px;
  font-family: 'Newsreader', serif;
  font-weight: 400;
  font-size: 29px;
  line-height: 1.35;
  color: #D4B575;
  direction: ltr;
  text-align: left;
  align-self: flex-start;
}
.gold-rule {
  width: 96px;
  height: 2px;
  background: linear-gradient(90deg, transparent, #E5CFA0);
  margin: 46px 0 38px;
}
.pillars {
  width: 100%;
  display: flex;
  flex-direction: column;
}
.pillar-row {
  display: flex;
  align-items: baseline;
  gap: 28px;
  padding: 24px 0;
  border-top: 1px solid rgba(229, 207, 160, 0.16);
}
.pillar-row:last-child {
  border-bottom: 1px solid rgba(229, 207, 160, 0.16);
}
.pillar-num {
  font-family: 'Newsreader', 'Inter', serif;
  font-weight: 500;
  font-size: 24px;
  color: #D4B575;
  letter-spacing: 0.04em;
  direction: ltr;
  flex-shrink: 0;
  width: 38px;
}
.pillar-copy {
  display: flex;
  flex-direction: column;
  gap: 6px;
}
.pillar-ar {
  font-family: 'Noto Sans Arabic', sans-serif;
  font-weight: 500;
  font-size: 26px;
  line-height: 1.5;
  color: #ECE7DC;
}
.pillar-en {
  font-family: 'Inter', sans-serif;
  font-weight: 400;
  font-size: 16px;
  color: #9C968A;
  direction: ltr;
  text-align: left;
}
.editorial-sub {
  font-family: 'Noto Sans Arabic', sans-serif;
  font-size: 29px;
  line-height: 1.72;
  color: #D4CEC2;
  max-width: 780px;
}
.poster-footer {
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
  padding-top: 26px;
  border-top: 1px solid rgba(229, 207, 160, 0.22);
}
.footer-slogan { font-size: 27px; }
.footer-status { font-size: 16px; }
.footer-url { font-size: 22px; }
.footer-handle { font-size: 17px; }
</style>
</head>
<body>
  <div class="canvas">
    ${ambientSvg}
    <div class="noise-veil"></div>
    <div class="poster">
      <header class="top-meta">
        <div class="brand-lockup">
          ${nicheSvg}
          <div class="brand-titles">
            <span class="brand-ar">مِشْكَاة</span>
            <span class="brand-en">MISHKAAH</span>
          </div>
        </div>
        <div class="eyebrow">
          <span class="eyebrow-diamond"></span>
          <span>${kickerAr}</span>
          <span class="eyebrow-en">${kickerEn}</span>
        </div>
      </header>

      <main class="main-block">
        <div class="quote-ornament" aria-hidden="true">
          <span class="orn-diamond"></span>
          <span class="orn-line"></span>
        </div>
        <h1 class="headline">${headlineAr}</h1>
        ${headlineEn ? `<p class="headline-en">${headlineEn}</p>` : ''}
        <div class="gold-rule"></div>
        ${pillarsHtml}
      </main>

      <footer class="poster-footer">
        <div>
          <div class="footer-slogan">نَصٌّ مَصُون.. وَعِلْمٌ مَأْمُون</div>
          <div class="footer-status">${footerNoteAr}</div>
        </div>
        <div class="footer-link-block">
          <span class="footer-url">${footerUrl}</span>
          <span class="footer-sep"></span>
          <span class="footer-handle">@mishkaah_org</span>
        </div>
      </footer>
    </div>
  </div>
</body>
</html>`;
  }

  // Landscape 1200x675 — Asymmetric gallery poster (monumental quote RIGHT, hairline + 3 pillars LEFT)
  return `<!DOCTYPE html>
<html lang="ar" dir="rtl">
<head>
<meta charset="utf-8" />
<style>
${getSharedCss(fontCss, width, height)}
.poster-l {
  position: relative;
  z-index: 6;
  width: 100%;
  height: 100%;
  padding: 52px 68px 46px;
  display: flex;
  flex-direction: column;
  justify-content: space-between;
}
.top-meta {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding-bottom: 18px;
  border-bottom: 1px solid rgba(229, 207, 160, 0.2);
}
.brand-ar { font-size: 25px; }
.brand-en { font-size: 9.5px; }
.eyebrow { font-size: 16px; }
.eyebrow-en { font-size: 11px; }
.grid {
  flex: 1;
  display: grid;
  grid-template-columns: 1.28fr 1fr;
  gap: 54px;
  align-items: center;
  padding: 16px 0;
}
.quote-col {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
}
.quote-ornament {
  display: flex;
  align-items: center;
  gap: 12px;
  margin-bottom: 24px;
}
.orn-diamond {
  width: 8px;
  height: 8px;
  transform: rotate(45deg);
  background: linear-gradient(135deg, #F5E4B8, #B89655);
  box-shadow: 0 0 14px rgba(229, 207, 160, 0.42);
}
.orn-line {
  width: 68px;
  height: 1.5px;
  background: linear-gradient(90deg, rgba(229, 207, 160, 0), rgba(229, 207, 160, 0.68));
}
.headline {
  font-family: 'Amiri', serif;
  font-weight: 700;
  font-size: 64px;
  line-height: 1.38;
  color: #F8F5EE;
}
.headline-en {
  margin-top: 16px;
  font-family: 'Newsreader', serif;
  font-size: 24px;
  color: #D4B575;
  direction: ltr;
  text-align: left;
  align-self: flex-start;
}
.pillars-col {
  border-right: 1px solid rgba(229, 207, 160, 0.22);
  padding-right: 40px;
}
.pillars {
  display: flex;
  flex-direction: column;
}
.pillar-row {
  display: flex;
  align-items: baseline;
  gap: 20px;
  padding: 20px 0;
  border-top: 1px solid rgba(229, 207, 160, 0.14);
}
.pillar-row:first-child { border-top: none; }
.pillar-num {
  font-family: 'Newsreader', 'Inter', serif;
  font-size: 20px;
  color: #D4B575;
  direction: ltr;
  flex-shrink: 0;
  width: 30px;
}
.pillar-copy { display: flex; flex-direction: column; gap: 4px; }
.pillar-ar {
  font-family: 'Noto Sans Arabic', sans-serif;
  font-weight: 500;
  font-size: 21px;
  line-height: 1.48;
  color: #ECE7DC;
}
.pillar-en {
  font-family: 'Inter', sans-serif;
  font-size: 13.5px;
  color: #9C968A;
  direction: ltr;
  text-align: left;
}
.editorial-sub {
  font-family: 'Noto Sans Arabic', sans-serif;
  font-size: 22px;
  line-height: 1.7;
  color: #D4CEC2;
}
.poster-footer {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding-top: 18px;
  border-top: 1px solid rgba(229, 207, 160, 0.2);
}
.footer-left-wrap {
  display: flex;
  align-items: center;
  gap: 18px;
}
.footer-slogan { font-size: 22px; }
.footer-status { font-size: 14px; margin-top: 0; }
.footer-url { font-size: 18px; }
.footer-handle { font-size: 15px; }
</style>
</head>
<body>
  <div class="canvas">
    ${ambientSvg}
    <div class="noise-veil"></div>
    <div class="poster-l">
      <header class="top-meta">
        <div class="brand-lockup">
          ${nicheSvg}
          <div class="brand-titles">
            <span class="brand-ar">مِشْكَاة</span>
            <span class="brand-en">MISHKAAH</span>
          </div>
        </div>
        <div class="eyebrow">
          <span class="eyebrow-diamond"></span>
          <span>${kickerAr}</span>
          <span class="eyebrow-en">${kickerEn}</span>
        </div>
      </header>

      <div class="grid">
        <div class="quote-col">
          <div class="quote-ornament" aria-hidden="true">
            <span class="orn-diamond"></span>
            <span class="orn-line"></span>
          </div>
          <h1 class="headline">${headlineAr}</h1>
          ${headlineEn ? `<p class="headline-en">${headlineEn}</p>` : ''}
        </div>
        <div class="pillars-col">
          ${pillarsHtml}
        </div>
      </div>

      <footer class="poster-footer">
        <div class="footer-left-wrap">
          <span class="footer-slogan">نَصٌّ مَصُون.. وَعِلْمٌ مَأْمُون</span>
          <span class="footer-status">${footerNoteAr}</span>
        </div>
        <div class="footer-link-block">
          <span class="footer-url">${footerUrl}</span>
          <span class="footer-sep"></span>
          <span class="footer-handle">@mishkaah_org</span>
        </div>
      </footer>
    </div>
  </div>
</body>
</html>`;
}

export function buildCardHtml(post, formatSpec) {
  const fontCss = buildFontFaceCss();
  const layout = post?.visual_card?.layout || 'device_hero';
  switch (layout) {
    case 'comparison_split':
      return buildComparisonSplitHtml(post, formatSpec, fontCss);
    case 'editorial_quote':
      return buildEditorialQuoteHtml(post, formatSpec, fontCss);
    case 'device_hero':
    default:
      return buildDeviceHeroHtml(post, formatSpec, fontCss);
  }
}

function findChromeBinary() {
  const candidates = [
    process.env.CHROME_PATH,
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    '/opt/homebrew/bin/chromium',
    '/usr/bin/google-chrome',
    '/usr/bin/chromium',
    '/usr/bin/chromium-browser',
  ].filter(Boolean);

  for (const bin of candidates) {
    if (existsSync(bin)) return bin;
  }
  throw new Error(
    'Headless Chrome/Chromium not found. Install Chrome or set CHROME_PATH=/path/to/chrome.'
  );
}

async function loadSharp() {
  if (existsSync(LANDING_SHARP_PATH)) {
    try {
      const mod = await import(pathToFileURL(LANDING_SHARP_PATH).href);
      return mod.default || mod;
    } catch {
      // Fall through
    }
  }
  try {
    const mod = await import('sharp');
    return mod.default || mod;
  } catch {
    return null;
  }
}

function findMagickBinary() {
  for (const bin of ['/opt/homebrew/bin/magick', '/usr/local/bin/magick', '/usr/bin/magick']) {
    if (existsSync(bin)) return bin;
  }
  return null;
}

async function renderCard(post, formatName, outPath, chromeBin, sharpLib, magickBin) {
  const spec = FORMATS[formatName];
  if (!spec) {
    throw new Error(`Unsupported format "${formatName}". Use 1080x1350, 1200x675, or both.`);
  }

  const workDir = mkdtempSync(join(tmpdir(), 'mishkaah-card-'));
  const htmlPath = join(workDir, 'card.html');
  const rawPngPath = join(workDir, 'raw.png');
  const userDataDir = join(workDir, 'chrome-profile');

  try {
    writeFileSync(htmlPath, buildCardHtml(post, spec), 'utf8');
    mkdirSync(dirname(outPath), { recursive: true });

    const scale = sharpLib || magickBin ? 2 : 1;
    execFileSync(
      chromeBin,
      [
        '--headless=new',
        '--disable-gpu',
        '--no-sandbox',
        '--disable-dev-shm-usage',
        '--hide-scrollbars',
        '--default-background-color=ff08080a',
        `--user-data-dir=${userDataDir}`,
        `--force-device-scale-factor=${scale}`,
        `--window-size=${spec.width},${spec.height}`,
        '--virtual-time-budget=3000',
        `--screenshot=${rawPngPath}`,
        pathToFileURL(htmlPath).href,
      ],
      { stdio: 'pipe', timeout: 35000 }
    );

    if (!existsSync(rawPngPath)) {
      throw new Error(`Chrome failed to produce screenshot at ${rawPngPath}`);
    }

    if (sharpLib) {
      await sharpLib(rawPngPath)
        .resize(spec.width, spec.height, { kernel: 'lanczos3', fit: 'cover' })
        .png({ compressionLevel: 9, adaptiveFiltering: true })
        .toFile(outPath);
    } else if (magickBin) {
      execFileSync(
        magickBin,
        [rawPngPath, '-filter', 'Lanczos', '-resize', `${spec.width}x${spec.height}!`, '-strip', outPath],
        { stdio: 'pipe' }
      );
    } else {
      writeFileSync(outPath, readFileSync(rawPngPath));
    }

    const layout = post?.visual_card?.layout || 'device_hero';
    const sizeKb = (statSync(outPath).size / 1024).toFixed(1);
    const engine = sharpLib ? 'sharp' : magickBin ? 'magick' : 'chrome-raw';
    process.stdout.write(
      `Rendered ${outPath} (${spec.width}x${spec.height}, layout=${layout}, ${sizeKb} KB, engine=${engine})\n`
    );
  } finally {
    rmSync(workDir, { recursive: true, force: true });
  }
}

function parseArgs(argv) {
  const args = {
    id: '',
    all: false,
    format: 'both',
    queue: DEFAULT_QUEUE_PATH,
    outDir: DEFAULT_OUT_DIR,
    out: '',
  };

  for (let i = 0; i < argv.length; i++) {
    const token = argv[i];
    const next = () => {
      i += 1;
      return argv[i] ?? '';
    };
    switch (token) {
      case '--id':
        args.id = next();
        break;
      case '--all':
        args.all = true;
        break;
      case '--format':
        args.format = next();
        break;
      case '--queue':
        args.queue = resolve(next());
        break;
      case '--out-dir':
        args.outDir = resolve(next());
        break;
      case '--out':
        args.out = resolve(next());
        break;
      default:
        break;
    }
  }
  return args;
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  const queueData = JSON.parse(readFileSync(args.queue, 'utf8'));
  const posts = Array.isArray(queueData.posts) ? queueData.posts : [];

  let targets = [];
  if (args.all) {
    targets = posts;
  } else if (args.id) {
    const match = posts.find((p) => p.id === args.id);
    if (!match) {
      throw new Error(`Post ID "${args.id}" not found in ${args.queue}`);
    }
    targets = [match];
  } else if (posts.length > 0) {
    targets = [posts[0]];
  } else {
    throw new Error(`No posts found in ${args.queue}`);
  }

  const formats = args.format === 'both' ? ['1080x1350', '1200x675'] : [args.format];
  if (args.out && (targets.length > 1 || formats.length > 1)) {
    throw new Error('--out can only be used when rendering a single post and single format.');
  }

  const chromeBin = findChromeBinary();
  const sharpLib = await loadSharp();
  const magickBin = findMagickBinary();

  for (const post of targets) {
    for (const fmt of formats) {
      const outPath = args.out || join(args.outDir, `${post.id}-${fmt}.png`);
      await renderCard(post, fmt, outPath, chromeBin, sharpLib, magickBin);
    }
  }
}

if (import.meta.url === pathToFileURL(process.argv[1] || '').href) {
  main().catch((err) => {
    process.stderr.write(`Error: ${err?.message ?? String(err)}\n`);
    process.exitCode = 1;
  });
}
