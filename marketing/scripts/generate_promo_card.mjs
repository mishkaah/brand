#!/usr/bin/env node
/**
 * Generates museum-grade dark Obsidian (#09090B) + Champagne Gold (#E5CFA0 -> #B89655)
 * Mishkaah promo cards directly from `content_queue.json`.
 *
 * Formats:
 *   - 1080x1350 (Telegram / Instagram 4:5 portrait)
 *   - 1200x675  (X / Twitter 16:9 landscape)
 *
 * Rendering pipeline:
 *   1. Embeds canonical NicheMark Bezier paths (verbatim from landing/src/components/NicheMark.astro)
 *      and bundled @fontsource WOFF2 fonts (Amiri, Noto Sans Arabic, Inter, Newsreader) for 100%
 *      offline HarfBuzz Arabic shaping.
 *   2. Captures 2x supersampled PNG via local headless Chrome/Chromium.
 *   3. Downsamples cleanly to exact target dimensions via `sharp` (from landing/node_modules)
 *      or `magick` fallback.
 *
 * Usage:
 *   node scripts/generate_promo_card.mjs --id hadith-riwayat-isnad --format 1080x1350
 *   node scripts/generate_promo_card.mjs --id hadith-riwayat-isnad --format both
 *   node scripts/generate_promo_card.mjs --all --format both
 */

import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);
const MARKETING_DIR = resolve(__dirname, '..');
const REPO_ROOT = resolve(MARKETING_DIR, '..', '..');
const DEFAULT_QUEUE_PATH = join(MARKETING_DIR, 'content_queue.json');
const DEFAULT_OUT_DIR = join(MARKETING_DIR, 'output');
const FONTSOURCE_DIR = join(REPO_ROOT, 'landing', 'node_modules', '@fontsource');
const LANDING_SHARP_PATH = join(REPO_ROOT, 'landing', 'node_modules', 'sharp', 'lib', 'index.js');

const FORMATS = {
  '1080x1350': { width: 1080, height: 1350, orientation: 'portrait' },
  '1200x675': { width: 1200, height: 675, orientation: 'landscape' },
};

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

function escapeHtml(str) {
  return String(str ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');
}

function buildFontFaceCss() {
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
  return rules.join('\n');
}

function buildNicheMarkSvg(sizePx, suffix = 'card') {
  const pathsHtml = CALLIGRAPHY_PATHS.map((d) => `<path d="${d}" />`).join('\n      ');
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" width="${sizePx}" height="${sizePx}" aria-hidden="true">
  <defs>
    <clipPath id="nicheClip-${suffix}">
      <path d="${ARCH_PATH}" />
    </clipPath>
    <linearGradient id="nicheBg-${suffix}" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="#1A191E" />
      <stop offset="100%" stop-color="#0B0B0E" />
    </linearGradient>
    <linearGradient id="nicheRim-${suffix}" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="#E5CFA0" stop-opacity="0.72" />
      <stop offset="100%" stop-color="#8C6E36" stop-opacity="0.32" />
    </linearGradient>
    <linearGradient id="nicheMark-${suffix}" gradientUnits="userSpaceOnUse" x1="260" y1="340" x2="760" y2="680">
      <stop offset="0%" stop-color="#F0DCAC" />
      <stop offset="100%" stop-color="#B89655" />
    </linearGradient>
    <radialGradient id="nicheGlow-${suffix}" cx="50%" cy="35%" r="55%">
      <stop offset="0%" stop-color="#C8A96A" stop-opacity="0.22" />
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
  <path d="${ARCH_PATH}" fill="none" stroke="url(#nicheRim-${suffix})" stroke-width="6.5" />
</svg>`;
}

function buildArchBackdropSvg(width, height) {
  // Architectural hairline niche frame around the card interior
  const pad = Math.round(Math.min(width, height) * 0.042);
  const innerW = width - pad * 2;
  const innerH = height - pad * 2;
  const archR = Math.round(Math.min(innerW / 2, height * 0.34));
  const x0 = pad;
  const x1 = width - pad;
  const y0 = pad;
  const y1 = height - pad;
  const cornerR = 28;

  // Pointed-subtle arch top for portrait, gentle rounded architectural frame for landscape
  const framePath =
    height > width
      ? `M ${x0},${y0 + archR} A ${innerW / 2},${archR} 0 0 1 ${x1},${y0 + archR} L ${x1},${y1 - cornerR} Q ${x1},${y1} ${x1 - cornerR},${y1} L ${x0 + cornerR},${y1} Q ${x0},${y1} ${x0},${y1 - cornerR} Z`
      : `M ${x0 + cornerR},${y0} L ${x1 - cornerR},${y0} Q ${x1},${y0} ${x1},${y0 + cornerR} L ${x1},${y1 - cornerR} Q ${x1},${y1} ${x1 - cornerR},${y1} L ${x0 + cornerR},${y1} Q ${x0},${y1} ${x0},${y1 - cornerR} L ${x0},${y0 + cornerR} Q ${x0},${y0} ${x0 + cornerR},${y0} Z`;

  return `<svg class="arch-frame" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" width="${width}" height="${height}" aria-hidden="true">
  <defs>
    <linearGradient id="frameGrad" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="#E5CFA0" stop-opacity="0.34" />
      <stop offset="45%" stop-color="#C8A96A" stop-opacity="0.16" />
      <stop offset="100%" stop-color="#B89655" stop-opacity="0.22" />
    </linearGradient>
    <radialGradient id="topLampGlow" cx="50%" cy="${height > width ? '16%' : '0%'}" r="${height > width ? '58%' : '62%'}">
      <stop offset="0%" stop-color="#C8A96A" stop-opacity="0.15" />
      <stop offset="45%" stop-color="#C8A96A" stop-opacity="0.05" />
      <stop offset="100%" stop-color="#09090B" stop-opacity="0" />
    </radialGradient>
  </defs>
  <rect width="${width}" height="${height}" fill="url(#topLampGlow)" />
  <path d="${framePath}" fill="none" stroke="url(#frameGrad)" stroke-width="1.5" />
  <polygon points="${width / 2},${y0 - 7} ${width / 2 + 7},${y0} ${width / 2},${y0 + 7} ${width / 2 - 7},${y0}" fill="#E5CFA0" opacity="0.72" />
</svg>`;
}

function formatInlineDots(escapedText) {
  return escapedText.replaceAll(' · ', '<span class="inline-dot">•</span>');
}

function buildCardHtml(post, formatSpec) {
  const { width, height, orientation } = formatSpec;
  const isPortrait = orientation === 'portrait';
  const vc = post.visual_card || {};
  const fontCss = buildFontFaceCss();

  const headlineArHtml = escapeHtml(vc.headline_ar || post.id).replaceAll('\n', '<br />');
  const headlineEn = escapeHtml(vc.headline_en || '');
  const kickerAr = escapeHtml(vc.kicker_ar || 'مِشْكَاة');
  const kickerEn = escapeHtml(vc.kicker_en || 'MISHKAAH');
  const bodyAr = escapeHtml(vc.body_ar || '');
  const metricAr = formatInlineDots(escapeHtml(vc.highlight_metric_ar || ''));
  const metricEn = formatInlineDots(escapeHtml(vc.highlight_metric_en || ''));
  const footerNoteAr = formatInlineDots(
    escapeHtml(vc.footer_note_ar || 'نسخة الويب متاحة الآن · الجوال في تجربة مغلقة')
  );
  const footerUrl = escapeHtml(vc.footer_url || 'web.mishkaah.org');

  const nicheSvg = buildNicheMarkSvg(isPortrait ? 104 : 68, `${post.id}-${orientation}`);
  const archBackdrop = buildArchBackdropSvg(width, height);

  return `<!DOCTYPE html>
<html lang="ar" dir="rtl">
<head>
<meta charset="utf-8" />
<style>
${fontCss}
* { box-sizing: border-box; margin: 0; padding: 0; }
html, body {
  width: ${width}px;
  height: ${height}px;
  overflow: hidden;
  background: #09090B;
  color: #F4F1EA;
  -webkit-font-smoothing: antialiased;
  text-rendering: optimizeLegibility;
}
.canvas {
  position: relative;
  width: ${width}px;
  height: ${height}px;
  background:
    radial-gradient(ellipse 80% 50% at 50% 12%, rgba(200, 169, 106, 0.10), transparent 70%),
    linear-gradient(180deg, #0D0D10 0%, #09090B 52%, #070709 100%);
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  padding: ${isPortrait ? '96px 88px 78px' : '52px 72px 46px'};
}
.arch-frame {
  position: absolute;
  inset: 0;
  pointer-events: none;
  z-index: 1;
}
.content-layer {
  position: relative;
  z-index: 2;
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  height: 100%;
}
.top-bar {
  display: flex;
  flex-direction: ${isPortrait ? 'column' : 'row'};
  align-items: ${isPortrait ? 'center' : 'center'};
  justify-content: ${isPortrait ? 'center' : 'space-between'};
  gap: ${isPortrait ? '22px' : '24px'};
  padding-top: ${isPortrait ? '12px' : '0'};
}
.brand-lockup {
  display: flex;
  flex-direction: ${isPortrait ? 'column' : 'row'};
  align-items: center;
  gap: ${isPortrait ? '16px' : '16px'};
}
.brand-titles {
  display: flex;
  flex-direction: column;
  align-items: ${isPortrait ? 'center' : 'flex-start'};
  gap: 8px;
}
.brand-ar {
  font-family: 'Amiri', serif;
  font-weight: 700;
  font-size: ${isPortrait ? '34px' : '28px'};
  line-height: 1.4;
  color: #E5CFA0;
}
.inline-dot {
  display: inline-block;
  margin: 0 11px;
  color: #C8A96A;
  opacity: 0.72;
  font-size: 0.85em;
  vertical-align: middle;
}
.brand-en {
  font-family: 'Inter', sans-serif;
  font-weight: 500;
  font-size: ${isPortrait ? '13px' : '12px'};
  letter-spacing: 0.24em;
  color: rgba(229, 207, 160, 0.7);
  direction: ltr;
}
.kicker-pill {
  display: inline-flex;
  align-items: center;
  gap: 12px;
  padding: ${isPortrait ? '10px 26px' : '8px 20px'};
  border-radius: 999px;
  background: rgba(200, 169, 106, 0.09);
  border: 1px solid rgba(200, 169, 106, 0.28);
  color: #E5CFA0;
  font-family: 'Noto Sans Arabic', sans-serif;
  font-weight: 600;
  font-size: ${isPortrait ? '20px' : '16px'};
  line-height: 1.4;
}
.kicker-dot {
  width: 6px;
  height: 6px;
  transform: rotate(45deg);
  background: #C8A96A;
  flex-shrink: 0;
}
.kicker-en {
  font-family: 'Inter', sans-serif;
  font-weight: 500;
  font-size: ${isPortrait ? '14px' : '12px'};
  letter-spacing: 0.14em;
  color: rgba(229, 207, 160, 0.78);
  direction: ltr;
}
.hero {
  display: flex;
  flex-direction: column;
  align-items: ${isPortrait ? 'center' : 'flex-start'};
  text-align: ${isPortrait ? 'center' : 'right'};
  gap: ${isPortrait ? '26px' : '16px'};
  margin: auto 0;
  padding: ${isPortrait ? '12px 6px' : '8px 0'};
}
.headline-ar {
  font-family: 'Amiri', serif;
  font-weight: 700;
  font-size: ${isPortrait ? '64px' : '46px'};
  line-height: ${isPortrait ? '1.46' : '1.42'};
  color: #F4F1EA;
  max-width: ${isPortrait ? '880px' : '1020px'};
}
.headline-en {
  font-family: 'Newsreader', 'Inter', serif;
  font-weight: 400;
  font-size: ${isPortrait ? '24px' : '20px'};
  line-height: 1.4;
  color: #C8A96A;
  direction: ltr;
  letter-spacing: 0.01em;
}
.divider {
  display: flex;
  align-items: center;
  justify-content: ${isPortrait ? 'center' : 'flex-start'};
  gap: 16px;
  width: ${isPortrait ? '300px' : '240px'};
  margin: ${isPortrait ? '6px 0' : '2px 0'};
}
.divider-line {
  flex: 1;
  height: 1px;
  background: linear-gradient(90deg, rgba(200, 169, 106, 0), rgba(200, 169, 106, 0.5), rgba(200, 169, 106, 0));
}
.divider-diamond {
  width: 8px;
  height: 8px;
  transform: rotate(45deg);
  background: #E5CFA0;
  flex-shrink: 0;
}
.body-ar {
  font-family: 'Noto Sans Arabic', sans-serif;
  font-weight: 400;
  font-size: ${isPortrait ? '28px' : '22px'};
  line-height: ${isPortrait ? '1.85' : '1.72'};
  color: #D6D2C9;
  max-width: ${isPortrait ? '840px' : '960px'};
}
.metric-box {
  margin-top: ${isPortrait ? '14px' : '8px'};
  display: inline-flex;
  flex-direction: ${isPortrait ? 'column' : 'row'};
  align-items: center;
  gap: ${isPortrait ? '8px' : '18px'};
  padding: ${isPortrait ? '22px 38px' : '14px 26px'};
  border-radius: 18px;
  background: linear-gradient(180deg, rgba(22, 22, 27, 0.94), rgba(14, 14, 18, 0.96));
  border: 1px solid rgba(200, 169, 106, 0.30);
  box-shadow: 0 12px 34px rgba(0, 0, 0, 0.45);
}
.metric-ar {
  font-family: 'Noto Sans Arabic', sans-serif;
  font-weight: 600;
  font-size: ${isPortrait ? '24px' : '19px'};
  line-height: 1.5;
  color: #F0DCAC;
}
.metric-sep {
  display: ${isPortrait ? 'none' : 'inline-block'};
  width: 1px;
  height: 20px;
  background: rgba(200, 169, 106, 0.28);
}
.metric-en {
  font-family: 'Inter', sans-serif;
  font-weight: 400;
  font-size: ${isPortrait ? '17px' : '15px'};
  color: #A6A198;
  direction: ltr;
  letter-spacing: 0.015em;
}
.footer {
  border-top: 1px solid rgba(200, 169, 106, 0.20);
  padding-top: ${isPortrait ? '26px' : '18px'};
  display: flex;
  flex-direction: row;
  align-items: flex-end;
  justify-content: space-between;
  gap: 24px;
}
.footer-right {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 4px;
}
.slogan-ar {
  font-family: 'Amiri', serif;
  font-weight: 700;
  font-size: ${isPortrait ? '26px' : '22px'};
  line-height: 1.35;
  color: #E5CFA0;
}
.status-note {
  font-family: 'Noto Sans Arabic', sans-serif;
  font-weight: 400;
  font-size: ${isPortrait ? '17px' : '14px'};
  color: #938E84;
}
.footer-left {
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  gap: 4px;
  direction: ltr;
}
.footer-url {
  font-family: 'Inter', sans-serif;
  font-weight: 600;
  font-size: ${isPortrait ? '22px' : '18px'};
  color: #F4F1EA;
  letter-spacing: 0.01em;
}
.footer-handle {
  font-family: 'Inter', sans-serif;
  font-weight: 500;
  font-size: ${isPortrait ? '17px' : '14px'};
  color: #C8A96A;
}
</style>
</head>
<body>
  <div class="canvas">
    ${archBackdrop}
    <div class="content-layer">
      <header class="top-bar">
        <div class="brand-lockup">
          ${nicheSvg}
          ${
            isPortrait
              ? ''
              : `<div class="brand-titles"><div class="brand-ar">مِشْكَاة</div><div class="brand-en">MISHKAAH</div></div>`
          }
        </div>
        <div class="kicker-pill">
          <span>${kickerAr}</span>
          <span class="kicker-dot"></span>
          <span class="kicker-en">${kickerEn}</span>
        </div>
      </header>

      <main class="hero">
        <h1 class="headline-ar">${headlineArHtml}</h1>
        ${headlineEn ? `<p class="headline-en">${headlineEn}</p>` : ''}
        <div class="divider">
          <span class="divider-line"></span>
          <span class="divider-diamond"></span>
          <span class="divider-line"></span>
        </div>
        <p class="body-ar">${bodyAr}</p>
        ${
          metricAr
            ? `<div class="metric-box">
          <span class="metric-ar">${metricAr}</span>
          ${metricEn ? `<span class="metric-sep"></span><span class="metric-en">${metricEn}</span>` : ''}
        </div>`
            : ''
        }
      </main>

      <footer class="footer">
        <div class="footer-right">
          <div class="slogan-ar">نَصٌّ مَصُون.. وَعِلْمٌ مَأْمُون</div>
          <div class="status-note">${footerNoteAr}</div>
        </div>
        <div class="footer-left">
          <div class="footer-url">${footerUrl}</div>
          <div class="footer-handle">@mishkaah_org</div>
        </div>
      </footer>
    </div>
  </div>
</body>
</html>`;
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
      // Fall through to standard resolution or magick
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
        '--default-background-color=ff09090b',
        `--user-data-dir=${userDataDir}`,
        `--force-device-scale-factor=${scale}`,
        `--window-size=${spec.width},${spec.height}`,
        '--virtual-time-budget=2500',
        `--screenshot=${rawPngPath}`,
        pathToFileURL(htmlPath).href,
      ],
      { stdio: 'pipe', timeout: 30000 }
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

    const sizeKb = (statSync(outPath).size / 1024).toFixed(1);
    const engine = sharpLib ? 'sharp' : magickBin ? 'magick' : 'chrome-raw';
    process.stdout.write(`Rendered ${outPath} (${spec.width}x${spec.height}, ${sizeKb} KB, engine=${engine})\n`);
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
