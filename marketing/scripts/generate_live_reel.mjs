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
const RECORD_WEB_SCRIPT = join(__dirname, '_record_live_demo.py');
const RECORD_IOS_SCRIPT = join(__dirname, '_record_native_ios_demo.py');
const EMBLEM_SVG_PATH = join(BRAND_ROOT, 'logos', 'niche-emblem-dark.svg');
const SLOGANS_PATH = join(BRAND_ROOT, 'tokens', 'slogans.json');
const FONTSOURCE_DIR = join(MISHKAAH_ROOT, 'landing', 'node_modules', '@fontsource');

const VIDEO_W = 1080;
const VIDEO_H = 1920;
const HOOK_DUR = 1.8;
const STING_DUR = 2.8;
const XFADE_DUR = 0.35;

// Phone geometry stays strictly inside Reels/Shorts safe zones (top>=180, bottom<=1600, sides>=96)
function computePhoneGeometry({ source, recW = 1206, recH = 2622 }) {
  const isNative = source === 'ios-simulator' || source === 'android-emulator';
  const bezelPad = 10;
  const maxAppH = isNative ? 1084 : 1054;
  const targetAppW = 486;
  const aspect = recW > 0 && recH > 0 ? recH / recW : (isNative ? 874 / 402 : 852 / 393);
  let appW = targetAppW;
  let appH = Math.round(appW * aspect);
  if (appH > maxAppH) {
    appH = maxAppH;
    appW = Math.round(appH / aspect);
  }
  const islandH = isNative ? 0 : 44; // Native simulator already includes real 9:41 status bar + safe area!
  const shellW = appW + bezelPad * 2;
  const shellH = bezelPad + islandH + appH + bezelPad;
  const shellX = Math.round((VIDEO_W - shellW) / 2);
  // Center vertically between callout bottom (426) and Reels bottom safe zone (1600)
  const availTop = 438;
  const availBottom = 1584;
  const shellY = Math.round(availTop + (availBottom - availTop - shellH) / 2);
  const screenX = shellX + bezelPad;
  const screenY = shellY + bezelPad;
  const appX = screenX;
  const appY = screenY + islandH;
  return {
    source,
    isNative,
    bezelPad,
    islandH,
    shellX,
    shellY,
    shellW,
    shellH,
    screenX,
    screenY,
    screenW: appW,
    screenH: islandH + appH,
    appX,
    appY,
    appW,
    appH,
  };
}

const DEFAULT_PHONE_GEOM = computePhoneGeometry({ source: 'ios-simulator' });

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
  'مقاس عينك',
  'على مقاس',
  'لقيام الليل',
  'دون تأنيب',
  'خفّف وردك',
  'في خاطرك',
  'تقرأ أفكارك',
  'يرتاح له بصرك',
];

const AVAILABILITY_NOTE = {
  ar: 'نسخة الويب متاحة الآن · الجوال في تجربة مغلقة',
  en: 'Live on Web · Mobile in closed preview',
};

const SCENARIO_META = {
  'live-search-mastery': {
    ar: {
      kicker: 'البحث الموحّد',
      hook: 'البحث في المصادر الموثّقة',
      subhook: 'القرآن الكريم · الحديث الشريف · المتون العلمية',
    },
    en: {
      kicker: 'Unified Search',
      hook: 'Search across verified sources',
      subhook: 'Quran · Hadith · Classical Texts',
    },
  },
  'live-mushaf-customization': {
    ar: {
      kicker: 'المصحف والتفسير',
      hook: 'المصحف ودراسة الآية',
      subhook: 'القراءة، التفسير، والتخصيص في موضعٍ واحد',
    },
    en: {
      kicker: 'Mushaf & Study',
      hook: 'Mushaf & Verse Study',
      subhook: 'Reading, Tafsir, and typography in one quiet space',
    },
  },
  'live-khatma-hifz-contexts': {
    ar: {
      kicker: 'الختمات والحفظ',
      hook: 'الختمات ومسارات الحفظ',
      subhook: 'متابعة مستقلّة لكل ختمةٍ ولكل مسار حفظ',
    },
    en: {
      kicker: 'Khatma & Hifz',
      hook: 'Khatma & Hifz',
      subhook: 'Independent tracking for recitation and memorization',
    },
  },
  'live-hadith-library-isnad': {
    ar: {
      kicker: 'الحديث والمكتبة',
      hook: 'السنة النبوية والمكتبة الشرعية',
      subhook: 'الأحاديث برواياتها وأسانيدها، وكتب التراث في موضعٍ واحد',
    },
    en: {
      kicker: 'Hadith & Library',
      hook: 'Hadith & Classical Library',
      subhook: 'Narrations, chains, and classical works in one library',
    },
  },
  'live-adhkar-daily-ritual': {
    ar: {
      kicker: 'الأذكار اليومية',
      hook: 'حصن المسلم والأذكار اليومية',
      subhook: '٢١ باباً موثّقاً بالتخريج الصحيح والفضل المأثور',
    },
    en: {
      kicker: 'Daily Adhkar',
      hook: 'Hisn al-Muslim & Adhkar',
      subhook: '21 verified chapters with authentic Hadith sourcing',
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

function buildStageBgHtml(fontCss, geom = DEFAULT_PHONE_GEOM) {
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
  position: absolute; left: ${geom.shellX + 42}px; top: ${geom.shellY + geom.shellH - 18}px;
  width: ${geom.shellW - 84}px; height: 68px; border-radius: 999px;
  background: radial-gradient(ellipse at center, rgba(0,0,0,0.9) 0%, rgba(0,0,0,0) 74%); filter: blur(14px);
}
.phone-drop-glow {
  position: absolute; left: ${geom.shellX - 20}px; top: ${geom.shellY - 20}px;
  width: ${geom.shellW + 40}px; height: ${geom.shellH + 40}px; border-radius: 76px;
  box-shadow: 0 54px 115px rgba(0,0,0,0.88), 0 0 110px rgba(200,169,106,0.18);
  background: transparent;
}
.progress-track {
  position: absolute; left: 96px; right: 96px; top: 184px; height: 3px;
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
 * Renders a 1080x1920 RGBA bezel overlay using SVG mask.
 *   - For native iOS Simulator (`geom.source === 'ios-simulator'`):
 *     Full-bleed rounded-corner screen cutout showing Apple's real 9:41 status bar
 *     with a sleek centered Dynamic Island pill INSIDE the native safe area.
 *     NO extra 44px strip above the video, NO double status bar!
 *   - For native Android Emulator (`geom.source === 'android-emulator'`):
 *     Full-bleed rounded-corner screen cutout with zero synthetic status bar.
 *   - For legacy Web fallback (`geom.source === 'web'`):
 *     Single theme-matched 44px top bezel strip + Dynamic Island.
 */
const BEZEL_CORNER_R = 48;
const WEB_BOTTOM_CORNER_R = 46;

function buildAppMaskHtml(geom = DEFAULT_PHONE_GEOM) {
  const r = BEZEL_CORNER_R;
  const webR = WEB_BOTTOM_CORNER_R;
  const maskShape = geom.isNative
    ? `<rect x="0" y="0" width="${geom.appW}" height="${geom.appH}" rx="${r}" ry="${r}" fill="#FFFFFF"/>`
    : `<path d="M 0,0 H ${geom.appW} V ${geom.appH - webR} A ${webR},${webR} 0 0 1 ${geom.appW - webR},${geom.appH} H ${webR} A ${webR},${webR} 0 0 1 0,${geom.appH - webR} Z" fill="#FFFFFF"/>`;

  return `<!DOCTYPE html><html><head><meta charset="utf-8" /><style>
* { box-sizing: border-box; margin: 0; padding: 0; }
html, body { width: ${geom.appW}px; height: ${geom.appH}px; overflow: hidden; background: #000000; }
svg { display: block; width: ${geom.appW}px; height: ${geom.appH}px; }
</style></head><body>
<svg xmlns="http://www.w3.org/2000/svg" width="${geom.appW}" height="${geom.appH}" viewBox="0 0 ${geom.appW} ${geom.appH}" shape-rendering="geometricPrecision">
  <rect x="0" y="0" width="${geom.appW}" height="${geom.appH}" fill="#000000"/>
  ${maskShape}
</svg>
</body></html>`;
}

function buildBezelOverlayHtml(theme, geom = DEFAULT_PHONE_GEOM) {
  const isLight = theme === 'light';
  const stripBg = isLight ? '#FFFFFF' : '#0E0E11';
  const stripDivider = isLight ? 'rgba(9,9,11,0.06)' : 'rgba(255,255,255,0.06)';
  const cornerR = BEZEL_CORNER_R;
  const webR = WEB_BOTTOM_CORNER_R;
  const cutoutShape = geom.isNative
    ? `<rect x="${geom.appX}" y="${geom.appY}" width="${geom.appW}" height="${geom.appH}" rx="${cornerR}" ry="${cornerR}" fill="black"/>`
    : `<path d="M ${geom.appX},${geom.appY}
         H ${geom.appX + geom.appW}
         V ${geom.appY + geom.appH - webR}
         A ${webR},${webR} 0 0 1 ${geom.appX + geom.appW - webR},${geom.appY + geom.appH}
         H ${geom.appX + webR}
         A ${webR},${webR} 0 0 1 ${geom.appX},${geom.appY + geom.appH - webR}
         Z" fill="black"/>`;

  const topStripHtml = geom.isNative
    ? ''
    : `<path d="
        M ${geom.screenX + cornerR},${geom.screenY}
        H ${geom.screenX + geom.screenW - cornerR}
        A ${cornerR},${cornerR} 0 0 1 ${geom.screenX + geom.screenW},${geom.screenY + cornerR}
        V ${geom.appY}
        H ${geom.screenX}
        V ${geom.screenY + cornerR}
        A ${cornerR},${cornerR} 0 0 1 ${geom.screenX + cornerR},${geom.screenY}
        Z" fill="${stripBg}"/>
      <line x1="${geom.screenX}" y1="${geom.appY - 1}" x2="${geom.screenX + geom.screenW}" y2="${geom.appY - 1}" stroke="${stripDivider}" stroke-width="1"/>`;

  // iOS Simulator recordVideo already renders Apple's real Dynamic Island + 9:41 status bar.
  // Only draw a synthetic Dynamic Island for legacy web-fallback recordings.
  const islandW = 116;
  const islandPillH = 26;
  const islandX = geom.screenX + (geom.screenW - islandW) / 2;
  const islandY = geom.screenY + 9;
  const islandHtml = geom.isNative
    ? ''
    : `<rect x="${islandX}" y="${islandY}" width="${islandW}" height="${islandPillH}" rx="${islandPillH / 2}" fill="#000000"/>
       <rect x="${islandX + 0.5}" y="${islandY + 0.5}" width="${islandW - 1}" height="${islandPillH - 1}" rx="${(islandPillH - 1) / 2}" fill="none" stroke="rgba(255,255,255,0.10)" stroke-width="1"/>
       <circle cx="${islandX + islandW - 16}" cy="${islandY + islandPillH / 2}" r="4.4" fill="url(#camLens)" stroke="rgba(255,255,255,0.16)" stroke-width="0.7"/>`;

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
    <mask id="cutout">
      <rect x="0" y="0" width="${VIDEO_W}" height="${VIDEO_H}" fill="white"/>
      ${cutoutShape}
    </mask>
  </defs>

  <!-- Hardware side buttons -->
  <rect x="${geom.shellX - 4}" y="${geom.shellY + 148}" width="4" height="46" rx="2" fill="#463E33"/>
  <rect x="${geom.shellX - 4}" y="${geom.shellY + 230}" width="4" height="82" rx="2" fill="#39332D"/>
  <rect x="${geom.shellX - 4}" y="${geom.shellY + 332}" width="4" height="82" rx="2" fill="#39332D"/>
  <rect x="${geom.shellX + geom.shellW}" y="${geom.shellY + 266}" width="4" height="122" rx="2" fill="#463E33"/>

  <!-- Beveled phone shell masked around live viewport -->
  <g mask="url(#cutout)">
    <rect x="${geom.shellX}" y="${geom.shellY}" width="${geom.shellW}" height="${geom.shellH}" rx="58" ry="58" fill="url(#titanium)"/>
    ${topStripHtml}
  </g>

  <!-- Outer champagne-gold specular rim -->
  <rect x="${geom.shellX + 0.75}" y="${geom.shellY + 0.75}" width="${geom.shellW - 1.5}" height="${geom.shellH - 1.5}" rx="57.25" ry="57.25" fill="none" stroke="url(#rim)" stroke-width="1.5"/>

  <!-- Inner screen lip stroke -->
  <rect x="${geom.screenX}" y="${geom.screenY}" width="${geom.screenW}" height="${geom.screenH}" rx="${cornerR}" ry="${cornerR}" fill="none" stroke="rgba(255,255,255,0.09)" stroke-width="1"/>

  <!-- Hardware Dynamic Island / camera notch -->
  ${islandHtml}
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
        vw = int(j.get("width", 1080))
        vh = int(j.get("height", 1920))
        page.set_viewport_size({"width": vw, "height": vh})
        page.goto(Path(j["html"]).as_uri(), wait_until="load")
        page.evaluate("() => document.fonts.ready")
        page.wait_for_timeout(80)
        page.screenshot(path=j["png"], omit_background=j["transparent"], animations="allow")

    page.set_viewport_size({"width": 1080, "height": 1920})
    for vj in cfg["videoJobs"]:
        fps = vj["fps"]
        dur = vj["dur"]
        total = max(1, round(fps * dur))
        cmd = [
            ffmpeg_bin, "-y",
            "-f", "image2pipe", "-vcodec", "mjpeg", "-r", str(fps), "-i", "-",
            "-c:v", "libx264", "-pix_fmt", "yuv420p", "-crf", "16", "-preset", "fast",
            "-t", f"{dur:.3f}", vj["mp4"]
        ]
        ff = subprocess.Popen(cmd, stdin=subprocess.PIPE, stdout=subprocess.DEVNULL, stderr=subprocess.PIPE)
        page.goto(Path(vj["html"]).as_uri(), wait_until="load")
        page.evaluate("() => document.fonts.ready")
        page.wait_for_timeout(80)
        for i in range(total):
            t = i / fps
            page.evaluate(f"window.__setTime({t:.6f})")
            ff.stdin.write(page.screenshot(type="jpeg", quality=96, animations="allow"))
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

function buildContactSheet({ pythonBin, ffmpegBin, mp4Path, sheetPath, totalDur, cueData, scenario, lang, fontCssPath, fps }) {
  // 8 evenly-spaced meaningful frames across hook, live cues, and sting
  const liveStart = HOOK_DUR - XFADE_DUR;
  const liveDur = cueData.duration_s;
  const stingStart = liveStart + liveDur - XFADE_DUR;
  const srcLabel = cueData.source === 'ios-simulator'
    ? 'native iOS Simulator'
    : cueData.source === 'android-emulator'
      ? 'native Android Emulator (release AOT)'
      : 'live https://web.mishkaah.org';
  const sampleSpecs = [
    { t: Math.min(1.0, HOOK_DUR * 0.58), lbl: 'Hook · 01' },
    { t: Math.min(totalDur - 0.5, liveStart + 0.9), lbl: 'Live · 02' },
    { t: Math.min(totalDur - 0.5, liveStart + liveDur * 0.22), lbl: 'Live · 03' },
    { t: Math.min(totalDur - 0.5, liveStart + liveDur * 0.42), lbl: 'Live · 04' },
    { t: Math.min(totalDur - 0.5, liveStart + liveDur * 0.62), lbl: 'Live · 05' },
    { t: Math.min(totalDur - 0.5, liveStart + liveDur * 0.80), lbl: 'Live · 06' },
    { t: Math.min(totalDur - 0.5, liveStart + liveDur * 0.95), lbl: 'Live · 07' },
    { t: Math.max(0.5, stingStart + Math.min(1.6, STING_DUR * 0.6)), lbl: 'Sting · 08' },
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
        subtitle: `1080×1920 · ${fps}fps · ${totalDur.toFixed(1)}s · ${srcLabel}`,
      })
    );
    child.stdin.end();
  });
}

async function renderOneScenario({ scenario, lang, target, fps, audio, outDir, skipRecord, url, ffmpegBin, pythonBin, emblem, slogans, fontCss }) {
  const meta = SCENARIO_META[scenario]?.[lang];
  if (!meta) throw new Error(`Unknown scenario "${scenario}" for lang "${lang}"`);
  assertNoForbiddenPhrases(meta, `${scenario}:${lang}`);

  mkdirSync(outDir, { recursive: true });
  const recDir = join(outDir, '_recordings', `${scenario}-${lang}`);
  const appMp4 = join(recDir, 'app_recording.mp4');
  const cuesPath = join(recDir, 'cue_points.json');

  if (!skipRecord || !existsSync(appMp4) || !existsSync(cuesPath)) {
    mkdirSync(recDir, { recursive: true });
    process.stdout.write(`\n[1/4] Recording ${target} live demo: ${scenario} (${lang}) ...\n`);
    if (target === 'web') {
      await runCmd(
        pythonBin,
        [RECORD_WEB_SCRIPT, '--scenario', scenario, '--lang', lang, '--out-dir', recDir, '--url', url],
        `_record_live_demo.py (${scenario}:${lang})`
      );
    } else {
      await runCmd(
        pythonBin,
        [RECORD_IOS_SCRIPT, '--scenario', scenario, '--lang', lang, '--out-dir', recDir, '--fps', String(fps)],
        `_record_native_ios_demo.py (${scenario}:${lang})`
      );
    }
  } else {
    process.stdout.write(`\n[1/4] Reusing cached live recording: ${appMp4}\n`);
  }

  const cueData = JSON.parse(readFileSync(cuesPath, 'utf8'));
  assertNoForbiddenPhrases(cueData.cues, `cues ${scenario}:${lang}`);
  const source = cueData.source || (target === 'web' ? 'web' : 'ios-simulator');
  const geom = computePhoneGeometry({
    source,
    recW: Number(cueData.width) || (source === 'web' ? 786 : 1206),
    recH: Number(cueData.height) || (source === 'web' ? 1704 : 2622),
  });
  const liveDur = Number(cueData.duration_s);
  const cues = Array.isArray(cueData.cues) ? cueData.cues : [];
  const themeEvents = Array.isArray(cueData.theme_events) && cueData.theme_events.length > 0
    ? cueData.theme_events
    : [{ t: 0, theme: cueData.initial_theme || 'light' }];

  const workDir = mkdtempSync(join(tmpdir(), `mishkaah-live-${scenario}-${lang}-`));
  const fontCssPath = join(workDir, 'fonts.css');
  writeFileSync(fontCssPath, fontCss, 'utf8');

  try {
    process.stdout.write(`[2/4] Rendering brand hook (${HOOK_DUR}s), sting (${STING_DUR}s), ${source} bezels & ${cues.length} cue callouts ...\n`);
    const hookHtml = join(workDir, 'hook.html');
    const stingHtml = join(workDir, 'sting.html');
    const bgHtml = join(workDir, 'stage_bg.html');
    const bezelLightHtml = join(workDir, 'bezel_light.html');
    const bezelDarkHtml = join(workDir, 'bezel_dark.html');
    const appMaskHtml = join(workDir, 'app_mask.html');

    writeFileSync(hookHtml, buildHookHtml({ lang, meta, emblem, fontCss }), 'utf8');
    writeFileSync(stingHtml, buildStingHtml({ lang, slogan: slogans[lang], emblem, fontCss }), 'utf8');
    writeFileSync(bgHtml, buildStageBgHtml(fontCss, geom), 'utf8');
    writeFileSync(bezelLightHtml, buildBezelOverlayHtml('light', geom), 'utf8');
    writeFileSync(bezelDarkHtml, buildBezelOverlayHtml('dark', geom), 'utf8');
    writeFileSync(appMaskHtml, buildAppMaskHtml(geom), 'utf8');

    const stageBgPng = join(workDir, 'stage_bg.png');
    const bezelLightPng = join(workDir, 'bezel_light.png');
    const bezelDarkPng = join(workDir, 'bezel_dark.png');
    const appMaskPng = join(workDir, 'app_mask.png');
    const hookMp4 = join(workDir, 'hook.mp4');
    const stingMp4 = join(workDir, 'sting.mp4');

    const jobs = [
      { html: bgHtml, png: stageBgPng, transparent: false },
      { html: bezelLightHtml, png: bezelLightPng, transparent: true },
      { html: bezelDarkHtml, png: bezelDarkPng, transparent: true },
      { html: appMaskHtml, png: appMaskPng, transparent: false, width: geom.appW, height: geom.appH },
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

    process.stdout.write(`[3/4] Compositing ${fps}fps live showcase + animated gold progress bar via FFmpeg ...\n`);
    const showcaseMp4 = join(workDir, 'showcase.mp4');
    // Inputs: 0=stage_bg, 1=app_recording, 2=bezel_light, 3=bezel_dark, 4=app_mask, 5..=callout_i
    const scArgs = [
      '-y',
      '-loop', '1', '-t', liveDur.toFixed(3), '-i', stageBgPng,
      '-i', appMp4,
      '-loop', '1', '-t', liveDur.toFixed(3), '-i', bezelLightPng,
      '-loop', '1', '-t', liveDur.toFixed(3), '-i', bezelDarkPng,
      '-loop', '1', '-t', liveDur.toFixed(3), '-i', appMaskPng,
    ];
    for (const cp of calloutPngs) {
      scArgs.push('-loop', '1', '-t', liveDur.toFixed(3), '-i', cp);
    }

    const filters = [];
    // Scale live app recording cleanly with lanczos and clip strictly to rounded bezel mask
    filters.push(`[1:v]fps=${fps},scale=${geom.appW}:${geom.appH}:flags=lanczos,format=rgba,trim=0:${liveDur.toFixed(3)},setpts=PTS-STARTPTS[app_rgb]`);
    filters.push(`[4:v]fps=${fps},scale=${geom.appW}:${geom.appH}:flags=lanczos,format=gray,trim=0:${liveDur.toFixed(3)},setpts=PTS-STARTPTS[app_mask]`);
    filters.push(`[app_rgb][app_mask]alphamerge[app_round]`);
    filters.push(`[0:v]fps=${fps},format=rgba[bg]`);
    filters.push(`[bg][app_round]overlay=${geom.appX}:${geom.appY}:shortest=1[v_app]`);

    // Determine bezel theme (light -> dark morph support if theme_events switches mid-video)
    const initialTheme = themeEvents[0]?.theme === 'dark' ? 'dark' : 'light';
    const switchEv = themeEvents.find((e) => e.t > 0.2 && e.theme !== initialTheme);
    if (switchEv && !geom.isNative) {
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

    // Animated champagne-gold progress bar moving cleanly across top track (x=96..984, y=184)
    const progW = 888;
    const isAr = lang === 'ar';
    const progExpr = isAr
      ? `${progW}-${progW}*min(1,t/${liveDur.toFixed(3)})`
      : `-${progW}+${progW}*min(1,t/${liveDur.toFixed(3)})`;
    filters.push(`color=c=0x000000@0.0:s=${progW}x3:r=${fps}:d=${liveDur.toFixed(3)},format=rgba[ptrack]`);
    filters.push(`color=c=0xDFC48A@0.92:s=${progW}x3:r=${fps}:d=${liveDur.toFixed(3)},format=rgba[pbar]`);
    filters.push(`[ptrack][pbar]overlay=x='${progExpr}':y=0:eval=frame[panim]`);
    filters.push(`[v_bz][panim]overlay=96:184:shortest=1[v_pb]`);

    // Overlay animated callouts strictly synchronized to cue_points.json timestamps (zero overlap!)
    let cur = 'v_pb';
    for (let i = 0; i < cues.length; i++) {
      const inpIdx = 5 + i;
      const tStart = Math.max(0.0, Number(cues[i].t) + (i === 0 ? 0.0 : 0.06));
      const rawEnd = i < cues.length - 1 ? Math.max(tStart + 0.5, Number(cues[i + 1].t) - 0.06) : liveDur;
      const tEnd = Math.min(liveDur, rawEnd);
      const fadeInD = Math.min(0.24, (tEnd - tStart) * 0.22);
      const fadeOutD = i < cues.length - 1 ? Math.min(0.22, (tEnd - tStart) * 0.20) : 0.22;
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
      fps,
    });

    const sizeMb = (statSync(finalMp4).size / (1024 * 1024)).toFixed(2);
    const sheetKb = (statSync(sheetPng).size / 1024).toFixed(1);
    process.stdout.write(`DONE: ${finalMp4} (${sizeMb} MB, ${totalDur.toFixed(2)}s, ${fps}fps, ${source})\n`);
    process.stdout.write(`SHEET: ${sheetPng} (${sheetKb} KB)\n`);
    return { scenario, lang, finalMp4, sheetPng, totalDur, sizeMb, fps, source };
  } finally {
    rmSync(workDir, { recursive: true, force: true });
  }
}

function parseArgs(argv) {
  const args = {
    scenario: '',
    lang: 'ar',
    target: 'ios',
    fps: null,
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
      case '--target': args.target = next().toLowerCase(); break;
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
  if (args.fps == null || !Number.isFinite(args.fps) || args.fps <= 0) {
    args.fps = args.target === 'web' ? 30 : 60;
  }
  return args;
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  if (args.help || !args.scenario) {
    process.stdout.write(
      `Usage: node generate_live_reel.mjs --scenario <name|all> [--lang ar|en] [--target ios|web] [--fps 60|30] [--audio <path>] [--out-dir <dir>] [--skip-record] [--url <url>]\n` +
      `Scenarios: ${Object.keys(SCENARIO_META).join(', ')}\n`
    );
    if (!args.help) process.exitCode = 1;
    return;
  }
  if (args.lang !== 'ar' && args.lang !== 'en') {
    throw new Error(`Invalid --lang "${args.lang}". Must be "ar" or "en".`);
  }
  if (args.target !== 'ios' && args.target !== 'web') {
    throw new Error(`Invalid --target "${args.target}". Must be "ios" or "web".`);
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
      target: args.target,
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
