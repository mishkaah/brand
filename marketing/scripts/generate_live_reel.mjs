#!/usr/bin/env node
/**
 * Live Multi-Format App Demo Reel Engine for Mishkaah.
 *
 * Outputs (TRUE 1.0x CFR 60fps H.264 yuv420p/bt709/tv +faststart):
 *   - 9:16 Vertical (Shorts / Telegram):  <scenario>-<lang>-9x16.mp4 (1080x1920)
 *   - 16:9 Landscape (YouTube):           <scenario>-<lang>-16x9.mp4 (1920x1080)
 *   - 8-frame Action-Aligned QA Sheet:    <scenario>-<lang>-contact-sheet.png
 *   - Landscape QA Thumbnail:             <scenario>-<lang>-16x9-thumb.png
 *
 * Substance-First & Brand System v2.4 invariants enforced on every frame:
 *   - Canonical updated slogan only:
 *       AR: مِسَاحَتُكَ لِلعُلُومِ الإِسْلَامِيَّةِ المَوْثُوقَة
 *       EN: Your home for trusted Islamic knowledge
 *   - Standalone Arch Niche Emblem only (loaded verbatim from niche-emblem-dark.svg).
 *   - ZERO animation/smoothness bragging anywhere in hooks, subhooks, or cues.
 *   - Strict monolingual UI chrome (--lang ar OR --lang en).
 *   - Exact app_mask.png circular alphamerge masking (BEZEL_CORNER_R = 48).
 *
 * Usage:
 *   node generate_live_reel.mjs --scenario live-mushaf-verse-study --lang ar --target flutter --format both
 *   node generate_live_reel.mjs --scenario all --lang ar --target flutter --format both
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
const RECORD_FLUTTER_SCRIPT = join(__dirname, '_record_flutter_demo.py');
const EMBLEM_SVG_PATH = join(BRAND_ROOT, 'logos', 'niche-emblem-dark.svg');
const SLOGANS_PATH = join(BRAND_ROOT, 'tokens', 'slogans.json');
const FONTSOURCE_DIR = join(MISHKAAH_ROOT, 'landing', 'node_modules', '@fontsource');

const HOOK_DUR = 1.8;
const STING_DUR = 2.8;
const XFADE_DUR = 0.35;
const BEZEL_CORNER_R = 48;
const WEB_BOTTOM_CORNER_R = 46;

function computeStageGeometry({ format, source, lang, recW = 1206, recH = 2622 }) {
  const isNative = source === 'ios-simulator' || source === 'android-emulator';
  const aspect = recW > 0 && recH > 0 ? recH / recW : (isNative ? 874 / 402 : 852 / 393);
  const bezelPad = 10;
  const islandH = isNative ? 0 : 44;

  if (format === 'landscape') {
    const videoW = 1920;
    const videoH = 1080;
    const maxAppH = isNative ? 896 : 856;
    let appH = maxAppH;
    let appW = Math.round(appH / aspect);
    if (appW > 436) {
      appW = 436;
      appH = Math.round(appW * aspect);
    }
    const shellW = appW + bezelPad * 2;
    const shellH = bezelPad + islandH + appH + bezelPad;
    const isAr = lang === 'ar';
    // Split stage: AR places phone left & editorial column right; EN mirrors.
    const shellX = isAr ? 168 : videoW - 168 - shellW;
    const shellY = Math.round((videoH - shellH) / 2);
    const screenX = shellX + bezelPad;
    const screenY = shellY + bezelPad;
    const colX = isAr ? shellX + shellW + 108 : 112;
    const colW = isAr ? videoW - colX - 112 : shellX - 108 - 112;
    return {
      format,
      videoW,
      videoH,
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
      appX: screenX,
      appY: screenY + islandH,
      appW,
      appH,
      colX,
      colW,
      progX: colX,
      progY: 790,
      progW: colW,
    };
  }

  // Vertical 9:16 (1080x1920) strictly inside Reels/Shorts safe zones (top>=180, bottom<=1600, sides>=96)
  const videoW = 1080;
  const videoH = 1920;
  const maxAppH = isNative ? 1068 : 1044;
  let appW = 486;
  let appH = Math.round(appW * aspect);
  if (appH > maxAppH) {
    appH = maxAppH;
    appW = Math.round(appH / aspect);
  }
  const shellW = appW + bezelPad * 2;
  const shellH = bezelPad + islandH + appH + bezelPad;
  const shellX = Math.round((videoW - shellW) / 2);
  const availTop = 456;
  const availBottom = 1584;
  const shellY = Math.round(availTop + (availBottom - availTop - shellH) / 2);
  const screenX = shellX + bezelPad;
  const screenY = shellY + bezelPad;
  return {
    format: 'vertical',
    videoW,
    videoH,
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
    appX: screenX,
    appY: screenY + islandH,
    appW,
    appH,
    colX: 96,
    colW: 888,
    progX: 96,
    progY: 184,
    progW: 888,
  };
}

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
  'الانتقال السلس',
  'تنقّل سلس',
  'تقليب سلس',
  'حركة سلسة',
  'تجربة سلسة',
  'تصفّح سلس',
  'بسلاسة',
  'سلاسة',
  'smooth transitions',
  'smoothly',
  'smooth page',
  'fluid animations',
  'calm tap counters',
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
  'live-mushaf-verse-study': {
    ar: {
      kicker: 'دراسة الآية والكلمة',
      hook: 'التفسير وعدسة الكلمة',
      subhook: 'ابن كثير والسعدي وأسباب النزول والصرف في موضع واحد',
    },
    en: {
      kicker: 'Verse Study & Word Lens',
      hook: 'Tafsir & Word Morphology',
      subhook: 'Classical commentaries, revelation context, and roots',
    },
  },
  'live-hadith-riwayat-isnad': {
    ar: {
      kicker: 'الحديث والأسانيد',
      hook: 'الروايات المتعدّدة وسلسلة الإسناد',
      subhook: 'مقارنة الصحيحين والأربعين النووية بطبقات الرواة',
    },
    en: {
      kicker: 'Hadith & Isnad',
      hook: 'Grouped Narrations & Chains',
      subhook: 'Cross-collection references and narrator chains',
    },
  },
  'live-classical-library-60-books': {
    ar: {
      kicker: 'المكتبة العلمية',
      hook: 'أكثر من ٦٠ كتاباً ومتناً موثّقاً',
      subhook: 'التفسير والسنة والعقيدة والفقه مع فهارس الأبواب',
    },
    en: {
      kicker: 'Classical Library',
      hook: '60+ Classical Books & Matns',
      subhook: 'Categorized by science with chapter navigation',
    },
  },
  'live-khatma-hifz-profiles': {
    ar: {
      kicker: 'الختمة والحفظ',
      hook: 'ختمات مرنة ومسارات حفظ متعدّدة',
      subhook: 'خريطة ٣٠ جزءاً وتخصيص «يوم مزدحم؟» وملفّات مستقلّة',
    },
    en: {
      kicker: 'Khatma & Hifz',
      hook: 'Adaptive Khatma & Hifz Profiles',
      subhook: '30-Juz progress, flexible daily wird, and multi-profile tracking',
    },
  },
  'live-adhkar-authentic-sources': {
    ar: {
      kicker: 'الأذكار والتخريج',
      hook: 'حصن المسلم في ٢١ باباً موثّقاً',
      subhook: 'آية الكرسي بخطّ المصحف مع التخريج الصحيح والفضل المأثور',
    },
    en: {
      kicker: 'Daily Adhkar',
      hook: 'Hisn al-Muslim: 21 Verified Chapters',
      subhook: 'Authentic Hadith sourcing, virtues, and daily counter',
    },
  },
  'live-quran-root-concordance': {
    ar: {
      kicker: 'البحث بالجذر',
      hook: 'المعجم القرآني للجذور اللغوية',
      subhook: 'ابحث بالجذر الثلاثي واستعرض مشتقّاته عبر السور',
    },
    en: {
      kicker: 'Root Concordance',
      hook: 'Quranic Root Search',
      subhook: 'Explore morphological derivatives across all Surahs',
    },
  },
  'live-verified-share-cards': {
    ar: {
      kicker: 'بطاقات المشاركة',
      hook: 'بطاقات آيات وأحاديث موثّقة',
      subhook: 'نطاق آيات متعدّد ومقاسات 9:16 و1:1 مع التوثيق والإسناد',
    },
    en: {
      kicker: 'Verified Share Cards',
      hook: 'Multi-Ayah & Hadith Cards',
      subhook: 'Source citations, 9:16 & 1:1 formats, light & dark palettes',
    },
  },
  'live-personal-library-notes': {
    ar: {
      kicker: 'محفوظاتي',
      hook: 'مجموعاتك وعلاماتك وملاحظاتك',
      subhook: 'حفظ الآيات والأحاديث والتدبّرات محلياً على جهازك',
    },
    en: {
      kicker: 'Saved Library',
      hook: 'Collections, Bookmarks & Notes',
      subhook: 'Keep saved passages, notes, and highlights offline',
    },
  },
  'live-mushaf-riwayat-customization': {
    ar: {
      kicker: 'تخصيص المصحف',
      hook: '٨ روايات متواترة و٦ خطوط قرآنية',
      subhook: '٤ لوحات فاتحة وداكنة ومزامنة خاصة دون حساب',
    },
    en: {
      kicker: 'Mushaf Customization',
      hook: '8 Mutawatir Riwayat & 6 Scripts',
      subhook: 'Custom page headers, 4 dual themes, and zero-login sync',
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
  if (!existsSync(SLOGANS_PATH)) throw new Error(`Slogans token file missing: ${SLOGANS_PATH}`);
  const data = JSON.parse(readFileSync(SLOGANS_PATH, 'utf8'));
  const slogans = { ar: data?.master?.ar, en: data?.master?.en };
  if (!slogans.ar || !slogans.en) throw new Error(`Invalid master slogans in ${SLOGANS_PATH}`);
  assertNoForbiddenPhrases(slogans, 'slogans.json');
  return slogans;
}

function loadCanonicalEmblemSvgData() {
  if (!existsSync(EMBLEM_SVG_PATH)) throw new Error(`Canonical emblem SVG not found: ${EMBLEM_SVG_PATH}`);
  const raw = readFileSync(EMBLEM_SVG_PATH, 'utf8');
  if (/<circle\b/i.test(raw)) throw new Error(`Unexpected <circle> element found in ${EMBLEM_SVG_PATH}`);
  const clipMatch = raw.match(/<clipPath[^>]*>\s*<path\s+d="([^"]+)"/i);
  const archPath = clipMatch
    ? clipMatch[1]
    : 'M 8,256 A 248,248 0 0 1 504,256 L 504,376 A 128,128 0 0 1 376,504 L 136,504 A 128,128 0 0 1 8,376 Z';
  const gMatch = raw.match(/<g\s+transform="([^"]+)"[^>]*>([\s\S]*?)<\/g>/i);
  if (!gMatch) throw new Error(`Could not extract calligraphy <g> group from ${EMBLEM_SVG_PATH}`);
  const calligraphyTransform = gMatch[1];
  const calligraphyPaths = [...gMatch[2].matchAll(/<path\s+d="([^"]+)"\s*\/>/gi)].map((m) => m[1]);
  if (calligraphyPaths.length < 5) throw new Error(`Unexpected calligraphy path count (${calligraphyPaths.length})`);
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

function buildHookHtml({ lang, meta, emblem, fontCss, videoW, videoH }) {
  const isLand = videoW > videoH;
  const isAr = lang === 'ar';
  const fontDisplay = isAr ? "'Amiri', serif" : "'Newsreader', Georgia, serif";
  const fontBody = isAr ? "'Noto Sans Arabic', sans-serif" : "'Inter', sans-serif";
  const emblemSvg = buildEmblemSvg(emblem, isLand ? 168 : 184, 'hook');
  const hookHtml = escapeHtml(meta.hook).replaceAll('\n', '<br />');
  return `<!DOCTYPE html>
<html lang="${lang}" dir="${isAr ? 'rtl' : 'ltr'}">
<head><meta charset="utf-8" /><style>
${fontCss}
* { box-sizing: border-box; margin: 0; padding: 0; }
html, body { width: ${videoW}px; height: ${videoH}px; overflow: hidden; background: #09090B; -webkit-font-smoothing: antialiased; }
.stage {
  position: relative; width: ${videoW}px; height: ${videoH}px; overflow: hidden;
  background: radial-gradient(110% 70% at 50% 44%, #151218 0%, #09090B 62%, #060608 100%);
  font-family: ${fontBody}; color: #F6F2EA;
  display: flex; flex-direction: column; align-items: center; justify-content: center;
  padding: ${isLand ? '96px 140px' : '196px 96px 340px'}; text-align: center;
}
.glow {
  position: absolute; left: 50%; top: 50%; width: 1120px; height: 1120px; margin: -560px 0 0 -560px; border-radius: 999px;
  background: radial-gradient(circle, rgba(223,196,138,0.24) 0%, rgba(200,169,106,0.10) 34%, rgba(9,9,11,0) 72%);
}
.arch-svg {
  position: absolute; left: 50%; top: 50%; width: ${isLand ? 840 : 920}px; height: ${isLand ? 980 : 1240}px;
  margin: ${isLand ? '-490px 0 0 -420px' : '-620px 0 0 -460px'}; pointer-events: none;
}
.emb { position: relative; width: ${isLand ? 190 : 210}px; height: ${isLand ? 190 : 210}px; display: flex; align-items: center; justify-content: center; margin-bottom: ${isLand ? 34 : 52}px; }
.emb-halo { position: absolute; inset: -72px; border-radius: 999px; background: radial-gradient(circle, rgba(241,222,178,0.32) 0%, rgba(200,169,106,0.10) 44%, rgba(9,9,11,0) 72%); }
.emb svg { position: relative; filter: drop-shadow(0 24px 56px rgba(0,0,0,0.72)) drop-shadow(0 0 42px rgba(200,169,106,0.24)); }
.kicker {
  display: inline-flex; align-items: center; gap: 12px; font-size: ${isAr ? '25px' : '20px'}; font-weight: 600;
  letter-spacing: ${isAr ? '0' : '0.18em'}; text-transform: ${isAr ? 'none' : 'uppercase'}; color: #E5CFA0; margin-bottom: 18px;
}
.diamond { width: 8px; height: 8px; transform: rotate(45deg); background: linear-gradient(135deg, #F6E5BB, #B89655); box-shadow: 0 0 14px rgba(223,196,138,0.7); }
.hook {
  font-family: ${fontDisplay}; font-weight: ${isAr ? '700' : '500'}; font-size: ${isLand ? (isAr ? '78px' : '68px') : (isAr ? '70px' : '62px')};
  line-height: ${isAr ? '1.42' : '1.14'}; color: #FAF7F0; max-width: ${isLand ? 1240 : 880}px; text-shadow: 0 16px 46px rgba(0,0,0,0.56);
}
.sub { margin-top: ${isLand ? 22 : 30}px; font-size: ${isLand ? (isAr ? '30px' : '26px') : (isAr ? '28px' : '24px')}; line-height: 1.56; color: #C7C0B3; max-width: ${isLand ? 1040 : 780}px; }
</style></head>
<body><div class="stage">
  <div class="glow" id="glow"></div>
  <svg class="arch-svg" id="arch" viewBox="0 0 920 1240"><defs><linearGradient id="ag" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#F1DEB2" stop-opacity="0.34"/><stop offset="55%" stop-color="#C8A96A" stop-opacity="0.12"/><stop offset="100%" stop-color="#8A6D38" stop-opacity="0"/></linearGradient></defs>
    <path d="M 80,500 A 380,380 0 0 1 840,500 L 840,930 A 210,210 0 0 1 630,1140 L 290,1140 A 210,210 0 0 1 80,930 Z" fill="none" stroke="url(#ag)" stroke-width="1.5"/>
  </svg>
  <div class="emb" id="emb"><div class="emb-halo"></div>${emblemSvg}</div>
  <div class="kicker" id="kicker"><span class="diamond"></span><span>${escapeHtml(meta.kicker)}</span></div>
  <h1 class="hook" id="hook">${hookHtml}</h1>
  <p class="sub" id="sub">${escapeHtml(meta.subhook)}</p>
</div>
<script>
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

function buildStingHtml({ lang, slogan, emblem, fontCss, videoW, videoH }) {
  const isLand = videoW > videoH;
  const isAr = lang === 'ar';
  const fontDisplay = isAr ? "'Amiri', serif" : "'Newsreader', Georgia, serif";
  const fontBody = isAr ? "'Noto Sans Arabic', sans-serif" : "'Inter', sans-serif";
  const emblemSvg = buildEmblemSvg(emblem, isLand ? 204 : 236, 'sting');
  const availability = AVAILABILITY_NOTE[lang];
  return `<!DOCTYPE html>
<html lang="${lang}" dir="${isAr ? 'rtl' : 'ltr'}">
<head><meta charset="utf-8" /><style>
${fontCss}
* { box-sizing: border-box; margin: 0; padding: 0; }
html, body { width: ${videoW}px; height: ${videoH}px; overflow: hidden; background: #09090B; -webkit-font-smoothing: antialiased; }
.stage {
  position: relative; width: ${videoW}px; height: ${videoH}px; overflow: hidden;
  background: radial-gradient(110% 70% at 50% 44%, #151218 0%, #09090B 62%, #060608 100%);
  font-family: ${fontBody}; color: #F6F2EA;
  display: flex; flex-direction: column; align-items: center; justify-content: center;
  padding: ${isLand ? '80px 140px' : '200px 96px 330px'}; text-align: center;
}
.glow {
  position: absolute; left: 50%; top: 48%; width: 1120px; height: 1120px; margin: -560px 0 0 -560px; border-radius: 999px;
  background: radial-gradient(circle, rgba(241,222,178,0.28) 0%, rgba(200,169,106,0.12) 34%, rgba(9,9,11,0) 72%);
}
.arch-svg { position: absolute; left: 50%; top: 50%; width: ${isLand ? 840 : 920}px; height: ${isLand ? 980 : 1240}px; margin: ${isLand ? '-490px 0 0 -420px' : '-620px 0 0 -460px'}; pointer-events: none; }
.emb { position: relative; width: ${isLand ? 230 : 268}px; height: ${isLand ? 230 : 268}px; display: flex; align-items: center; justify-content: center; margin-bottom: ${isLand ? 32 : 48}px; }
.emb-halo { position: absolute; inset: -115px; border-radius: 999px; background: radial-gradient(circle, rgba(241,222,178,0.34) 0%, rgba(200,169,106,0.14) 36%, rgba(9,9,11,0) 74%); }
.emb svg { position: relative; filter: drop-shadow(0 28px 66px rgba(0,0,0,0.78)) drop-shadow(0 0 54px rgba(200,169,106,0.28)); }
.slogan {
  font-family: ${fontDisplay}; font-weight: ${isAr ? '700' : '500'}; font-size: ${isLand ? (isAr ? '52px' : '46px') : (isAr ? '46px' : '42px')};
  line-height: ${isAr ? '1.52' : '1.24'}; color: #F8F4EC; max-width: ${isLand ? 1140 : 820}px; text-shadow: 0 10px 34px rgba(0,0,0,0.52);
}
.rule {
  width: 240px; height: 1.5px; margin: ${isLand ? '30px 0 28px' : '40px 0 36px'};
  background: linear-gradient(90deg, rgba(200,169,106,0) 0%, rgba(241,222,178,0.78) 50%, rgba(200,169,106,0) 100%);
}
.links {
  display: inline-flex; align-items: center; gap: 20px; direction: ltr;
  padding: 16px 38px; border-radius: 999px;
  background: linear-gradient(135deg, rgba(28,25,21,0.88) 0%, rgba(12,12,15,0.94) 100%);
  border: 1px solid rgba(229,207,160,0.38);
  box-shadow: 0 18px 44px rgba(0,0,0,0.58), inset 0 1px 0 rgba(255,245,220,0.22);
}
.url { font-family: 'Inter', sans-serif; font-size: 28px; font-weight: 600; color: #FAF7F0; }
.sep { width: 6px; height: 6px; transform: rotate(45deg); background: #DFC48A; }
.handle { font-family: 'Inter', sans-serif; font-size: 24px; font-weight: 500; color: #E5CFA0; }
.avail { margin-top: 24px; font-size: ${isAr ? '23px' : '20px'}; color: #C8C0B2; }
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

function buildStageBgHtml({ fontCss, geom, lang, meta, emblem }) {
  const isLand = geom.format === 'landscape';
  const isAr = lang === 'ar';
  const fontDisplay = isAr ? "'Amiri', serif" : "'Newsreader', Georgia, serif";
  const fontBody = isAr ? "'Noto Sans Arabic', sans-serif" : "'Inter', sans-serif";
  const emblemSvg = isLand ? buildEmblemSvg(emblem, 96, 'stage') : '';
  const editorialHtml = isLand
    ? `<div class="ed-col" dir="${isAr ? 'rtl' : 'ltr'}" style="left:${geom.colX}px;width:${geom.colW}px;text-align:${isAr ? 'right' : 'left'};align-items:${isAr ? 'flex-end' : 'flex-start'};">
        <div class="ed-brand">
          <div class="ed-emb">${emblemSvg}</div>
          <div class="ed-kicker"><span class="diamond"></span><span>${escapeHtml(meta.kicker)}</span></div>
        </div>
        <h1 class="ed-title">${escapeHtml(meta.hook)}</h1>
        <p class="ed-sub">${escapeHtml(meta.subhook)}</p>
        <div class="ed-footer">
          <span class="ed-url">web.mishkaah.org</span>
          <span class="ed-dot"></span>
          <span class="ed-handle">@mishkaah_org</span>
        </div>
      </div>`
    : '';
  return `<!DOCTYPE html><html><head><meta charset="utf-8" /><style>
${fontCss}
* { box-sizing: border-box; margin: 0; padding: 0; }
html, body { width: ${geom.videoW}px; height: ${geom.videoH}px; overflow: hidden; background: #09090B; -webkit-font-smoothing: antialiased; }
.stage {
  position: relative; width: ${geom.videoW}px; height: ${geom.videoH}px;
  background: radial-gradient(110% 70% at ${isLand ? (isAr ? '26%' : '74%') : '50%'} 50%, #17141A 0%, #09090B 62%, #060608 100%);
  font-family: ${fontBody};
}
.glow {
  position: absolute; left: ${geom.shellX + geom.shellW / 2 - 520}px; top: ${geom.shellY + geom.shellH / 2 - 520}px;
  width: 1040px; height: 1040px; border-radius: 999px;
  background: radial-gradient(circle, rgba(223,196,138,0.22) 0%, rgba(200,169,106,0.09) 34%, rgba(9,9,11,0) 74%);
}
.arch {
  position: absolute; left: ${isLand ? (isAr ? '920px' : '80px') : '70px'}; top: ${isLand ? '20px' : '330px'};
  width: ${isLand ? '920px' : '940px'}; height: ${isLand ? '1040px' : '1260px'};
}
.floor-shadow {
  position: absolute; left: ${geom.shellX + 36}px; top: ${geom.shellY + geom.shellH - 18}px;
  width: ${geom.shellW - 72}px; height: 64px; border-radius: 999px;
  background: radial-gradient(ellipse at center, rgba(0,0,0,0.92) 0%, rgba(0,0,0,0) 74%); filter: blur(14px);
}
.phone-drop-glow {
  position: absolute; left: ${geom.shellX - 20}px; top: ${geom.shellY - 20}px;
  width: ${geom.shellW + 40}px; height: ${geom.shellH + 40}px; border-radius: 76px;
  box-shadow: 0 54px 115px rgba(0,0,0,0.88), 0 0 110px rgba(200,169,106,0.18);
  background: transparent;
}
.progress-track {
  position: absolute; left: ${geom.progX}px; width: ${geom.progW}px; top: ${geom.progY}px; height: 3px;
  background: rgba(229,207,160,0.18); border-radius: 2px;
}
.ed-col {
  position: absolute; top: 138px; height: 780px; display: flex; flex-direction: column;
}
.ed-brand {
  display: inline-flex; align-items: center; gap: 22px; margin-bottom: 34px;
}
.ed-emb svg { filter: drop-shadow(0 16px 34px rgba(0,0,0,0.68)) drop-shadow(0 0 28px rgba(200,169,106,0.22)); display: block; }
.ed-kicker {
  display: inline-flex; align-items: center; gap: 12px; font-size: ${isAr ? '26px' : '21px'}; font-weight: 600;
  color: #E5CFA0; letter-spacing: ${isAr ? '0' : '0.14em'}; text-transform: ${isAr ? 'none' : 'uppercase'};
}
.diamond { width: 8px; height: 8px; transform: rotate(45deg); background: linear-gradient(135deg, #F6E5BB, #B89655); box-shadow: 0 0 12px rgba(223,196,138,0.72); }
.ed-title {
  font-family: ${fontDisplay}; font-weight: ${isAr ? '700' : '500'}; font-size: ${isAr ? '64px' : '56px'};
  line-height: ${isAr ? '1.30' : '1.12'}; color: #FAF7F0; margin-bottom: 18px;
  text-shadow: 0 10px 34px rgba(0,0,0,0.52);
}
.ed-sub {
  font-size: ${isAr ? '27px' : '23px'}; line-height: 1.5; color: #CFC6B7; max-width: 96%;
}
.ed-footer {
  margin-top: auto; padding-bottom: 24px; display: inline-flex; align-items: center; gap: 16px; direction: ltr;
  font-family: 'Inter', sans-serif;
}
.ed-url { font-size: 23px; font-weight: 600; color: #FAF7F0; }
.ed-dot { width: 5px; height: 5px; transform: rotate(45deg); background: #DFC48A; }
.ed-handle { font-size: 21px; font-weight: 500; color: #E5CFA0; }
</style></head><body><div class="stage">
  <div class="glow"></div>
  <svg class="arch" viewBox="0 0 920 1240"><defs><linearGradient id="bgag" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#F1DEB2" stop-opacity="0.24"/><stop offset="55%" stop-color="#C8A96A" stop-opacity="0.08"/><stop offset="100%" stop-color="#8A6D38" stop-opacity="0"/></linearGradient></defs>
    <path d="M 80,500 A 380,380 0 0 1 840,500 L 840,930 A 210,210 0 0 1 630,1140 L 290,1140 A 210,210 0 0 1 80,930 Z" fill="none" stroke="url(#bgag)" stroke-width="1.3"/>
  </svg>
  <div class="floor-shadow"></div>
  <div class="phone-drop-glow"></div>
  ${editorialHtml}
  <div class="progress-track"></div>
</div></body></html>`;
}

function buildAppMaskHtml(geom) {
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

function buildBezelOverlayHtml(theme, geom) {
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
html, body { width: ${geom.videoW}px; height: ${geom.videoH}px; overflow: hidden; background: transparent; }
svg { display: block; width: ${geom.videoW}px; height: ${geom.videoH}px; }
</style></head><body>
<svg xmlns="http://www.w3.org/2000/svg" width="${geom.videoW}" height="${geom.videoH}" viewBox="0 0 ${geom.videoW} ${geom.videoH}">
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
      <rect x="0" y="0" width="${geom.videoW}" height="${geom.videoH}" fill="white"/>
      ${cutoutShape}
    </mask>
  </defs>
  <rect x="${geom.shellX - 4}" y="${geom.shellY + 132}" width="4" height="42" rx="2" fill="#463E33"/>
  <rect x="${geom.shellX - 4}" y="${geom.shellY + 206}" width="4" height="72" rx="2" fill="#39332D"/>
  <rect x="${geom.shellX - 4}" y="${geom.shellY + 296}" width="4" height="72" rx="2" fill="#39332D"/>
  <rect x="${geom.shellX + geom.shellW}" y="${geom.shellY + 240}" width="4" height="108" rx="2" fill="#463E33"/>
  <g mask="url(#cutout)">
    <rect x="${geom.shellX}" y="${geom.shellY}" width="${geom.shellW}" height="${geom.shellH}" rx="58" ry="58" fill="url(#titanium)"/>
    ${topStripHtml}
  </g>
  <rect x="${geom.shellX + 0.75}" y="${geom.shellY + 0.75}" width="${geom.shellW - 1.5}" height="${geom.shellH - 1.5}" rx="57.25" ry="57.25" fill="none" stroke="url(#rim)" stroke-width="1.5"/>
  <rect x="${geom.screenX}" y="${geom.screenY}" width="${geom.screenW}" height="${geom.screenH}" rx="${cornerR}" ry="${cornerR}" fill="none" stroke="rgba(255,255,255,0.09)" stroke-width="1"/>
  ${islandHtml}
</svg>
</body></html>`;
}

function formatStepLabel(rawStep, lang) {
  const s = String(rawStep ?? '').trim();
  if (!s) return '';
  const m = s.match(/^([0-9٠-٩]+)\s*\/\s*([0-9٠-٩]+)$/);
  if (!m) return s;
  return lang === 'ar' ? `الخطوة ${m[1]} من ${m[2]}` : `Step ${m[1]} of ${m[2]}`;
}

function buildCalloutHtml({ lang, cue, fontCss, geom }) {
  const isLand = geom.format === 'landscape';
  const isAr = lang === 'ar';
  const fontDisplay = isAr ? "'Amiri', serif" : "'Newsreader', Georgia, serif";
  const fontBody = isAr ? "'Noto Sans Arabic', sans-serif" : "'Inter', sans-serif";
  const stepText = formatStepLabel(cue.step, lang);
  const wrapStyle = isLand
    ? `position:absolute; left:${geom.colX}px; width:${geom.colW}px; top:486px; height:270px; display:flex; align-items:stretch;`
    : `position:absolute; left:96px; right:96px; top:196px; height:244px; display:flex; align-items:center; justify-content:center;`;
  const cardStyle = isLand
    ? `text-align:${isAr ? 'right' : 'left'}; align-items:${isAr ? 'flex-end' : 'flex-start'}; padding:28px 42px 30px;`
    : `text-align:center; align-items:center; padding:16px 34px 18px;`;
  return `<!DOCTYPE html><html lang="${lang}" dir="${isAr ? 'rtl' : 'ltr'}"><head><meta charset="utf-8" /><style>
${fontCss}
* { box-sizing: border-box; margin: 0; padding: 0; }
html, body { width: ${geom.videoW}px; height: ${geom.videoH}px; overflow: hidden; background: transparent; -webkit-font-smoothing: antialiased; }
.callout-wrap { ${wrapStyle} }
.callout {
  position: relative; width: 100%; border-radius: 24px;
  background: linear-gradient(180deg, rgba(24,22,20,0.90) 0%, rgba(12,12,15,0.94) 100%);
  border: 1px solid rgba(229,207,160,0.34);
  box-shadow: 0 20px 48px rgba(0,0,0,0.58), inset 0 1px 0 rgba(255,245,220,0.18);
  display: flex; flex-direction: column; justify-content: center;
  font-family: ${fontBody}; overflow: hidden; ${cardStyle}
}
.accent-line {
  position: absolute; top: 0; left: 10%; right: 10%; height: 2px;
  background: linear-gradient(90deg, rgba(246,229,187,0) 0%, rgba(246,229,187,0.88) 50%, rgba(246,229,187,0) 100%);
}
.step-row {
  display: inline-flex; align-items: center; gap: 10px;
  font-size: ${isAr ? '22px' : '20px'}; font-weight: 700; color: #F6E5BB;
  margin-bottom: 8px;
}
.step-dot { width: 8px; height: 8px; border-radius: 999px; background: #F1DEB2; box-shadow: 0 0 12px rgba(241,222,178,0.88); }
.title {
  font-family: ${fontDisplay}; font-weight: ${isAr ? '700' : '500'};
  font-size: ${isLand ? (isAr ? '54px' : '46px') : (isAr ? '52px' : '44px')}; line-height: ${isAr ? '1.28' : '1.14'};
  color: #FFFFFF; text-shadow: 0 4px 18px rgba(0,0,0,0.5); margin-bottom: 8px;
}
.sub {
  font-size: ${isLand ? (isAr ? '26px' : '22px') : (isAr ? '25px' : '22px')}; font-weight: 400; line-height: ${isAr ? '1.44' : '1.38'};
  color: #F0E8D8; max-width: 960px;
}
</style></head><body>
<div class="callout-wrap">
  <div class="callout">
    <div class="accent-line"></div>
    <div class="step-row"><span class="step-dot"></span><span>${escapeHtml(stepText)}</span></div>
    <div class="title">${escapeHtml(cue.title)}</div>
    <div class="sub">${escapeHtml(cue.pill)}</div>
  </div>
</div>
</body></html>`;
}

function buildCursorClipHtml({ gSpec }) {
  const { clipW, clipH, localX, localY, localX2, localY2, type, durS, glideS, trailOutS, winDur } = gSpec;
  const rx = localX.toFixed(1);
  const ry = localY.toFixed(1);
  const rx2 = (localX2 ?? localX).toFixed(1);
  const ry2 = (localY2 ?? localY).toFixed(1);
  const arcR = 25;
  const arcCirc = (2 * Math.PI * arcR).toFixed(3);
  return `<!DOCTYPE html><html><head><meta charset="utf-8" /><style>
* { box-sizing: border-box; margin: 0; padding: 0; }
html, body { width: ${clipW}px; height: ${clipH}px; overflow: hidden; background: transparent; }
svg { display: block; width: ${clipW}px; height: ${clipH}px; }
</style></head><body>
<svg xmlns="http://www.w3.org/2000/svg" width="${clipW}" height="${clipH}" viewBox="0 0 ${clipW} ${clipH}">
  <defs>
    <filter id="halo" x="-80%" y="-80%" width="260%" height="260%">
      <feDropShadow dx="0" dy="2" stdDeviation="3.2" flood-color="#000000" flood-opacity="0.46"/>
    </filter>
    <linearGradient id="trailGrad" x1="0" y1="0" x2="1" y2="0" gradientUnits="userSpaceOnUse">
      <stop offset="0%" stop-color="#F6E5BB" stop-opacity="0"/>
      <stop offset="100%" stop-color="#F6E5BB" stop-opacity="0.62"/>
    </linearGradient>
    <radialGradient id="bloomGrad" cx="50%" cy="50%" r="50%">
      <stop offset="0%" stop-color="#F6E5BB" stop-opacity="0.52"/>
      <stop offset="65%" stop-color="#DFC48A" stop-opacity="0.16"/>
      <stop offset="100%" stop-color="#DFC48A" stop-opacity="0"/>
    </radialGradient>
  </defs>
  <path id="trail" d="" fill="none" stroke="url(#trailGrad)" stroke-linecap="round" stroke-width="7" opacity="0"/>
  <circle id="bloom" cx="${rx}" cy="${ry}" r="20" fill="url(#bloomGrad)" opacity="0"/>
  <circle id="ripple" cx="${rx}" cy="${ry}" r="14" fill="none" stroke="#F1DEB2" stroke-width="2.6" opacity="0"/>
  <circle id="ripple2" cx="${rx}" cy="${ry}" r="14" fill="none" stroke="#C8A96A" stroke-width="1.6" opacity="0"/>
  <g id="arcGroup" opacity="0">
    <circle cx="${rx}" cy="${ry}" r="${arcR}" fill="none" stroke="rgba(0,0,0,0.34)" stroke-width="4.4"/>
    <circle cx="${rx}" cy="${ry}" r="${arcR}" fill="none" stroke="rgba(241,222,178,0.28)" stroke-width="3.0"/>
    <circle id="arcProg" cx="${rx}" cy="${ry}" r="${arcR}" fill="none" stroke="#F6E5BB" stroke-width="3.2"
      stroke-linecap="round" stroke-dasharray="${arcCirc}" stroke-dashoffset="${arcCirc}"
      transform="rotate(-90 ${rx} ${ry})"/>
  </g>
  <g id="finger" transform="translate(${rx}, ${ry})" filter="url(#halo)" opacity="0">
    <circle cx="0" cy="0" r="15.8" fill="none" stroke="rgba(22,18,14,0.48)" stroke-width="1.2"/>
    <circle cx="0" cy="0" r="14" fill="rgba(241,222,178,0.20)" stroke="#F1DEB2" stroke-width="2.9"/>
    <circle cx="0" cy="0" r="11.0" fill="none" stroke="rgba(255,250,235,0.56)" stroke-width="0.9"/>
    <circle id="dot" cx="0" cy="0" r="3.6" fill="#F6E5BB" opacity="0.94"/>
  </g>
</svg>
<script>
const TYPE = ${JSON.stringify(type)};
const X1 = ${Number(rx)}, Y1 = ${Number(ry)};
const X2 = ${Number(rx2)}, Y2 = ${Number(ry2)};
const GLIDE = ${glideS.toFixed(4)};
const DUR = ${durS.toFixed(4)};
const OUT = ${trailOutS.toFixed(4)};
const TOTAL = ${winDur.toFixed(4)};
const CIRC = ${arcCirc};
const clamp = (v, a=0, b=1) => Math.max(a, Math.min(b, v));
const seg = (t, a, b) => clamp((t - a) / Math.max(0.001, b - a));
const eo3 = x => 1 - Math.pow(1 - x, 3);
const eio3 = x => x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
const lerp = (a, b, p) => a + (b - a) * p;
const sx = X1 + (X2 >= X1 ? -20 : 20);
const sy = Y1 + 26;
window.__setTime = (t) => {
  trail.setAttribute('opacity', '0');
  bloom.setAttribute('opacity', '0');
  ripple.setAttribute('opacity', '0');
  ripple2.setAttribute('opacity', '0');
  arcGroup.setAttribute('opacity', '0');
  const enterP = eo3(seg(t, 0, GLIDE));
  const exitStart = GLIDE + DUR + (TYPE === 'tap' ? 0.14 : 0.06);
  const exitP = seg(t, exitStart, TOTAL);
  const baseOp = enterP * (1 - eo3(exitP));
  let fx = X1, fy = Y1, scale = 1.0, dotOp = 0.86;
  if (t < GLIDE) {
    fx = lerp(sx, X1, enterP);
    fy = lerp(sy, Y1, enterP);
    scale = lerp(1.12, 1.0, enterP);
  } else if (TYPE === 'tap') {
    const p = seg(t, GLIDE, GLIDE + DUR);
    scale = p < 0.42 ? lerp(1.0, 0.78, eo3(p / 0.42)) : lerp(0.78, 1.02, eo3((p - 0.42) / 0.58));
    dotOp = p < 0.45 ? 1.0 : 0.82;
    const rp = seg(t, GLIDE + 0.03, GLIDE + DUR + 0.24);
    if (rp > 0 && rp < 1) {
      const rEase = eo3(rp);
      ripple.setAttribute('cx', X1); ripple.setAttribute('cy', Y1);
      ripple.setAttribute('r', lerp(14, 52, rEase).toFixed(1));
      ripple.setAttribute('opacity', ((1 - rp) * 0.88).toFixed(3));
      const r2p = seg(t, GLIDE + 0.08, GLIDE + DUR + 0.28);
      if (r2p > 0 && r2p < 1) {
        ripple2.setAttribute('cx', X1); ripple2.setAttribute('cy', Y1);
        ripple2.setAttribute('r', lerp(12, 42, eo3(r2p)).toFixed(1));
        ripple2.setAttribute('opacity', ((1 - r2p) * 0.48).toFixed(3));
      }
      bloom.setAttribute('cx', X1); bloom.setAttribute('cy', Y1);
      bloom.setAttribute('r', lerp(16, 36, rEase).toFixed(1));
      bloom.setAttribute('opacity', ((1 - rp) * 0.65).toFixed(3));
    }
  } else if (TYPE === 'long_press') {
    const p = seg(t, GLIDE, GLIDE + DUR);
    const pressDown = eo3(seg(t, GLIDE, GLIDE + 0.12));
    scale = lerp(1.0, 0.82, pressDown);
    if (p < 1.0) {
      arcGroup.setAttribute('opacity', pressDown.toFixed(3));
      arcProg.setAttribute('stroke-dashoffset', (CIRC * (1 - p)).toFixed(2));
      bloom.setAttribute('cx', X1); bloom.setAttribute('cy', Y1);
      bloom.setAttribute('r', lerp(18, 28, p).toFixed(1));
      bloom.setAttribute('opacity', (pressDown * 0.35).toFixed(3));
    } else {
      const bp = seg(t, GLIDE + DUR, TOTAL);
      const bEase = eo3(bp);
      scale = lerp(0.82, 1.08, bEase);
      arcGroup.setAttribute('opacity', (1 - bp).toFixed(3));
      arcProg.setAttribute('stroke-dashoffset', '0');
      bloom.setAttribute('cx', X1); bloom.setAttribute('cy', Y1);
      bloom.setAttribute('r', lerp(20, 58, bEase).toFixed(1));
      bloom.setAttribute('opacity', ((1 - bp) * 0.90).toFixed(3));
      ripple.setAttribute('cx', X1); ripple.setAttribute('cy', Y1);
      ripple.setAttribute('r', lerp(24, 56, bEase).toFixed(1));
      ripple.setAttribute('opacity', ((1 - bp) * 0.92).toFixed(3));
    }
  } else if (TYPE === 'swipe') {
    const p = seg(t, GLIDE, GLIDE + DUR);
    const m = eio3(p);
    fx = lerp(X1, X2, m); fy = lerp(Y1, Y2, m);
    const press = p < 1.0 ? 1.0 : (1 - eo3(seg(t, GLIDE + DUR, GLIDE + DUR + 0.16)));
    scale = lerp(1.0, 0.82, press);
    const tp = Math.max(0, m - 0.42);
    const tx0 = lerp(X1, X2, tp), ty0 = lerp(Y1, Y2, tp);
    const trailFade = p < 1.0 ? clamp(p / 0.14) : (1 - eo3(seg(t, GLIDE + DUR, TOTAL)));
    if (Math.hypot(fx - tx0, fy - ty0) > 2 && trailFade > 0.01) {
      trailGrad.setAttribute('x1', tx0.toFixed(1)); trailGrad.setAttribute('y1', ty0.toFixed(1));
      trailGrad.setAttribute('x2', fx.toFixed(1)); trailGrad.setAttribute('y2', fy.toFixed(1));
      trail.setAttribute('d', 'M ' + tx0.toFixed(1) + ',' + ty0.toFixed(1) + ' L ' + fx.toFixed(1) + ',' + fy.toFixed(1));
      trail.setAttribute('opacity', (trailFade * 0.92).toFixed(3));
    }
  }
  finger.setAttribute('transform', 'translate(' + fx.toFixed(1) + ',' + fy.toFixed(1) + ') scale(' + scale.toFixed(3) + ')');
  finger.setAttribute('opacity', baseOp.toFixed(3));
  dot.setAttribute('opacity', dotOp.toFixed(3));
};
window.__setTime(0);
</script></body></html>`;
}

function buildCursorMiniClipSpecs(gestures, geom, liveDur) {
  if (!Array.isArray(gestures) || gestures.length === 0) return [];
  const specs = [];
  for (let idx = 0; idx < gestures.length; idx++) {
    const g = gestures[idx];
    const type = g.type === 'long_press' ? 'long_press' : g.type === 'swipe' ? 'swipe' : 'tap';
    const x1 = Math.max(0, Math.min(geom.appW, g.x * geom.appW));
    const y1 = Math.max(0, Math.min(geom.appH, g.y * geom.appH));
    const x2 = type === 'swipe' ? Math.max(0, Math.min(geom.appW, (g.x2 ?? g.x) * geom.appW)) : x1;
    const y2 = type === 'swipe' ? Math.max(0, Math.min(geom.appH, (g.y2 ?? g.y) * geom.appH)) : y1;
    const glideS = type === 'tap' ? 0.22 : 0.26;
    const durS = Math.max(0.24, Number(g.dur_s) || (type === 'long_press' ? 0.72 : type === 'swipe' ? 0.42 : 0.26));
    const trailOutS = type === 'long_press' ? 0.36 : type === 'swipe' ? 0.26 : 0.34;
    const winStart = Math.max(0.0, Number(g.t) - glideS);
    const winEnd = Math.min(liveDur, Number(g.t) + durS + trailOutS);
    if (winEnd - winStart < 0.12) continue;
    const pad = type === 'long_press' ? 74 : type === 'swipe' ? 52 : 68;
    const minX = Math.max(0, Math.floor(Math.min(x1, x2) - pad) & ~1);
    const minY = Math.max(0, Math.floor(Math.min(y1, y2) - pad) & ~1);
    const maxX = Math.min(geom.appW, Math.ceil(Math.max(x1, x2) + pad + 26) & ~1);
    const maxY = Math.min(geom.appH, Math.ceil(Math.max(y1, y2) + pad + 32) & ~1);
    const clipW = Math.max(32, maxX - minX);
    const clipH = Math.max(32, maxY - minY);
    specs.push({
      idx, type, winStart, winEnd, winDur: winEnd - winStart,
      glideS: Math.min(glideS, Math.max(0.04, Number(g.t) - winStart)),
      durS, trailOutS, clipX: minX, clipY: minY, clipW, clipH,
      localX: x1 - minX, localY: y1 - minY, localX2: x2 - minX, localY2: y2 - minY,
    });
  }
  return specs;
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

function renderAssetsWithPlaywright({ pythonBin, ffmpegBin, jobs, videoJobs, cursorJobs = [] }) {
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
        page.wait_for_timeout(60)
        page.screenshot(path=j["png"], omit_background=j["transparent"], animations="allow")

    for vj in cfg["videoJobs"]:
        fps = vj["fps"]
        dur = vj["dur"]
        vw = int(vj.get("width", 1080))
        vh = int(vj.get("height", 1920))
        page.set_viewport_size({"width": vw, "height": vh})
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
        page.wait_for_timeout(60)
        for i in range(total):
            t = i / fps
            page.evaluate(f"window.__setTime({t:.6f})")
            ff.stdin.write(page.screenshot(type="jpeg", quality=96, animations="allow"))
        ff.stdin.close()
        err = ff.stderr.read().decode("utf-8", errors="replace")
        if ff.wait() != 0:
            raise RuntimeError(f"ffmpeg failed for {vj['mp4']}: {err}")

    for cj in cfg.get("cursorJobs", []):
        fps = cj["fps"]
        dur = cj["dur"]
        cw = int(cj["width"])
        ch = int(cj["height"])
        total = max(1, round(fps * dur))
        page.set_viewport_size({"width": cw, "height": ch})
        cmd = [
            ffmpeg_bin, "-y",
            "-f", "image2pipe", "-vcodec", "png", "-r", str(fps), "-i", "-",
            "-c:v", "qtrle", "-pix_fmt", "argb",
            "-t", f"{dur:.3f}", cj["mov"]
        ]
        ff = subprocess.Popen(cmd, stdin=subprocess.PIPE, stdout=subprocess.DEVNULL, stderr=subprocess.PIPE)
        page.goto(Path(cj["html"]).as_uri(), wait_until="load")
        for i in range(total):
            t = i / fps
            page.evaluate(f"window.__setTime({t:.6f})")
            ff.stdin.write(page.screenshot(type="png", omit_background=True))
        ff.stdin.close()
        err = ff.stderr.read().decode("utf-8", errors="replace")
        if ff.wait() != 0:
            raise RuntimeError(f"ffmpeg cursor failed for {cj['mov']}: {err}")

    browser.close()
`;
  return new Promise((resolvePromise, rejectPromise) => {
    const child = spawn(pythonBin, ['-c', py], { stdio: ['pipe', 'inherit', 'inherit'] });
    child.on('error', rejectPromise);
    child.on('close', (code) => {
      if (code === 0) resolvePromise();
      else rejectPromise(new Error(`Playwright asset renderer failed (code ${code})`));
    });
    child.stdin.write(JSON.stringify({ ffmpeg_bin: ffmpegBin, jobs, videoJobs, cursorJobs }));
    child.stdin.end();
  });
}

function buildContactSheet({ pythonBin, ffmpegBin, mp4Path, sheetPath, totalDur, cueData, scenario, lang, fontCssPath, fps }) {
  const liveStart = HOOK_DUR - XFADE_DUR;
  const liveDur = cueData.duration_s;
  const stingStart = liveStart + liveDur - XFADE_DUR;
  const srcLabel = cueData.driver === 'flutter-integration-test'
    ? 'Flutter integration_test (1.0x iOS Simulator)'
    : cueData.source === 'ios-simulator'
      ? 'native iOS Simulator (1.0x)'
      : 'live https://web.mishkaah.org';

  const qaPoints = Array.isArray(cueData.qa_timestamps) && cueData.qa_timestamps.length > 0
    ? cueData.qa_timestamps
    : (Array.isArray(cueData.qa_points) ? cueData.qa_points : []);
  let middleSpecs = [];
  if (qaPoints.length >= 6) {
    for (let k = 0; k < 6; k++) {
      const idx = Math.round((k * (qaPoints.length - 1)) / 5);
      const qp = qaPoints[idx];
      const lbl = qp.label || qp.lbl || 'Live';
      middleSpecs.push({
        t: Math.max(liveStart + 0.1, Math.min(stingStart - 0.1, liveStart + Number(qp.t))),
        lbl: `${lbl} · 0${k + 2}`,
      });
    }
  } else {
    for (let k = 0; k < qaPoints.length; k++) {
      const qp = qaPoints[k];
      const lbl = qp.label || qp.lbl || 'Live';
      middleSpecs.push({
        t: Math.max(liveStart + 0.1, Math.min(stingStart - 0.1, liveStart + Number(qp.t))),
        lbl,
      });
    }
    while (middleSpecs.length < 6) {
      const frac = (middleSpecs.length + 1) / 7;
      middleSpecs.push({
        t: Math.min(stingStart - 0.15, liveStart + liveDur * frac),
        lbl: 'Live',
      });
    }
    middleSpecs.sort((a, b) => a.t - b.t);
    middleSpecs = middleSpecs.slice(0, 6).map((ms, idx) => ({
      t: ms.t,
      lbl: `${ms.lbl} · 0${idx + 2}`,
    }));
  }

  const sampleSpecs = [
    { t: Math.min(1.0, HOOK_DUR * 0.58), lbl: 'Hook · 01' },
    ...middleSpecs,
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
<div class="hdr"><div class="title">{cfg["title"]}</div><div class="meta">{cfg["subtitle"]} · 8-frame action-aligned QA</div></div>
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
        pg.wait_for_timeout(60)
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
        ffmpeg_bin: ffmpegBin, mp4_path: mp4Path, sheet_path: sheetPath,
        font_css_path: fontCssPath, samples: sampleSpecs,
        title: `${scenario} · ${lang.toUpperCase()}`,
        subtitle: `1080×1920 · ${fps}fps · ${totalDur.toFixed(1)}s · ${srcLabel}`,
      })
    );
    child.stdin.end();
  });
}

async function renderFormat({ format, scenario, lang, cueData, appMp4, meta, outDir, fps, audio, ffmpegBin, pythonBin, emblem, slogans, fontCss }) {
  const source = cueData.source || 'ios-simulator';
  const geom = computeStageGeometry({
    format, source, lang,
    recW: Number(cueData.width) || 1206,
    recH: Number(cueData.height) || 2622,
  });
  const liveDur = Number(cueData.duration_s);
  const cues = Array.isArray(cueData.cues) ? cueData.cues : [];
  const themeEvents = Array.isArray(cueData.theme_events) && cueData.theme_events.length > 0
    ? cueData.theme_events
    : [{ t: 0, theme: cueData.initial_theme || 'light' }];
  const tag = format === 'landscape' ? '16x9' : '9x16';
  const workDir = mkdtempSync(join(tmpdir(), `mishkaah-live-${scenario}-${lang}-${tag}-`));
  const fontCssPath = join(workDir, 'fonts.css');
  writeFileSync(fontCssPath, fontCss, 'utf8');

  try {
    const hookHtml = join(workDir, 'hook.html');
    const stingHtml = join(workDir, 'sting.html');
    const bgHtml = join(workDir, 'stage_bg.html');
    const bezelLightHtml = join(workDir, 'bezel_light.html');
    const bezelDarkHtml = join(workDir, 'bezel_dark.html');
    const appMaskHtml = join(workDir, 'app_mask.html');

    writeFileSync(hookHtml, buildHookHtml({ lang, meta, emblem, fontCss, videoW: geom.videoW, videoH: geom.videoH }), 'utf8');
    writeFileSync(stingHtml, buildStingHtml({ lang, slogan: slogans[lang], emblem, fontCss, videoW: geom.videoW, videoH: geom.videoH }), 'utf8');
    writeFileSync(bgHtml, buildStageBgHtml({ fontCss, geom, lang, meta, emblem }), 'utf8');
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
      { html: bgHtml, png: stageBgPng, transparent: false, width: geom.videoW, height: geom.videoH },
      { html: bezelLightHtml, png: bezelLightPng, transparent: true, width: geom.videoW, height: geom.videoH },
      { html: bezelDarkHtml, png: bezelDarkPng, transparent: true, width: geom.videoW, height: geom.videoH },
      { html: appMaskHtml, png: appMaskPng, transparent: false, width: geom.appW, height: geom.appH },
    ];
    const calloutPngs = [];
    for (let i = 0; i < cues.length; i++) {
      const ch = join(workDir, `callout_${i}.html`);
      const cp = join(workDir, `callout_${i}.png`);
      writeFileSync(ch, buildCalloutHtml({ lang, cue: cues[i], fontCss, geom }), 'utf8');
      jobs.push({ html: ch, png: cp, transparent: true, width: geom.videoW, height: geom.videoH });
      calloutPngs.push(cp);
    }

    const cursorSpecs = buildCursorMiniClipSpecs(cueData.gestures, geom, liveDur);
    const cursorJobs = cursorSpecs.map((cs) => {
      const ch = join(workDir, `cursor_${cs.idx}.html`);
      const cm = join(workDir, `cursor_${cs.idx}.mov`);
      writeFileSync(ch, buildCursorClipHtml({ gSpec: cs }), 'utf8');
      return { html: ch, mov: cm, fps, dur: cs.winDur, width: cs.clipW, height: cs.clipH, spec: cs };
    });

    process.stdout.write(`[2/4] [${tag}] Rendering ${geom.videoW}x${geom.videoH} assets, ${cues.length} callouts, ${cursorJobs.length} cursor clips ...\n`);
    await renderAssetsWithPlaywright({
      pythonBin,
      ffmpegBin,
      jobs,
      videoJobs: [
        { html: hookHtml, mp4: hookMp4, fps, dur: HOOK_DUR, width: geom.videoW, height: geom.videoH },
        { html: stingHtml, mp4: stingMp4, fps, dur: STING_DUR, width: geom.videoW, height: geom.videoH },
      ],
      cursorJobs,
    });

    process.stdout.write(`[3/4] [${tag}] Compositing ${fps}fps ${geom.videoW}x${geom.videoH} via FFmpeg ...\n`);
    const showcaseMp4 = join(workDir, 'showcase.mp4');
    const scArgs = [
      '-y',
      '-loop', '1', '-t', liveDur.toFixed(3), '-i', stageBgPng,
      '-i', appMp4,
      '-loop', '1', '-t', liveDur.toFixed(3), '-i', bezelLightPng,
      '-loop', '1', '-t', liveDur.toFixed(3), '-i', bezelDarkPng,
      '-loop', '1', '-t', liveDur.toFixed(3), '-i', appMaskPng,
    ];
    for (const cp of calloutPngs) scArgs.push('-loop', '1', '-t', liveDur.toFixed(3), '-i', cp);
    const cursorBaseIdx = 5 + calloutPngs.length;
    for (const cj of cursorJobs) scArgs.push('-i', cj.mov);

    const filters = [];
    // Overlay cursor mini-clips inside app viewport BEFORE app_mask.png alphamerge!
    filters.push(`[1:v]fps=${fps},scale=${geom.appW}:${geom.appH}:flags=lanczos,format=rgba,trim=0:${liveDur.toFixed(3)},setpts=PTS-STARTPTS[app_base]`);
    let appCur = 'app_base';
    for (let j = 0; j < cursorJobs.length; j++) {
      const inpIdx = cursorBaseIdx + j;
      const cs = cursorJobs[j].spec;
      const cLbl = `cur${j}`;
      const nextApp = `app_g${j}`;
      filters.push(`[${inpIdx}:v]fps=${fps},format=rgba,setpts=PTS-STARTPTS+${cs.winStart.toFixed(4)}/TB[${cLbl}]`);
      filters.push(`[${appCur}][${cLbl}]overlay=x=${cs.clipX}:y=${cs.clipY}:eof_action=pass:enable='between(t,${cs.winStart.toFixed(4)},${cs.winEnd.toFixed(4)})'[${nextApp}]`);
      appCur = nextApp;
    }
    filters.push(`[4:v]fps=${fps},scale=${geom.appW}:${geom.appH}:flags=lanczos,format=gray,trim=0:${liveDur.toFixed(3)},setpts=PTS-STARTPTS[app_mask]`);
    filters.push(`[${appCur}][app_mask]alphamerge[app_round]`);
    filters.push(`[0:v]fps=${fps},format=rgba[bg]`);
    filters.push(`[bg][app_round]overlay=${geom.appX}:${geom.appY}:shortest=1[v_app]`);

    const initialTheme = themeEvents[0]?.theme === 'dark' ? 'dark' : 'light';
    const bzIdx = initialTheme === 'dark' ? 3 : 2;
    filters.push(`[${bzIdx}:v]fps=${fps},format=rgba[bz_base]`);
    filters.push(`[v_app][bz_base]overlay=0:0:shortest=1[v_bz]`);

    const isAr = lang === 'ar';
    const progExpr = isAr
      ? `${geom.progW}-${geom.progW}*min(1,t/${liveDur.toFixed(3)})`
      : `-${geom.progW}+${geom.progW}*min(1,t/${liveDur.toFixed(3)})`;
    filters.push(`color=c=0x000000@0.0:s=${geom.progW}x3:r=${fps}:d=${liveDur.toFixed(3)},format=rgba[ptrack]`);
    filters.push(`color=c=0xDFC48A@0.92:s=${geom.progW}x3:r=${fps}:d=${liveDur.toFixed(3)},format=rgba[pbar]`);
    filters.push(`[ptrack][pbar]overlay=x='${progExpr}':y=0:eval=frame[panim]`);
    filters.push(`[v_bz][panim]overlay=${geom.progX}:${geom.progY}:shortest=1[v_pb]`);

    let cur = 'v_pb';
    for (let i = 0; i < cues.length; i++) {
      const inpIdx = 5 + i;
      const tStart = Math.max(0.0, Number(cues[i].t) + (i === 0 ? 0.0 : 0.06));
      const rawEnd = i < cues.length - 1 ? Math.max(tStart + 0.5, Number(cues[i + 1].t) - 0.06) : liveDur;
      const tEnd = Math.min(liveDur, rawEnd);
      const fadeInD = Math.min(0.28, (tEnd - tStart) * 0.22);
      const fadeOutD = i < cues.length - 1 ? Math.min(0.26, (tEnd - tStart) * 0.20) : 0.24;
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
      '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '14',
      '-t', liveDur.toFixed(3),
      showcaseMp4
    );
    await runCmd(ffmpegBin, scArgs, `ffmpeg showcase composite (${tag})`);

    const totalDur = HOOK_DUR + liveDur + STING_DUR - 2 * XFADE_DUR;
    const off1 = HOOK_DUR - XFADE_DUR;
    const off2 = off1 + liveDur - XFADE_DUR;
    const finalMp4 = join(outDir, `${scenario}-${lang}-${tag}.mp4`);

    const finalArgs = ['-y', '-i', hookMp4, '-i', showcaseMp4, '-i', stingMp4];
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
      '-map', '[vout]', '-map', '[aout]',
      '-c:v', 'libx264', '-pix_fmt', 'yuv420p',
      '-color_range', 'tv', '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709',
      '-crf', '17', '-preset', 'medium',
      '-c:a', 'aac', '-b:a', audio ? '192k' : '128k',
      '-movflags', '+faststart',
      '-t', totalDur.toFixed(3),
      finalMp4
    );
    await runCmd(ffmpegBin, finalArgs, `ffmpeg master encode (${tag})`);

    let qaPath = '';
    if (format === 'vertical') {
      qaPath = join(outDir, `${scenario}-${lang}-contact-sheet.png`);
      process.stdout.write(`[4/4] [${tag}] Generating 8-frame action-aligned QA contact sheet ...\n`);
      await buildContactSheet({
        pythonBin, ffmpegBin, mp4Path: finalMp4, sheetPath: qaPath,
        totalDur, cueData, scenario, lang, fontCssPath, fps,
      });
    } else {
      qaPath = join(outDir, `${scenario}-${lang}-16x9-thumb.png`);
      const qaPts = Array.isArray(cueData.qa_timestamps) ? cueData.qa_timestamps : [];
      const midPt = qaPts.length > 0 ? qaPts[Math.min(qaPts.length - 1, Math.floor(qaPts.length / 2))] : null;
      const thumbT = midPt ? Math.max(off1 + 0.4, Math.min(off2 - 0.4, off1 + Number(midPt.t))) : off1 + liveDur * 0.45;
      process.stdout.write(`[4/4] [${tag}] Extracting landscape QA thumbnail @ ${thumbT.toFixed(2)}s ...\n`);
      await runCmd(
        ffmpegBin,
        ['-y', '-ss', thumbT.toFixed(3), '-i', finalMp4, '-frames:v', '1', '-q:v', '2', qaPath],
        'ffmpeg landscape thumb'
      );
    }

    const sizeMb = (statSync(finalMp4).size / (1024 * 1024)).toFixed(2);
    process.stdout.write(`DONE [${tag}]: ${finalMp4} (${sizeMb} MB, ${totalDur.toFixed(2)}s, ${fps}fps)\n`);
    process.stdout.write(`QA   [${tag}]: ${qaPath}\n`);
    return { format, tag, finalMp4, qaPath, totalDur, sizeMb };
  } finally {
    rmSync(workDir, { recursive: true, force: true });
  }
}

async function renderOneScenario({ scenario, lang, target, format, fps, audio, outDir, skipRecord, url, ffmpegBin, pythonBin, emblem, slogans, fontCss }) {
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
    } else if (target === 'ios') {
      await runCmd(
        pythonBin,
        [RECORD_IOS_SCRIPT, '--scenario', scenario, '--lang', lang, '--out-dir', recDir, '--fps', String(fps)],
        `_record_native_ios_demo.py (${scenario}:${lang})`
      );
    } else {
      await runCmd(
        pythonBin,
        [RECORD_FLUTTER_SCRIPT, '--scenario', scenario, '--lang', lang, '--out-dir', recDir, '--fps', String(fps)],
        `_record_flutter_demo.py (${scenario}:${lang})`
      );
    }
  } else {
    process.stdout.write(`\n[1/4] Reusing cached live recording: ${appMp4}\n`);
  }

  const cueData = JSON.parse(readFileSync(cuesPath, 'utf8'));
  assertNoForbiddenPhrases(cueData.cues, `cues ${scenario}:${lang}`);

  const formats = format === 'both' ? ['vertical', 'landscape'] : [format];
  const outputs = [];
  for (const fmt of formats) {
    outputs.push(
      await renderFormat({
        format: fmt, scenario, lang, cueData, appMp4, meta, outDir, fps, audio,
        ffmpegBin, pythonBin, emblem, slogans, fontCss,
      })
    );
  }
  return outputs;
}

function parseArgs(argv) {
  const args = {
    scenario: '',
    lang: 'ar',
    target: 'flutter',
    format: 'both',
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
      case '--format': args.format = next().toLowerCase(); break;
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
      `Usage: node generate_live_reel.mjs --scenario <name|all> [--lang ar|en] [--target flutter|ios|web] [--format vertical|landscape|both] [--fps 60|30] [--audio <path>] [--out-dir <dir>] [--skip-record]\n` +
      `Scenarios: ${Object.keys(SCENARIO_META).join(', ')}\n`
    );
    if (!args.help) process.exitCode = 1;
    return;
  }
  if (args.lang !== 'ar' && args.lang !== 'en') throw new Error(`Invalid --lang "${args.lang}".`);
  if (!['flutter', 'ios', 'web'].includes(args.target)) throw new Error(`Invalid --target "${args.target}".`);
  if (!['vertical', 'landscape', 'both'].includes(args.format)) throw new Error(`Invalid --format "${args.format}".`);
  if (args.audio && !existsSync(args.audio)) throw new Error(`Audio file not found: ${args.audio}`);

  const ffmpegBin = findBinary(['/opt/homebrew/bin/ffmpeg', '/usr/local/bin/ffmpeg', '/usr/bin/ffmpeg'], 'ffmpeg');
  const pythonBin = findBinary(['/opt/homebrew/opt/python@3.14/bin/python3.14'], 'Python 3.14 with Playwright');
  const emblem = loadCanonicalEmblemSvgData();
  const slogans = loadCanonicalSlogans();
  const fontCss = buildFontFaceCss();

  const list = args.scenario === 'all' ? Object.keys(SCENARIO_META) : [args.scenario];
  for (const scenario of list) {
    await renderOneScenario({
      scenario, lang: args.lang, target: args.target, format: args.format, fps: args.fps,
      audio: args.audio, outDir: args.outDir, skipRecord: args.skipRecord, url: args.url,
      ffmpegBin, pythonBin, emblem, slogans, fontCss,
    });
  }
}

if (import.meta.url === pathToFileURL(process.argv[1] || '').href) {
  main().catch((err) => {
    process.stderr.write(`Error: ${err?.message ?? String(err)}\n`);
    process.exitCode = 1;
  });
}
