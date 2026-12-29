#!/usr/bin/env node
/**
 * Live Interactive App Demo Reel Engine for Mishkaah (1080x1920 MP4).
 *
 * Brand System v2.4 invariants enforced in every Reel:
 *   - Canonical updated slogan only:
 *       AR: مِسَاحَتُكَ لِلعُلُومِ الإِسْلَامِيَّةِ المَوْثُوقَة
 *       EN: Your home for trusted Islamic knowledge
 *   - Standalone Arch Niche Emblem only (loaded verbatim from
 *     brand/logos/niche-emblem-dark.svg). Zero inner circle, zero duplicate wordmark.
 *   - Strict monolingual UI chrome (--lang ar OR --lang en). Only web.mishkaah.org,
 *     @mishkaah_org, emblem calligraphy, and real in-app content may differ.
 *   - Reels/Shorts safe zones: top >= 180px, bottom >= 320px, sides >= 96px.
 *   - Zero double status bar: sleek Dynamic Island top bezel ONLY above the live app.
 *
 * Pipeline:
 *   1. _record_live_demo.py (Python 3.14 Playwright) captures native 786x1704 Retina
 *      live interactions from https://web.mishkaah.org + cue_points.json.
 *   2. Node renders deterministic Opening Hook (2.8s), Closing Brand Sting (3.0s),
 *      beveled Obsidian/Titanium phone frame RGBA overlays (light & dark Dynamic Island
 *      bezel variants), obsidian studio background, and crisp per-cue callout PNGs.
 *   3. FFmpeg composites everything cleanly with exact cue timings, animated gold
 *      progress bar, smooth xfade transitions, H.264 yuv420p -crf 17 +faststart,
 *      48kHz stereo AAC, plus an 8-frame QA contact sheet PNG with safe-zone guides.
 *
 * Usage:
 *   node /Users/elkattan/Developer/personal/mishkaah/brand/marketing/scripts/generate_live_reel.mjs \
 *     --scenario live-search-mastery --lang ar
 *   node /Users/elkattan/Developer/personal/mishkaah/brand/marketing/scripts/generate_live_reel.mjs \
 *     --scenario all --lang ar
 */

import { spawn } from 'node:child_process';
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
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);
const MARKETING_DIR = resolve(__dirname, '..');
const BRAND_ROOT = resolve(MARKETING_DIR, '..');
const MISHKAAH_ROOT = resolve(BRAND_ROOT, '..');
const DEFAULT_OUT_DIR = join(MARKETING_DIR, 'output', 'reels');
const RECORD_SCRIPT = join(__dirname, '_record_live_demo.py');
const EMBLEM_SVG_PATH = join(BRAND_ROOT, 'logos', 'niche-emblem-dark.svg');
const SLOGANS_PATH = join(BRAND_ROOT, 'tokens', 'slogans.json');
const FONTSOURCE_DIR = join(MISHKAAH_ROOT, 'landing', 'node_modules', '@fontsource');

const VIDEO_W = 1080;
const VIDEO_H = 1920;
const HOOK_DUR = 2.8;
const STING_DUR = 3.0;
const XFADE_DUR = 0.35;

// Exact phone geometry strictly inside Reels/Shorts safe zones (top>=180, bottom<=1600, sides>=96)
const PHONE_SHELL_X = 287;
const PHONE_SHELL_Y = 436;
const PHONE_SHELL_W = 506;
const PHONE_SHELL_H = 1118; // 10 + 44 + 1054 + 10
const SCREEN_X = PHONE_SHELL_X + 10; // 297
const SCREEN_Y = PHONE_SHELL_Y + 10; // 446
const SCREEN_W = 486;
const ISLAND_H = 44;
const APP_X = SCREEN_X; // 297
const APP_Y = SCREEN_Y + ISLAND_H; // 490
const APP_W = 486;
const APP_H = 1054; // 486/1054 = 0.46110 vs 393/852 = 0.46127 (99.96% exact!)

const FORBIDDEN_PHRASES = [
  'نَصٌّ مَصُون',
  'نص مصون',
  'وَعِلْمٌ مَأْمُون',
  'وعلم مأمون',
  'Preserved Text. Trusted Knowledge.',
  'Wave 1',
  'wave 1',
  'تصميم سكينة',
  'متابعة هادئة',
];

const AVAILABILITY_NOTE = {
  ar: 'نسخة الويب متاحة الآن · الجوال في تجربة مغلقة',
  en: 'Live on Web · Mobile in closed preview',
};

const SCENARIO_META = {
  'live-search-mastery': {
    ar: {
      kicker: 'البحث الفوري الموحّد',
      hook: 'اكتب ما في خاطرك..\nتصل للمصدر فوراً',
      subhook: 'تجربة حيّة من داخل مِشْكَاة.. من النصوص الموثّقة وحدها',
    },
    en: {
      kicker: 'Unified Instant Search',
      hook: 'Type how you remember it.\nLand on the source.',
      subhook: 'Live walkthrough inside Mishkaah — verified texts only.',
    },
  },
  'live-mushaf-customization': {
    ar: {
      kicker: 'المصحف والتفسير',
      hook: 'مصحفك على مقاس عينك..\nوالتفسير تحت الآية',
      subhook: 'تخصيص حيّ للخط وفواصل الآيات والوضع الليلي',
    },
    en: {
      kicker: 'Built-in Mushaf',
      hook: 'Tailor every verse.\nStudy without leaving.',
      subhook: 'Live script sizing, verse markers, tafsir & night mode.',
    },
  },
  'live-khatma-hifz-contexts': {
    ar: {
      kicker: 'الختمات والحفظ',
      hook: 'ختمتك وحفظك وحلقتك..\nفي مساراتٍ مستقلّة',
      subhook: 'متابعة مرنة تراعي يومك المزدحم دون انقطاع',
    },
    en: {
      kicker: 'Khatma & Hifz Hub',
      hook: 'Your Khatma, your Hifz,\nyour circle — separate.',
      subhook: 'Gentle pacing built for real life and steady habits.',
    },
  },
  'live-hadith-library-isnad': {
    ar: {
      kicker: 'الحديث والمكتبة',
      hook: 'الحديث بكلّ رواياته..\nومكتبتك في رفٍّ واحد',
      subhook: 'عرض حيّ لتوسيع الروايات وتصنيفات المكتبة الشرعية',
    },
    en: {
      kicker: 'Hadith & Library',
      hook: 'Every narration linked.\nYour whole shelf calm.',
      subhook: 'Live walkthrough of parallel chains & curated books.',
    },
  },
  'live-adhkar-daily-ritual': {
    ar: {
      kicker: 'الأذكار اليومية',
      hook: 'أذكار يومك كلها..\nبخطّ مصحفك وعدّادها',
      subhook: '٢١ باباً موثّقاً من حصن المسلم بلا إعلانات',
    },
    en: {
      kicker: 'Daily Adhkar',
      hook: 'Daily Adhkar in your\nexact Mushaf script.',
      subhook: '21 verified chapters with calm tap counters, ad-free.',
    },
  },
};

function escapeHtml(str) {
  return String(str ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');
}

function assertNoForbiddenPhrases(obj, context) {
  const blob = JSON.stringify(obj);
  for (const phrase of FORBIDDEN_PHRASES) {
    if (blob.includes(phrase)) {
      throw new Error(`Forbidden legacy/banned phrase "${phrase}" detected in ${context}`);
    }
  }
}

function findBinary(candidates, label) {
  for (const bin of candidates) {
    if (bin && existsSync(bin)) return bin;
  }
  throw new Error(`${label} not found. Checked: ${candidates.filter(Boolean).join(', ')}`);
}

function loadCanonicalSlogans() {
  if (!existsSync(SLOGANS_PATH)) {
    throw new Error(`Slogans token file missing: ${SLOGANS_PATH}`);
  }
  const data = JSON.parse(readFileSync(SLOGANS_PATH, 'utf8'));
  const slogans = { ar: data?.master?.ar, en: data?.master?.en };
  if (!slogans.ar || !slogans.en) {
    throw new Error(`Invalid master slogans in ${SLOGANS_PATH}`);
  }
  assertNoForbiddenPhrases(slogans, 'slogans.json');
  return slogans;
}

function loadCanonicalEmblemSvgData() {
  if (!existsSync(EMBLEM_SVG_PATH)) {
    throw new Error(`Canonical emblem SVG not found: ${EMBLEM_SVG_PATH}`);
  }
  const raw = readFileSync(EMBLEM_SVG_PATH, 'utf8');
  if (/<circle\b/i.test(raw)) {
    throw new Error(`Unexpected <circle> element found in ${EMBLEM_SVG_PATH}`);
  }
  const clipMatch = raw.match(/<clipPath[^>]*>\s*<path\s+d="([^"]+)"/i);
  const archPath = clipMatch
    ? clipMatch[1]
    : 'M 8,256 A 248,248 0 0 1 504,256 L 504,376 A 128,128 0 0 1 376,504 L 136,504 A 128,128 0 0 1 8,376 Z';
  const gMatch = raw.match(/<g\s+transform="([^"]+)"[^>]*>([\s\S]*?)<\/g>/i);
  if (!gMatch) {
    throw new Error(`Could not extract calligraphy <g> group from ${EMBLEM_SVG_PATH}`);
  }
  const calligraphyTransform = gMatch[1];
  const calligraphyPaths = [...gMatch[2].matchAll(/<path\s+d="([^"]+)"\s*\/>/gi)].map((m) => m[1]);
  if (calligraphyPaths.length < 5) {
    throw new Error(`Unexpected calligraphy path count (${calligraphyPaths.length}) in ${EMBLEM_SVG_PATH}`);
  }
  return { archPath, calligraphyTransform, calligraphyPaths };
}

function buildEmblemSvg(emblem, sizePx, idSuffix) {
  const pathsHtml = emblem.calligraphyPaths.map((d) => `<path d="${d}" />`).join('\n      ');
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" width="${sizePx}" height="${sizePx}" aria-hidden="true">
  <defs>
    <clipPath id="archClip-${idSuffix}"><path d="${emblem.archPath}" /></clipPath>
    <linearGradient id="nicheBg-${idSuffix}" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="#262016" />
      <stop offset="100%" stop-color="#110F0C" />
    </linearGradient>
    <linearGradient id="archRim-${idSuffix}" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="#F1DEB2" stop-opacity="0.92" />
      <stop offset="52%" stop-color="#C8A96A" stop-opacity="0.58" />
      <stop offset="100%" stop-color="#8A6D38" stop-opacity="0.24" />
    </linearGradient>
    <linearGradient id="champagneGold-${idSuffix}" gradientUnits="userSpaceOnUse" x1="250" y1="330" x2="770" y2="690">
      <stop offset="0%" stop-color="#F6E5BB" />
      <stop offset="52%" stop-color="#DFC48A" />
      <stop offset="100%" stop-color="#B89655" />
    </linearGradient>
    <radialGradient id="lampGlow-${idSuffix}" cx="50%" cy="35%" r="56%">
      <stop offset="0%" stop-color="#DFC48A" stop-opacity="0.30" />
      <stop offset="55%" stop-color="#C8A96A" stop-opacity="0.08" />
      <stop offset="100%" stop-color="#C8A96A" stop-opacity="0" />
    </radialGradient>
  </defs>
  <g clip-path="url(#archClip-${idSuffix})">
    <path d="${emblem.archPath}" fill="url(#nicheBg-${idSuffix})" />
    <path d="${emblem.archPath}" fill="url(#lampGlow-${idSuffix})" />
    <g transform="${emblem.calligraphyTransform}" fill="url(#champagneGold-${idSuffix})" fill-rule="nonzero">
      ${pathsHtml}
    </g>
  </g>
  <path d="${emblem.archPath}" fill="none" stroke="url(#archRim-${idSuffix})" stroke-width="8.5" />
</svg>`;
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
    { family: 'Inter', weight: 700, file: join(FONTSOURCE_DIR, 'inter/files/inter-latin-700-normal.woff2') },
    { family: 'Newsreader', weight: 400, file: join(FONTSOURCE_DIR, 'newsreader/files/newsreader-latin-400-normal.woff2') },
    { family: 'Newsreader', weight: 500, file: join(FONTSOURCE_DIR, 'newsreader/files/newsreader-latin-500-normal.woff2') },
  ];
  return specs
    .map((spec) => {
      if (!existsSync(spec.file)) throw new Error(`Missing font: ${spec.file}`);
      const b64 = readFileSync(spec.file).toString('base64');
      return `@font-face { font-family: '${spec.family}'; font-style: normal; font-weight: ${spec.weight}; font-display: block; src: url(data:font/woff2;base64,${b64}) format('woff2'); }`;
    })
    .join('\n');
}

function buildHookHtml({ lang, meta, emblem, fontCss }) {
  const isAr = lang === 'ar';
  const fontDisplay = isAr ? "'Amiri', serif" : "'Newsreader', Georgia, serif";
  const fontBody = isAr ? "'Noto Sans Arabic', sans-serif" : "'Inter', sans-serif";
  const emblemSvg = buildEmblemSvg(emblem, 184, 'hook');
  const hookHtml = escapeHtml(meta.hook).replaceAll('\n', '<br />');
  return `<!DOCTYPE html>
<html lang="${lang}" dir="${isAr ? 'rtl' : 'ltr'}">
<head><meta charset="utf-8" /><style>
${fontCss}
* { box-sizing: border-box; margin: 0; padding: 0; }
html, body { width: ${VIDEO_W}px; height: ${VIDEO_H}px; overflow: hidden; background: #09090B; -webkit-font-smoothing: antialiased; }
.stage {
  position: relative; width: ${VIDEO_W}px; height: ${VIDEO_H}px; overflow: hidden;
  background: radial-gradient(110% 70% at 50% 44%, #151218 0%, #09090B 62%, #060608 100%);
  font-family: ${fontBody}; color: #F6F2EA;
  display: flex; flex-direction: column; align-items: center; justify-content: center;
  padding: 196px 96px 340px; text-align: center;
}
.glow {
  position: absolute; left: 50%; top: 50%; width: 1120px; height: 1120px; margin: -560px 0 0 -560px; border-radius: 999px;
  background: radial-gradient(circle, rgba(223,196,138,0.24) 0%, rgba(200,169,106,0.10) 34%, rgba(9,9,11,0) 72%);
  will-change: transform, opacity;
}
.arch-svg {
  position: absolute; left: 50%; top: 50%; width: 920px; height: 1240px; margin: -620px 0 0 -460px; pointer-events: none;
}
.emb { position: relative; width: 210px; height: 210px; display: flex; align-items: center; justify-content: center; margin-bottom: 52px; }
.emb-halo { position: absolute; inset: -72px; border-radius: 999px; background: radial-gradient(circle, rgba(241,222,178,0.32) 0%, rgba(200,169,106,0.10) 44%, rgba(9,9,11,0) 72%); }
.emb svg { position: relative; filter: drop-shadow(0 24px 56px rgba(0,0,0,0.72)) drop-shadow(0 0 42px rgba(200,169,106,0.24)); }
.kicker {
  display: inline-flex; align-items: center; gap: 12px; font-size: ${isAr ? '25px' : '20px'}; font-weight: 600;
  letter-spacing: ${isAr ? '0' : '0.18em'}; text-transform: ${isAr ? 'none' : 'uppercase'}; color: #E5CFA0; margin-bottom: 24px;
}
.diamond { width: 8px; height: 8px; transform: rotate(45deg); background: linear-gradient(135deg, #F6E5BB, #B89655); box-shadow: 0 0 14px rgba(223,196,138,0.7); }
.hook {
  font-family: ${fontDisplay}; font-weight: ${isAr ? '700' : '500'}; font-size: ${isAr ? '70px' : '62px'};
  line-height: ${isAr ? '1.48' : '1.14'}; color: #FAF7F0; max-width: 880px; text-shadow: 0 16px 46px rgba(0,0,0,0.56);
}
.sub { margin-top: 30px; font-size: ${isAr ? '28px' : '24px'}; line-height: 1.56; color: #C7C0B3; max-width: 780px; }
</style></head>
<body><div class="stage">
  <div class="glow" id="glow"></div>
  <svg class="arch-svg" id="arch" viewBox="0 0 920 1240"><defs><linearGradient id="ag" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#F1DEB2" stop-opacity="0.34"/><stop offset="55%" stop-color="#C8A96A" stop-opacity="0.12"/><stop offset="100%" stop-color="#8A6D38" stop-opacity="0"/></linearGradient></defs>
    <path d="M 80,500 A 380,380 0 0 1 840,500 L 840,930 A 210,210 0 0 1 630,1140 L 290,1140 A 210,210 0 0 1 80,930 Z" fill="none" stroke="url(#ag)" stroke-width="1.5"/>
    <path d="M 118,505 A 342,342 0 0 1 802,505 L 802,916 A 178,178 0 0 1 624,1094 L 296,1094 A 178,178 0 0 1 118,916 Z" fill="none" stroke="url(#ag)" stroke-width="0.9" stroke-opacity="0.55"/>
  </svg>
  <div class="emb" id="emb"><div class="emb-halo"></div>${emblemSvg}</div>
  <div class="kicker" id="kicker"><span class="diamond"></span><span>${escapeHtml(meta.kicker)}</span></div>
  <h1 class="hook" id="hook">${hookHtml}</h1>
  <p class="sub" id="sub">${escapeHtml(meta.subhook)}</p>
</div>
<script>
const D = ${HOOK_DUR};
const clamp = (v,a=0,b=1)=>Math.max(a,Math.min(b,v));
const seg = (t,a,b)=>clamp((t-a)/Math.max(0.001,b-a));
const eo5 = x => 1 - Math.pow(1 - x, 5);
const lerp = (a,b,p)=>a+(b-a)*p;
window.__setTime = (t) => {
  const g = eo5(seg(t, 0, 1.4));
  glow.style.transform = \`scale(\${(0.95 + Math.sin(t * 1.4) * 0.06).toFixed(4)})\`;
  glow.style.opacity = (0.72 + g * 0.25).toFixed(3);
  arch.style.opacity = (g * 0.65).toFixed(3);
  arch.style.transform = \`scale(\${lerp(0.92, 1.03, g).toFixed(4)})\`;
  const e = eo5(seg(t, 0.04, 0.95));
  emb.style.opacity = e.toFixed(3);
  emb.style.transform = \`translate3d(0,\${lerp(30,0,e).toFixed(1)}px,0) scale(\${lerp(0.86,1,e).toFixed(4)})\`;
  const k = eo5(seg(t, 0.22, 0.9));
  kicker.style.opacity = k.toFixed(3);
  kicker.style.transform = \`translate3d(0,\${lerp(22,0,k).toFixed(1)}px,0)\`;
  const h = eo5(seg(t, 0.36, 1.22));
  hook.style.opacity = h.toFixed(3);
  hook.style.transform = \`translate3d(0,\${lerp(34,0,h).toFixed(1)}px,0)\`;
  const s = eo5(seg(t, 0.62, 1.42));
  sub.style.opacity = s.toFixed(3);
  sub.style.transform = \`translate3d(0,\${lerp(24,0,s).toFixed(1)}px,0)\`;
};
window.__setTime(0);
</script></body></html>`;
}

function buildStingHtml({ lang, slogan, emblem, fontCss }) {
  const isAr = lang === 'ar';
  const fontDisplay = isAr ? "'Amiri', serif" : "'Newsreader', Georgia, serif";
  const fontBody = isAr ? "'Noto Sans Arabic', sans-serif" : "'Inter', sans-serif";
  const emblemSvg = buildEmblemSvg(emblem, 236, 'sting');
  const availability = AVAILABILITY_NOTE[lang];
  return `<!DOCTYPE html>
<html lang="${lang}" dir="${isAr ? 'rtl' : 'ltr'}">
<head><meta charset="utf-8" /><style>
${fontCss}
* { box-sizing: border-box; margin: 0; padding: 0; }
html, body { width: ${VIDEO_W}px; height: ${VIDEO_H}px; overflow: hidden; background: #09090B; -webkit-font-smoothing: antialiased; }
.stage {
  position: relative; width: ${VIDEO_W}px; height: ${VIDEO_H}px; overflow: hidden;
  background: radial-gradient(110% 70% at 50% 44%, #151218 0%, #09090B 62%, #060608 100%);
  font-family: ${fontBody}; color: #F6F2EA;
  display: flex; flex-direction: column; align-items: center; justify-content: center;
  padding: 200px 96px 330px; text-align: center;
}
.glow {
  position: absolute; left: 50%; top: 48%; width: 1120px; height: 1120px; margin: -560px 0 0 -560px; border-radius: 999px;
  background: radial-gradient(circle, rgba(241,222,178,0.28) 0%, rgba(200,169,106,0.12) 34%, rgba(9,9,11,0) 72%);
}
.arch-svg { position: absolute; left: 50%; top: 50%; width: 920px; height: 1240px; margin: -620px 0 0 -460px; pointer-events: none; }
.emb { position: relative; width: 268px; height: 268px; display: flex; align-items: center; justify-content: center; margin-bottom: 48px; }
.emb-halo { position: absolute; inset: -115px; border-radius: 999px; background: radial-gradient(circle, rgba(241,222,178,0.34) 0%, rgba(200,169,106,0.14) 36%, rgba(9,9,11,0) 74%); }
.emb svg { position: relative; filter: drop-shadow(0 28px 66px rgba(0,0,0,0.78)) drop-shadow(0 0 54px rgba(200,169,106,0.28)); }
.slogan {
  font-family: ${fontDisplay}; font-weight: ${isAr ? '700' : '500'}; font-size: ${isAr ? '46px' : '42px'};
  line-height: ${isAr ? '1.55' : '1.24'}; color: #F8F4EC; max-width: 820px; text-shadow: 0 10px 34px rgba(0,0,0,0.52);
}
.rule {
  width: 220px; height: 1.5px; margin: 40px 0 36px;
  background: linear-gradient(90deg, rgba(200,169,106,0) 0%, rgba(241,222,178,0.78) 50%, rgba(200,169,106,0) 100%);
}
.links {
  display: inline-flex; align-items: center; gap: 20px; direction: ltr;
  padding: 16px 36px; border-radius: 999px;
  background: linear-gradient(135deg, rgba(28,25,21,0.88) 0%, rgba(12,12,15,0.94) 100%);
  border: 1px solid rgba(229,207,160,0.38);
  box-shadow: 0 18px 44px rgba(0,0,0,0.58), inset 0 1px 0 rgba(255,245,220,0.22);
}
.url { font-family: 'Inter', sans-serif; font-size: 28px; font-weight: 600; color: #FAF7F0; }
.sep { width: 6px; height: 6px; transform: rotate(45deg); background: #DFC48A; }
.handle { font-family: 'Inter', sans-serif; font-size: 24px; font-weight: 500; color: #E5CFA0; }
.avail { margin-top: 26px; font-size: ${isAr ? '23px' : '20px'}; color: #C8C0B2; }
</style></head>
<body><div class="stage">
  <div class="glow" id="glow"></div>
  <svg class="arch-svg" id="arch" viewBox="0 0 920 1240"><defs><linearGradient id="ag2" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#F1DEB2" stop-opacity="0.34"/><stop offset="55%" stop-color="#C8A96A" stop-opacity="0.12"/><stop offset="100%" stop-color="#8A6D38" stop-opacity="0"/></linearGradient></defs>
    <path d="M 80,500 A 380,380 0 0 1 840,500 L 840,930 A 210,210 0 0 1 630,1140 L 290,1140 A 210,210 0 0 1 80,930 Z" fill="none" stroke="url(#ag2)" stroke-width="1.5"/>
  </svg>
  <div class="emb" id="emb"><div class="emb-halo"></div>${emblemSvg}</div>
  <p class="slogan" id="slog">${escapeHtml(slogan)}</p>
  <div class="rule" id="rule"></div>
  <div class="links" id="links"><span class="url">web.mishkaah.org</span><span class="sep"></span><span class="handle">@mishkaah_org</span></div>
  <p class="avail" id="avail">${escapeHtml(availability)}</p>
</div>
<script>
const clamp = (v,a=0,b=1)=>Math.max(a,Math.min(b,v));
const seg = (t,a,b)=>clamp((t-a)/Math.max(0.001,b-a));
const eo5 = x => 1 - Math.pow(1 - x, 5);
const lerp = (a,b,p)=>a+(b-a)*p;
window.__setTime = (t) => {
  const e = eo5(seg(t, 0.0, 0.85));
  emb.style.opacity = e.toFixed(3);
  emb.style.transform = \`translate3d(0,\${lerp(28,0,e).toFixed(1)}px,0) scale(\${lerp(0.86,1,e).toFixed(4)})\`;
  arch.style.opacity = (0.78 * e).toFixed(3);
  arch.style.transform = \`scale(\${lerp(0.94,0.88,e).toFixed(4)})\`;
  const s = eo5(seg(t, 0.22, 1.0));
  slog.style.opacity = s.toFixed(3);
  slog.style.transform = \`translate3d(0,\${lerp(24,0,s).toFixed(1)}px,0)\`;
  const r = eo5(seg(t, 0.42, 1.05));
  rule.style.opacity = r.toFixed(3);
  rule.style.transform = \`scaleX(\${r.toFixed(4)})\`;
  const l = eo5(seg(t, 0.54, 1.2));
  links.style.opacity = l.toFixed(3);
  links.style.transform = \`translate3d(0,\${lerp(20,0,l).toFixed(1)}px,0)\`;
  const a = eo5(seg(t, 0.72, 1.35));
  avail.style.opacity = a.toFixed(3);
  avail.style.transform = \`translate3d(0,\${lerp(16,0,a).toFixed(1)}px,0)\`;
  glow.style.transform = \`scale(\${(0.96 + Math.sin(t * 1.6) * 0.05).toFixed(4)})\`;
};
window.__setTime(0);
</script></body></html>`;
}

function buildStageBgHtml(fontCss) {
  return `<!DOCTYPE html><html><head><meta charset="utf-8" /><style>
${fontCss}
* { box-sizing: border-box; margin: 0; padding: 0; }
html, body { width: ${VIDEO_W}px; height: ${VIDEO_H}px; overflow: hidden; background: #09090B; }
.stage {
  position: relative; width: ${VIDEO_W}px; height: ${VIDEO_H}px;
  background: radial-gradient(110% 70% at 50% 48%, #161319 0%, #09090B 62%, #060608 100%);
}
.glow {
  position: absolute; left: 50%; top: 52%; width: 1120px; height: 1120px; margin: -560px 0 0 -560px; border-radius: 999px;
  background: radial-gradient(circle, rgba(223,196,138,0.22) 0%, rgba(200,169,106,0.09) 34%, rgba(9,9,11,0) 74%);
}
.glow2 {
  position: absolute; left: 50%; top: 18%; width: 880px; height: 880px; margin: -440px 0 0 -440px; border-radius: 999px;
  background: radial-gradient(circle, rgba(241,222,178,0.12) 0%, rgba(200,169,106,0.04) 44%, rgba(9,9,11,0) 72%);
}
.arch { position: absolute; left: 50%; top: 50%; width: 940px; height: 1260px; margin: -630px 0 0 -470px; }
.floor-shadow {
  position: absolute; left: ${PHONE_SHELL_X + 42}px; top: ${PHONE_SHELL_Y + PHONE_SHELL_H - 18}px;
  width: ${PHONE_SHELL_W - 84}px; height: 68px; border-radius: 999px;
  background: radial-gradient(ellipse at center, rgba(0,0,0,0.9) 0%, rgba(0,0,0,0) 74%); filter: blur(14px);
}
.phone-drop-glow {
  position: absolute; left: ${PHONE_SHELL_X - 20}px; top: ${PHONE_SHELL_Y - 20}px;
  width: ${PHONE_SHELL_W + 40}px; height: ${PHONE_SHELL_H + 40}px; border-radius: 76px;
  box-shadow: 0 54px 115px rgba(0,0,0,0.88), 0 0 110px rgba(200,169,106,0.18);
  background: transparent;
}
.progress-track {
  position: absolute; left: 96px; right: 96px; top: 184px; height: 2px;
  background: rgba(229,207,160,0.16); border-radius: 2px;
}
</style></head><body><div class="stage">
  <div class="glow"></div>
  <div class="glow2"></div>
  <svg class="arch" viewBox="0 0 920 1240"><defs><linearGradient id="bgag" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#F1DEB2" stop-opacity="0.28"/><stop offset="55%" stop-color="#C8A96A" stop-opacity="0.09"/><stop offset="100%" stop-color="#8A6D38" stop-opacity="0"/></linearGradient></defs>
    <path d="M 80,500 A 380,380 0 0 1 840,500 L 840,930 A 210,210 0 0 1 630,1140 L 290,1140 A 210,210 0 0 1 80,930 Z" fill="none" stroke="url(#bgag)" stroke-width="1.3"/>
  </svg>
  <div class="floor-shadow"></div>
  <div class="phone-drop-glow"></div>
  <div class="progress-track"></div>
</div></body></html>`;
}

/**
 * Renders a 1080x1920 RGBA bezel overlay using SVG mask so the inner 486x1054
 * live app window is 100% transparent with crisp rounded bottom corners, and
 * the single 44px Dynamic Island top bezel matches theme ('light' or 'dark').
 * ZERO fake OS clock/battery/wifi — zero double status bar!
 */
function buildBezelOverlayHtml(theme) {
  const isLight = theme === 'light';
  const stripBg = isLight ? '#FFFFFF' : '#0E0E11';
  const stripDivider = isLight ? 'rgba(9,9,11,0.06)' : 'rgba(255,255,255,0.06)';
  return `<!DOCTYPE html><html><head><meta charset="utf-8" /><style>
* { box-sizing: border-box; margin: 0; padding: 0; }
html, body { width: ${VIDEO_W}px; height: ${VIDEO_H}px; overflow: hidden; background: transparent; }
svg { display: block; width: ${VIDEO_W}px; height: ${VIDEO_H}px; }
</style></head><body>
<svg xmlns="http://www.w3.org/2000/svg" width="${VIDEO_W}" height="${VIDEO_H}" viewBox="0 0 ${VIDEO_W} ${VIDEO_H}">
  <defs>
    <linearGradient id="titanium" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#5B5141"/>
      <stop offset="18%" stop-color="#26252A"/>
      <stop offset="50%" stop-color="#111115"/>
      <stop offset="84%" stop-color="#221F24"/>
      <stop offset="100%" stop-color="#4A4033"/>
    </linearGradient>
    <linearGradient id="rim" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#F1DEB2" stop-opacity="0.46"/>
      <stop offset="50%" stop-color="#C8A96A" stop-opacity="0.16"/>
      <stop offset="100%" stop-color="#F1DEB2" stop-opacity="0.32"/>
    </linearGradient>
    <radialGradient id="camLens" cx="35%" cy="35%" r="65%">
      <stop offset="0%" stop-color="#2A3B5E"/>
      <stop offset="62%" stop-color="#090D15"/>
      <stop offset="100%" stop-color="#000000"/>
    </radialGradient>
    <!-- Cut out ONLY the live app viewport rectangle with rounded bottom corners -->
    <mask id="cutout">
      <rect x="0" y="0" width="${VIDEO_W}" height="${VIDEO_H}" fill="white"/>
      <path d="
        M ${APP_X},${APP_Y}
        H ${APP_X + APP_W}
        V ${APP_Y + APP_H - 46}
        Q ${APP_X + APP_W},${APP_Y + APP_H} ${APP_X + APP_W - 46},${APP_Y + APP_H}
        H ${APP_X + 46}
        Q ${APP_X},${APP_Y + APP_H} ${APP_X},${APP_Y + APP_H - 46}
        Z" fill="black"/>
    </mask>
  </defs>

  <!-- Hardware side buttons -->
  <rect x="${PHONE_SHELL_X - 4}" y="${PHONE_SHELL_Y + 148}" width="4" height="46" rx="2" fill="#463E33"/>
  <rect x="${PHONE_SHELL_X - 4}" y="${PHONE_SHELL_Y + 230}" width="4" height="82" rx="2" fill="#39332D"/>
  <rect x="${PHONE_SHELL_X - 4}" y="${PHONE_SHELL_Y + 332}" width="4" height="82" rx="2" fill="#39332D"/>
  <rect x="${PHONE_SHELL_X + PHONE_SHELL_W}" y="${PHONE_SHELL_Y + 266}" width="4" height="122" rx="2" fill="#463E33"/>

  <!-- Beveled phone shell + Dynamic Island top bezel, masked around app viewport -->
  <g mask="url(#cutout)">
    <rect x="${PHONE_SHELL_X}" y="${PHONE_SHELL_Y}" width="${PHONE_SHELL_W}" height="${PHONE_SHELL_H}" rx="58" ry="58" fill="url(#titanium)"/>
    <!-- Single clean theme-matched top bezel strip for Dynamic Island ONLY -->
    <path d="
      M ${SCREEN_X + 48},${SCREEN_Y}
      H ${SCREEN_X + SCREEN_W - 48}
      Q ${SCREEN_X + SCREEN_W},${SCREEN_Y} ${SCREEN_X + SCREEN_W},${SCREEN_Y + 48}
      V ${APP_Y}
      H ${SCREEN_X}
      V ${SCREEN_Y + 48}
      Q ${SCREEN_X},${SCREEN_Y} ${SCREEN_X + 48},${SCREEN_Y}
      Z" fill="${stripBg}"/>
    <!-- Subtle hairline separating island bezel from app header -->
    <line x1="${SCREEN_X}" y1="${APP_Y - 1}" x2="${SCREEN_X + SCREEN_W}" y2="${APP_Y - 1}" stroke="${stripDivider}" stroke-width="1"/>
  </g>

  <!-- Outer champagne-gold specular rim -->
  <rect x="${PHONE_SHELL_X + 0.75}" y="${PHONE_SHELL_Y + 0.75}" width="${PHONE_SHELL_W - 1.5}" height="${PHONE_SHELL_H - 1.5}" rx="57.25" ry="57.25" fill="none" stroke="url(#rim)" stroke-width="1.5"/>

  <!-- Inner screen lip stroke -->
  <rect x="${SCREEN_X}" y="${SCREEN_Y}" width="${SCREEN_W}" height="${ISLAND_H + APP_H}" rx="48" ry="48" fill="none" stroke="rgba(255,255,255,0.09)" stroke-width="1"/>

  <!-- Single clean Dynamic Island pill + optical lens -->
  <rect x="${SCREEN_X + (SCREEN_W - 116) / 2}" y="${SCREEN_Y + 9}" width="116" height="26" rx="13" fill="#000000"/>
  <rect x="${SCREEN_X + (SCREEN_W - 116) / 2 + 0.5}" y="${SCREEN_Y + 9.5}" width="115" height="25" rx="12.5" fill="none" stroke="rgba(255,255,255,0.08)" stroke-width="1"/>
  <circle cx="${SCREEN_X + (SCREEN_W + 116) / 2 - 14}" cy="${SCREEN_Y + 22}" r="4.2" fill="url(#camLens)" stroke="rgba(255,255,255,0.14)" stroke-width="0.7"/>
</svg>
</body></html>`;
}

function buildCalloutHtml({ lang, cue, fontCss }) {
  const isAr = lang === 'ar';
  const fontDisplay = isAr ? "'Amiri', serif" : "'Newsreader', Georgia, serif";
  const fontBody = isAr ? "'Noto Sans Arabic', sans-serif" : "'Inter', sans-serif";
  return `<!DOCTYPE html><html lang="${lang}" dir="${isAr ? 'rtl' : 'ltr'}"><head><meta charset="utf-8" /><style>
${fontCss}
* { box-sizing: border-box; margin: 0; padding: 0; }
html, body { width: ${VIDEO_W}px; height: ${VIDEO_H}px; overflow: hidden; background: transparent; -webkit-font-smoothing: antialiased; }
.callout {
  position: absolute; left: 96px; right: 96px; top: 204px; height: 214px;
  display: flex; flex-direction: column; align-items: center; justify-content: center; text-align: center;
  font-family: ${fontBody};
}
.step-pill {
  display: inline-flex; align-items: center; gap: 10px;
  padding: 6px 18px; border-radius: 999px;
  background: rgba(214, 190, 136, 0.14);
  border: 1px solid rgba(229, 207, 160, 0.44);
  font-size: ${isAr ? '19px' : '17px'}; font-weight: 600; color: #F1DEB2;
  margin-bottom: 14px;
}
.step-dot { width: 7px; height: 7px; border-radius: 999px; background: #DFC48A; box-shadow: 0 0 10px rgba(223,196,138,0.85); }
.title {
  font-family: ${fontDisplay}; font-weight: ${isAr ? '700' : '500'};
  font-size: ${isAr ? '46px' : '42px'}; line-height: ${isAr ? '1.38' : '1.16'};
  color: #FAF7F0; text-shadow: 0 10px 30px rgba(0,0,0,0.62);
  margin-bottom: 12px;
}
.sub-pill {
  display: inline-flex; align-items: center; gap: 10px;
  padding: 9px 24px; border-radius: 999px;
  background: linear-gradient(135deg, rgba(30,27,23,0.90) 0%, rgba(13,13,16,0.94) 100%);
  border: 1px solid rgba(229,207,160,0.34);
  box-shadow: 0 12px 32px rgba(0,0,0,0.56);
  font-size: ${isAr ? '21px' : '18px'}; font-weight: 500; color: #E5CFA0;
  white-space: nowrap;
}
</style></head><body>
<div class="callout">
  <div class="step-pill"><span class="step-dot"></span><span>${escapeHtml(cue.step)}</span></div>
  <div class="title">${escapeHtml(cue.title)}</div>
  <div class="sub-pill">${escapeHtml(cue.pill)}</div>
</div>
</body></html>`;
}

function runCmd(bin, args, label) {
  return new Promise((resolvePromise, rejectPromise) => {
    const child = spawn(bin, args, { stdio: ['ignore', 'inherit', 'pipe'] });
    let errBuf = '';
    child.stderr.on('data', (d) => { errBuf += d.toString(); });
    child.on('error', rejectPromise);
    child.on('close', (code) => {
      if (code === 0) resolvePromise();
      else rejectPromise(new Error(`${label} failed (code ${code}):\n${errBuf.slice(-3000)}`));
    });
  });
}

function renderAssetsWithPlaywright({ pythonBin, ffmpegBin, jobs, videoJobs }) {
  const py = `
import json, subprocess, sys
from pathlib import Path
from playwright.sync_api import sync_playwright

cfg = json.loads(sys.stdin.read())
ffmpeg_bin = cfg["ffmpeg_bin"]

with sync_playwright() as p:
    browser = p.chromium.launch(headless=True, args=["--disable-dev-shm-usage", "--no-sandbox"])
    ctx = browser.new_context(viewport={"width": 1080, "height": 1920}, device_scale_factor=1)
    page = ctx.new_page()

    for j in cfg["jobs"]:
        page.goto(Path(j["html"]).as_uri(), wait_until="load")
        page.evaluate("() => document.fonts.ready")
        page.wait_for_timeout(80)
        page.screenshot(path=j["png"], omit_background=j["transparent"], animations="allow")

    for vj in cfg["videoJobs"]:
        fps = vj["fps"]
        dur = vj["dur"]
        total = max(1, round(fps * dur))
        cmd = [
            ffmpeg_bin, "-y",
            "-f", "image2pipe", "-vcodec", "png", "-r", str(fps), "-i", "-",
            "-c:v", "libx264", "-pix_fmt", "yuv420p", "-crf", "16", "-preset", "medium",
            "-t", f"{dur:.3f}", vj["mp4"]
        ]
        ff = subprocess.Popen(cmd, stdin=subprocess.PIPE, stdout=subprocess.DEVNULL, stderr=subprocess.PIPE)
        page.goto(Path(vj["html"]).as_uri(), wait_until="load")
        page.evaluate("() => document.fonts.ready")
        page.wait_for_timeout(80)
        for i in range(total):
            t = i / fps
            page.evaluate(f"window.__setTime({t:.6f})")
            ff.stdin.write(page.screenshot(type="png", animations="allow"))
        ff.stdin.close()
        err = ff.stderr.read().decode("utf-8", errors="replace")
        if ff.wait() != 0:
            raise RuntimeError(f"ffmpeg failed for {vj['mp4']}: {err}")

    browser.close()
`;
  return new Promise((resolvePromise, rejectPromise) => {
    const child = spawn(pythonBin, ['-c', py], { stdio: ['pipe', 'inherit', 'inherit'] });
    child.on('error', rejectPromise);
    child.on('close', (code) => {
      if (code === 0) resolvePromise();
      else rejectPromise(new Error(`Playwright asset renderer failed (code ${code})`));
    });
    child.stdin.write(JSON.stringify({ ffmpeg_bin: ffmpegBin, jobs, videoJobs }));
    child.stdin.end();
  });
}

function buildContactSheet({ pythonBin, ffmpegBin, mp4Path, sheetPath, totalDur, cueData, scenario, lang, fontCssPath }) {
  // 8 evenly-spaced meaningful frames across hook, live cues, and sting
  const liveStart = HOOK_DUR - XFADE_DUR;
  const liveDur = cueData.duration_s;
  const stingStart = liveStart + liveDur - XFADE_DUR;
  const sampleSpecs = [
    { t: 1.4, lbl: 'Hook · 01' },
    { t: Math.min(totalDur - 0.5, liveStart + 0.9), lbl: 'Live · 02' },
    { t: Math.min(totalDur - 0.5, liveStart + liveDur * 0.22), lbl: 'Live · 03' },
    { t: Math.min(totalDur - 0.5, liveStart + liveDur * 0.42), lbl: 'Live · 04' },
    { t: Math.min(totalDur - 0.5, liveStart + liveDur * 0.62), lbl: 'Live · 05' },
    { t: Math.min(totalDur - 0.5, liveStart + liveDur * 0.80), lbl: 'Live · 06' },
    { t: Math.min(totalDur - 0.5, liveStart + liveDur * 0.95), lbl: 'Live · 07' },
    { t: Math.max(0.5, stingStart + 1.8), lbl: 'Sting · 08' },
  ];

  const py = `
import base64, json, os, subprocess, sys, tempfile
from pathlib import Path
from playwright.sync_api import sync_playwright

cfg = json.loads(sys.stdin.read())
ffmpeg_bin = cfg["ffmpeg_bin"]
mp4_path = cfg["mp4_path"]
sheet_path = cfg["sheet_path"]
font_css = Path(cfg["font_css_path"]).read_text(encoding="utf-8")

cells = []
with tempfile.TemporaryDirectory(prefix="mishkaah-sheet-") as td:
    for idx, s in enumerate(cfg["samples"]):
        out_png = os.path.join(td, f"s{idx}.png")
        r = subprocess.run([
            ffmpeg_bin, "-y", "-ss", f"{s['t']:.3f}", "-i", mp4_path,
            "-frames:v", "1", "-q:v", "2", out_png
        ], capture_output=True)
        if r.returncode != 0 or not os.path.exists(out_png):
            continue
        b64 = base64.b64encode(Path(out_png).read_bytes()).decode("ascii")
        cells.append(
            f'<div class="cell"><div class="frame-box"><img src="data:image/png;base64,{b64}" /><div class="safe-zone"></div></div>'
            f'<div class="caption"><span class="ts">{s["t"]:.2f}s</span><span class="lbl">{s["lbl"]}</span></div></div>'
        )

html = f"""<!DOCTYPE html><html lang="en"><head><meta charset="utf-8" /><style>
{font_css}
* {{ box-sizing: border-box; margin: 0; padding: 0; }}
body {{ width: 2040px; height: 1920px; background: #0D0D10; color: #F4EFE6; font-family: 'Inter', 'Noto Sans Arabic', sans-serif; padding: 36px 42px; }}
.hdr {{ display: flex; justify-content: space-between; align-items: baseline; border-bottom: 1px solid rgba(229,207,160,0.28); padding-bottom: 16px; margin-bottom: 26px; }}
.title {{ font-size: 28px; font-weight: 600; color: #F1DEB2; }}
.meta {{ font-size: 16px; color: #A8A196; }}
.grid {{ display: grid; grid-template-columns: repeat(4, 1fr); gap: 26px 22px; }}
.cell {{ display: flex; flex-direction: column; gap: 8px; }}
.frame-box {{ position: relative; width: 100%; aspect-ratio: 9 / 16; border-radius: 14px; overflow: hidden; border: 1px solid rgba(229,207,160,0.28); background: #09090B; }}
.frame-box img {{ width: 100%; height: 100%; display: block; }}
.safe-zone {{ position: absolute; top: 9.375%; bottom: 16.667%; left: 8.889%; right: 8.889%; border: 1.5px dashed rgba(229,207,160,0.36); pointer-events: none; }}
.caption {{ display: flex; justify-content: space-between; align-items: center; padding: 0 4px; }}
.ts {{ font-size: 16px; font-weight: 600; color: #DFC48A; font-variant-numeric: tabular-nums; }}
.lbl {{ font-size: 14px; color: #B8B1A5; }}
</style></head><body>
<div class="hdr"><div class="title">{cfg["title"]}</div><div class="meta">{cfg["subtitle"]} · 8-frame QA · Dashed gold = Reels/Shorts safe zone (top 180 · bottom 320 · sides 96)</div></div>
<div class="grid">{"".join(cells)}</div>
</body></html>"""

with tempfile.NamedTemporaryFile("w", suffix=".html", delete=False, encoding="utf-8") as tf:
    tf.write(html)
    hp = tf.name
try:
    with sync_playwright() as p:
        b = p.chromium.launch(headless=True, args=["--disable-dev-shm-usage", "--no-sandbox"])
        pg = b.new_page(viewport={"width": 2040, "height": 1920}, device_scale_factor=1)
        pg.goto(Path(hp).as_uri(), wait_until="load")
        pg.evaluate("() => document.fonts.ready")
        pg.wait_for_timeout(80)
        os.makedirs(os.path.dirname(sheet_path), exist_ok=True)
        pg.screenshot(path=sheet_path, full_page=False)
        b.close()
finally:
    os.unlink(hp)
`;

  return new Promise((resolvePromise, rejectPromise) => {
    const child = spawn(pythonBin, ['-c', py], { stdio: ['pipe', 'inherit', 'inherit'] });
    child.on('error', rejectPromise);
    child.on('close', (code) => {
      if (code === 0) resolvePromise();
      else rejectPromise(new Error(`Contact sheet builder failed (code ${code})`));
    });
    child.stdin.write(
      JSON.stringify({
        ffmpeg_bin: ffmpegBin,
        mp4_path: mp4Path,
        sheet_path: sheetPath,
        font_css_path: fontCssPath,
        samples: sampleSpecs,
        title: `${scenario} · ${lang.toUpperCase()}`,
        subtitle: `1080×1920 · ${totalDur.toFixed(1)}s · live https://web.mishkaah.org`,
      })
    );
    child.stdin.end();
  });
}

async function renderOneScenario({ scenario, lang, fps, audio, outDir, skipRecord, url, ffmpegBin, pythonBin, emblem, slogans, fontCss }) {
  const meta = SCENARIO_META[scenario]?.[lang];
  if (!meta) throw new Error(`Unknown scenario "${scenario}" for lang "${lang}"`);
  assertNoForbiddenPhrases(meta, `${scenario}:${lang}`);

  mkdirSync(outDir, { recursive: true });
  const recDir = join(outDir, '_recordings', `${scenario}-${lang}`);
  const appMp4 = join(recDir, 'app_recording.mp4');
  const cuesPath = join(recDir, 'cue_points.json');

  if (!skipRecord || !existsSync(appMp4) || !existsSync(cuesPath)) {
    mkdirSync(recDir, { recursive: true });
    process.stdout.write(`\n[1/4] Recording live demo: ${scenario} (${lang}) ...\n`);
    await runCmd(
      pythonBin,
      [RECORD_SCRIPT, '--scenario', scenario, '--lang', lang, '--out-dir', recDir, '--url', url],
      `_record_live_demo.py (${scenario}:${lang})`
    );
  } else {
    process.stdout.write(`\n[1/4] Reusing cached live recording: ${appMp4}\n`);
  }

  const cueData = JSON.parse(readFileSync(cuesPath, 'utf8'));
  assertNoForbiddenPhrases(cueData.cues, `cues ${scenario}:${lang}`);
  const liveDur = Number(cueData.duration_s);
  const cues = Array.isArray(cueData.cues) ? cueData.cues : [];
  const themeEvents = Array.isArray(cueData.theme_events) && cueData.theme_events.length > 0
    ? cueData.theme_events
    : [{ t: 0, theme: cueData.initial_theme || 'light' }];

  const workDir = mkdtempSync(join(tmpdir(), `mishkaah-live-${scenario}-${lang}-`));
  const fontCssPath = join(workDir, 'fonts.css');
  writeFileSync(fontCssPath, fontCss, 'utf8');

  try {
    process.stdout.write(`[2/4] Rendering brand hook, sting, bezels & ${cues.length} cue callouts ...\n`);
    const hookHtml = join(workDir, 'hook.html');
    const stingHtml = join(workDir, 'sting.html');
    const bgHtml = join(workDir, 'stage_bg.html');
    const bezelLightHtml = join(workDir, 'bezel_light.html');
    const bezelDarkHtml = join(workDir, 'bezel_dark.html');

    writeFileSync(hookHtml, buildHookHtml({ lang, meta, emblem, fontCss }), 'utf8');
    writeFileSync(stingHtml, buildStingHtml({ lang, slogan: slogans[lang], emblem, fontCss }), 'utf8');
    writeFileSync(bgHtml, buildStageBgHtml(fontCss), 'utf8');
    writeFileSync(bezelLightHtml, buildBezelOverlayHtml('light'), 'utf8');
    writeFileSync(bezelDarkHtml, buildBezelOverlayHtml('dark'), 'utf8');

    const stageBgPng = join(workDir, 'stage_bg.png');
    const bezelLightPng = join(workDir, 'bezel_light.png');
    const bezelDarkPng = join(workDir, 'bezel_dark.png');
    const hookMp4 = join(workDir, 'hook.mp4');
    const stingMp4 = join(workDir, 'sting.mp4');

    const jobs = [
      { html: bgHtml, png: stageBgPng, transparent: false },
      { html: bezelLightHtml, png: bezelLightPng, transparent: true },
      { html: bezelDarkHtml, png: bezelDarkPng, transparent: true },
    ];
    const calloutPngs = [];
    for (let i = 0; i < cues.length; i++) {
      const ch = join(workDir, `callout_${i}.html`);
      const cp = join(workDir, `callout_${i}.png`);
      writeFileSync(ch, buildCalloutHtml({ lang, cue: cues[i], fontCss }), 'utf8');
      jobs.push({ html: ch, png: cp, transparent: true });
      calloutPngs.push(cp);
    }

    await renderAssetsWithPlaywright({
      pythonBin,
      ffmpegBin,
      jobs,
      videoJobs: [
        { html: hookHtml, mp4: hookMp4, fps, dur: HOOK_DUR },
        { html: stingHtml, mp4: stingMp4, fps, dur: STING_DUR },
      ],
    });

    process.stdout.write(`[3/4] Compositing live showcase + transitions via FFmpeg ...\n`);
    const showcaseMp4 = join(workDir, 'showcase.mp4');
    // Build FFmpeg filter_complex for the live showcase segment (duration = liveDur)
    // Inputs: 0=stage_bg, 1=app_recording, 2=bezel_light, 3=bezel_dark, 4..=callout_i
    const scArgs = [
      '-y',
      '-loop', '1', '-t', liveDur.toFixed(3), '-i', stageBgPng,
      '-i', appMp4,
      '-loop', '1', '-t', liveDur.toFixed(3), '-i', bezelLightPng,
      '-loop', '1', '-t', liveDur.toFixed(3), '-i', bezelDarkPng,
    ];
    for (const cp of calloutPngs) {
      scArgs.push('-loop', '1', '-t', liveDur.toFixed(3), '-i', cp);
    }

    const filters = [];
    // Scale live app recording cleanly with lanczos to exact 486x1054 viewport
    filters.push(`[1:v]fps=${fps},scale=${APP_W}:${APP_H}:flags=lanczos,format=rgba,trim=0:${liveDur.toFixed(3)},setpts=PTS-STARTPTS[app]`);
    filters.push(`[0:v]fps=${fps},format=rgba[bg]`);
    filters.push(`[bg][app]overlay=${APP_X}:${APP_Y}:shortest=1[v_app]`);

    // Determine bezel theme (light -> dark morph support if theme_events switches mid-video)
    const initialTheme = themeEvents[0]?.theme === 'dark' ? 'dark' : 'light';
    const switchEv = themeEvents.find((e) => e.t > 0.2 && e.theme !== initialTheme);
    if (switchEv) {
      const baseIdx = initialTheme === 'dark' ? 3 : 2;
      const nextIdx = initialTheme === 'dark' ? 2 : 3;
      const st = Math.max(0.1, Number(switchEv.t));
      filters.push(`[${baseIdx}:v]fps=${fps},format=rgba[bz_base]`);
      filters.push(`[${nextIdx}:v]fps=${fps},format=rgba,fade=t=in:st=${st.toFixed(3)}:d=0.45:alpha=1[bz_next]`);
      filters.push(`[v_app][bz_base]overlay=0:0:shortest=1[v_bz0]`);
      filters.push(`[v_bz0][bz_next]overlay=0:0:shortest=1[v_bz]`);
    } else {
      const bzIdx = initialTheme === 'dark' ? 3 : 2;
      filters.push(`[${bzIdx}:v]fps=${fps},format=rgba[bz_base]`);
      filters.push(`[v_app][bz_base]overlay=0:0:shortest=1[v_bz]`);
    }

    // Overlay animated callouts strictly synchronized to cue_points.json timestamps
    let cur = 'v_bz';
    for (let i = 0; i < cues.length; i++) {
      const inpIdx = 4 + i;
      const tStart = Math.max(0.0, Number(cues[i].t));
      const tEnd = i < cues.length - 1 ? Math.max(tStart + 0.5, Number(cues[i + 1].t)) : liveDur;
      const fadeInD = Math.min(0.32, (tEnd - tStart) * 0.25);
      const fadeOutD = i < cues.length - 1 ? Math.min(0.28, (tEnd - tStart) * 0.22) : 0.25;
      const lbl = `c${i}`;
      const nextV = `v_c${i}`;
      filters.push(
        `[${inpIdx}:v]fps=${fps},format=rgba,` +
        `fade=t=in:st=${tStart.toFixed(3)}:d=${fadeInD.toFixed(3)}:alpha=1,` +
        `fade=t=out:st=${Math.max(tStart + fadeInD, tEnd - fadeOutD).toFixed(3)}:d=${fadeOutD.toFixed(3)}:alpha=1[${lbl}]`
      );
      filters.push(`[${cur}][${lbl}]overlay=0:0:enable='between(t,${tStart.toFixed(3)},${tEnd.toFixed(3)})'[${nextV}]`);
      cur = nextV;
    }

    filters.push(`[${cur}]format=yuv420p[vout]`);
    scArgs.push(
      '-filter_complex', filters.join(';'),
      '-map', '[vout]',
      '-c:v', 'libx264', '-preset', 'medium', '-crf', '16',
      '-t', liveDur.toFixed(3),
      showcaseMp4
    );
    await runCmd(ffmpegBin, scArgs, 'ffmpeg showcase composite');

    // Final concatenation with smooth crossfades: hook -> showcase -> sting + AAC audio
    const totalDur = HOOK_DUR + liveDur + STING_DUR - 2 * XFADE_DUR;
    const off1 = HOOK_DUR - XFADE_DUR;
    const off2 = off1 + liveDur - XFADE_DUR;
    const finalMp4 = join(outDir, `${scenario}-${lang}.mp4`);
    const sheetPng = join(outDir, `${scenario}-${lang}-contact-sheet.png`);

    const finalArgs = [
      '-y',
      '-i', hookMp4,
      '-i', showcaseMp4,
      '-i', stingMp4,
    ];
    let audioFilter = '';
    if (audio) {
      const fadeOutSt = Math.max(0.0, totalDur - 1.4);
      finalArgs.push('-stream_loop', '-1', '-i', audio);
      audioFilter = `;[3:a]aresample=48000,aformat=channel_layouts=stereo,atrim=0:${totalDur.toFixed(3)},afade=t=in:st=0:d=0.6,afade=t=out:st=${fadeOutSt.toFixed(3)}:d=1.4[aout]`;
    } else {
      finalArgs.push('-f', 'lavfi', '-i', 'anullsrc=channel_layout=stereo:sample_rate=48000');
      audioFilter = `;[3:a]atrim=0:${totalDur.toFixed(3)}[aout]`;
    }

    const xfadeFilter =
      `[0:v]settb=AVTB,fps=${fps},format=yuv420p[v0];` +
      `[1:v]settb=AVTB,fps=${fps},format=yuv420p[v1];` +
      `[2:v]settb=AVTB,fps=${fps},format=yuv420p[v2];` +
      `[v0][v1]xfade=transition=fade:duration=${XFADE_DUR}:offset=${off1.toFixed(3)}[vx1];` +
      `[vx1][v2]xfade=transition=fade:duration=${XFADE_DUR}:offset=${off2.toFixed(3)}[vout]` +
      audioFilter;

    finalArgs.push(
      '-filter_complex', xfadeFilter,
      '-map', '[vout]',
      '-map', '[aout]',
      '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-color_range', 'tv', '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-crf', '17', '-preset', 'medium',
      '-c:a', 'aac', '-b:a', audio ? '192k' : '128k',
      '-movflags', '+faststart',
      '-t', totalDur.toFixed(3),
      finalMp4
    );
    await runCmd(ffmpegBin, finalArgs, 'ffmpeg master encode');

    process.stdout.write(`[4/4] Generating 8-frame QA contact sheet ...\n`);
    await buildContactSheet({
      pythonBin,
      ffmpegBin,
      mp4Path: finalMp4,
      sheetPath: sheetPng,
      totalDur,
      cueData,
      scenario,
      lang,
      fontCssPath,
    });

    const sizeMb = (statSync(finalMp4).size / (1024 * 1024)).toFixed(2);
    const sheetKb = (statSync(sheetPng).size / 1024).toFixed(1);
    process.stdout.write(`DONE: ${finalMp4} (${sizeMb} MB, ${totalDur.toFixed(2)}s)\n`);
    process.stdout.write(`SHEET: ${sheetPng} (${sheetKb} KB)\n`);
    return { scenario, lang, finalMp4, sheetPng, totalDur, sizeMb };
  } finally {
    rmSync(workDir, { recursive: true, force: true });
  }
}

function parseArgs(argv) {
  const args = {
    scenario: '',
    lang: 'ar',
    fps: 30,
    audio: '',
    outDir: DEFAULT_OUT_DIR,
    url: 'https://web.mishkaah.org',
    skipRecord: false,
    help: false,
  };
  for (let i = 0; i < argv.length; i++) {
    const tok = argv[i];
    const next = () => { i += 1; return argv[i] ?? ''; };
    switch (tok) {
      case '--scenario': args.scenario = next(); break;
      case '--lang': args.lang = next().toLowerCase(); break;
      case '--fps': args.fps = Number(next()); break;
      case '--audio': args.audio = resolve(next()); break;
      case '--out-dir': args.outDir = resolve(next()); break;
      case '--url': args.url = next(); break;
      case '--skip-record': args.skipRecord = true; break;
      case '--help':
      case '-h': args.help = true; break;
      default: break;
    }
  }
  return args;
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  if (args.help || !args.scenario) {
    process.stdout.write(
      `Usage: node generate_live_reel.mjs --scenario <name|all> [--lang ar|en] [--fps 30] [--audio <path>] [--out-dir <dir>] [--skip-record] [--url <url>]\n` +
      `Scenarios: ${Object.keys(SCENARIO_META).join(', ')}\n`
    );
    if (!args.help) process.exitCode = 1;
    return;
  }
  if (args.lang !== 'ar' && args.lang !== 'en') {
    throw new Error(`Invalid --lang "${args.lang}". Must be "ar" or "en".`);
  }
  if (args.audio && !existsSync(args.audio)) {
    throw new Error(`Audio file not found: ${args.audio}`);
  }

  const ffmpegBin = findBinary(['/opt/homebrew/bin/ffmpeg', '/usr/local/bin/ffmpeg', '/usr/bin/ffmpeg'], 'ffmpeg');
  const pythonBin = findBinary(['/opt/homebrew/opt/python@3.14/bin/python3.14'], 'Python 3.14 with Playwright');
  const emblem = loadCanonicalEmblemSvgData();
  const slogans = loadCanonicalSlogans();
  const fontCss = buildFontFaceCss();

  const list = args.scenario === 'all'
    ? (args.lang === 'en' ? ['live-search-mastery', 'live-mushaf-customization'] : Object.keys(SCENARIO_META))
    : [args.scenario];

  for (const scenario of list) {
    await renderOneScenario({
      scenario,
      lang: args.lang,
      fps: args.fps,
      audio: args.audio,
      outDir: args.outDir,
      skipRecord: args.skipRecord,
      url: args.url,
      ffmpegBin,
      pythonBin,
      emblem,
      slogans,
      fontCss,
    });
  }
}

if (import.meta.url === pathToFileURL(process.argv[1] || '').href) {
  main().catch((err) => {
    process.stderr.write(`Error: ${err?.message ?? String(err)}\n`);
    process.exitCode = 1;
  });
}
