#!/usr/bin/env node
/**
 * Production-grade automated Reels / Shorts video generator for Mishkaah (1080x1920 MP4).
 *
 * Brand System v2.4 invariants enforced in every frame:
 *   - Canonical updated slogan only:
 *       AR: مِسَاحَتُكَ لِلعُلُومِ الإِسْلَامِيَّةِ المَوْثُوقَة
 *       EN: Your home for trusted Islamic knowledge
 *   - Standalone Arch Niche Emblem only (contour + calligraphy loaded verbatim from
 *     landing/public/brand/favicon.svg). Zero inner circle, zero duplicate wordmark.
 *   - Strict monolingual UI chrome (--lang ar OR --lang en). Only web.mishkaah.org,
 *     @mishkaah_org, and real in-screenshot UI text may differ.
 *   - Reels/Shorts safe zones: top >= 180px, bottom >= 320px, sides >= 96px.
 *   - No "Wave 1", no dev jargon, no premature stable/store launch claims.
 *
 * Pipeline:
 *   Node ESM -> offline HTML/CSS/SVG with bundled @fontsource WOFF2 + real Preview 4
 *   WebP screenshots -> Python Playwright deterministic frame stepping
 *   (window.__setTime(t)) -> PNG pipe -> ffmpeg (libx264, yuv420p, crf 17, faststart,
 *   48kHz stereo AAC) + 6-frame high-res QA contact sheet PNG.
 *
 * Usage:
 *   node /Users/elkattan/Developer/personal/mishkaah/brand/marketing/scripts/generate_reel.mjs \
 *     --id bilingual-fast-search --lang ar
 *   node /Users/elkattan/Developer/personal/mishkaah/brand/marketing/scripts/generate_reel.mjs \
 *     --id hisn-adhkar-daily-sources --lang ar --fps 30 --duration 15
 *   node /Users/elkattan/Developer/personal/mishkaah/brand/marketing/scripts/generate_reel.mjs \
 *     --id bilingual-fast-search --lang en --audio /path/to/ambient.mp3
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
import { dirname, isAbsolute, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);
const MARKETING_DIR = resolve(__dirname, '..');
const REPO_ROOT = resolve(MARKETING_DIR, '..', '..');
const DEFAULT_QUEUE_PATH = join(MARKETING_DIR, 'content_queue.json');
const DEFAULT_OUT_DIR = join(MARKETING_DIR, 'output', 'reels');
const SCREENS_DIR = join(REPO_ROOT, 'landing', 'public', 'screens');
const FONTSOURCE_DIR = join(REPO_ROOT, 'landing', 'node_modules', '@fontsource');
const FAVICON_SVG_PATH = join(REPO_ROOT, 'landing', 'public', 'brand', 'favicon.svg');

const VIDEO_W = 1080;
const VIDEO_H = 1920;

const CANONICAL_ARCH_PATH =
  'M 8,256 A 248,248 0 0 1 504,256 L 504,376 A 128,128 0 0 1 376,504 L 136,504 A 128,128 0 0 1 8,376 Z';

const CANONICAL_SLOGAN = {
  ar: 'مِسَاحَتُكَ لِلعُلُومِ الإِسْلَامِيَّةِ المَوْثُوقَة',
  en: 'Your home for trusted Islamic knowledge',
};

const AVAILABILITY_NOTE = {
  ar: 'نسخة الويب متاحة الآن · الجوال في تجربة مغلقة',
  en: 'Live on Web · Mobile in closed preview',
};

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
  'بسلاسة',
  'حركة سلسة',
  'smooth transitions',
  'smoothly',
  'fluid animations',
];

const CONTACT_SAMPLE_RATIOS = [1.4 / 15, 4.5 / 15, 7.2 / 15, 9.8 / 15, 11.4 / 15, 14.0 / 15];

// Built-in editorial reel presets so every post renders with crisp, strictly monolingual
// hooks, real screenshot pairings, and calibrated callouts (even independent of queue edits).
const REEL_PRESETS = {
  'bilingual-fast-search': {
    ar: {
      kicker: 'البحث الفوري',
      hook: 'البحث في المصادر الموثّقة\nبالعربية والإنجليزية',
      subhook: 'بحثٌ مباشرٌ وبالجذر اللغوي من النصوص الموثّقة وحدها',
      scene2Title: 'نتائج دقيقة في لحظة',
      scene2Pill: '١١٤ سورة · أكثر من ١٣٠ مدخلاً مشهوراً',
      scene2Screen: 'search-dark.webp',
      scene2Theme: 'dark',
      scene3Title: 'انتقال مباشر إلى السورة أو الآية',
      scene3Pill: 'بحثٌ بالجذر اللغوي عبر القرآن الكريم',
      scene3Screen: 'en/search-light.webp',
      scene3Theme: 'light',
    },
    en: {
      kicker: 'Instant Search',
      hook: 'Search verified sources.\nArabic and English.',
      subhook: 'Direct jumps and root search grounded in verified texts.',
      scene2Title: 'Direct jumps in milliseconds',
      scene2Pill: '114 Surahs · 130+ direct entries',
      scene2Screen: 'search-dark.webp',
      scene2Theme: 'dark',
      scene3Title: 'Arabic and English together',
      scene3Pill: 'Root concordance across the Quran',
      scene3Screen: 'en/search-light.webp',
      scene3Theme: 'light',
    },
  },
  'hisn-adhkar-daily-sources': {
    ar: {
      kicker: 'الأذكار اليومية',
      hook: 'الأذكار اليومية\nبخطّ المصحف وتخريجها',
      subhook: '٢١ باباً من حصن المسلم في صفحة صافية بلا إعلانات',
      scene2Title: 'قراءة واضحة في ضوء النهار',
      scene2Pill: '٢١ باباً · ٢٥٧ ذكراً موثّقاً',
      scene2Screen: 'adhkar-light.webp',
      scene2Theme: 'light',
      scene3Title: 'مظهر داكن بعدّاد مستقل',
      scene3Pill: 'التخريج الصحيح والفضل المأثور بلمسة',
      scene3Screen: 'adhkar-dark.webp',
      scene3Theme: 'dark',
    },
    en: {
      kicker: 'Daily Adhkar',
      hook: 'Daily Adhkar in your\nMushaf script.',
      subhook: '21 Hisn al-Muslim chapters on an ad-free page.',
      scene2Title: 'Calm daylight clarity',
      scene2Pill: '21 chapters · 257 verified Adhkar',
      scene2Screen: 'adhkar-light.webp',
      scene2Theme: 'light',
      scene3Title: 'Restful dark mode with sources',
      scene3Pill: 'Separate morning & evening counters',
      scene3Screen: 'adhkar-dark.webp',
      scene3Theme: 'dark',
    },
  },
  'hadith-riwayat-isnad': {
    ar: {
      kicker: 'السنة النبوية',
      hook: 'الحديث الواحد\nبرواياته وأسانيده',
      subhook: 'اطوِ الإسناد عند القراءة، أو افتحه للتحقيق بلمسة',
      scene2Title: 'متن صافٍ بلا تشتّت',
      scene2Pill: 'أكثر من ٧٢ ألف حديث · ١٤ ديواناً',
      scene2Screen: 'library-light.webp',
      scene2Theme: 'light',
      scene3Title: 'قراءة داكنة في جوف الليل',
      scene3Pill: 'روايات مرتبطة في صفحة واحدة',
      scene3Screen: 'library-dark.webp',
      scene3Theme: 'dark',
    },
    en: {
      kicker: 'Hadith Study',
      hook: 'One Hadith.\nAll its narrations.',
      subhook: 'Fold the chain for reflection, unfold it for study.',
      scene2Title: 'Clear light reading view',
      scene2Pill: '72k+ Hadiths · 14 verified collections',
      scene2Screen: 'library-light.webp',
      scene2Theme: 'light',
      scene3Title: 'Deep obsidian night reading',
      scene3Pill: 'Parallel narrations kept together',
      scene3Screen: 'library-dark.webp',
      scene3Theme: 'dark',
    },
  },
  'unified-library-60-books': {
    ar: {
      kicker: 'المكتبة الشرعية',
      hook: 'المكتبة الشرعية\nفي موضعٍ واحد',
      subhook: 'أكثر من ٦٠ كتاباً تراثياً و١٤ ديواناً للحديث',
      scene2Title: 'كل علومك مرتّبة بهدوء',
      scene2Pill: '١٢ علماً · ٩ تفاسير · ٧ معاجم',
      scene2Screen: 'library-dark.webp',
      scene2Theme: 'dark',
      scene3Title: 'مظهر نهاري ووضع ليلي متكامل',
      scene3Pill: 'عودة فورية إلى نفس السطر',
      scene3Screen: 'library-light.webp',
      scene3Theme: 'light',
    },
    en: {
      kicker: 'Unified Library',
      hook: 'Your classical library.\nIn one place.',
      subhook: '60+ classical books and 14 Hadith collections together.',
      scene2Title: 'Organized across every science',
      scene2Pill: '12 sciences · 9 Tafseers · 7 lexicons',
      scene2Screen: 'library-dark.webp',
      scene2Theme: 'dark',
      scene3Title: 'Light and dark themes in harmony',
      scene3Pill: 'Return straight to your exact line',
      scene3Screen: 'library-light.webp',
      scene3Theme: 'light',
    },
  },
  'tahajjud-zoom-8-riwayat': {
    ar: {
      kicker: 'المصحف المدمج',
      hook: 'تكبيرٌ واضح حتى ٤٠٠٪\nمع ٨ روايات متواترة',
      subhook: '١١ تخطيطاً معتمداً و٦ خطوط عربية أصيلة بلا إعلانات',
      scene2Title: 'وضوحٌ نقيّ في النهار',
      scene2Pill: '٨ روايات · ٦ خطوط أصيلة',
      scene2Screen: 'mushaf-light.webp',
      scene2Theme: 'light',
      scene3Title: 'مظهر داكن للقراءة عن بُعد',
      scene3Pill: 'تكبير حتى ٤٠٠٪ على الشاشات الكبيرة',
      scene3Screen: 'mushaf-dark.webp',
      scene3Theme: 'dark',
    },
    en: {
      kicker: 'Built-in Mushaf',
      hook: 'Clear magnification up to 400%.\nEight Mutawatir Riwayat.',
      subhook: '11 verified layouts and 6 classic scripts, free of ads.',
      scene2Title: 'Pure daylight typography',
      scene2Pill: '8 Riwayat · 6 classic scripts',
      scene2Screen: 'mushaf-light.webp',
      scene2Theme: 'light',
      scene3Title: 'Calm obsidian dark mode',
      scene3Pill: 'Up to 400% zoom on wide screens',
      scene3Screen: 'mushaf-dark.webp',
      scene3Theme: 'dark',
    },
  },
  'linked-verse-study-context': {
    ar: {
      kicker: 'دراسة الآية',
      hook: 'التفسير وسياق النزول\nمرتبطان بكل آية',
      subhook: 'تفسير ابن كثير والسعدي مدمجان بلا تنزيل',
      scene2Title: 'التفسير دون مغادرة صفحتك',
      scene2Pill: 'بلا تنزيل · حفظٌ بالمصدر',
      scene2Screen: 'mushaf-dark.webp',
      scene2Theme: 'dark',
      scene3Title: 'قراءة صافية ليلاً ونهاراً',
      scene3Pill: 'عدسة الكلمة وسياق النزول بلمسة',
      scene3Screen: 'mushaf-light.webp',
      scene3Theme: 'light',
    },
    en: {
      kicker: 'Verse Study',
      hook: 'Tafseer and context.\nLinked to every verse.',
      subhook: 'Built-in Ibn Kathir & Al-Saadi with sourced context.',
      scene2Title: 'Stay inside your Mushaf page',
      scene2Pill: 'Offline Tafseer · Sourced notes',
      scene2Screen: 'mushaf-dark.webp',
      scene2Theme: 'dark',
      scene3Title: 'Serene light and dark reading',
      scene3Pill: 'Word Lens and revelation context',
      scene3Screen: 'mushaf-light.webp',
      scene3Theme: 'light',
    },
  },
  'zero-login-sync-links': {
    ar: {
      kicker: 'خصوصية تامّة',
      hook: 'نقل الختمة والملاحظات\nبلا حسابٍ ولا سحابة',
      subhook: 'رابطٌ خاص يبقى محتواه على أجهزتك وحدها',
      scene2Title: 'مزامنة مباشرة بين أجهزتك',
      scene2Pill: 'بلا حساب · دمجٌ آمن',
      scene2Screen: 'home-dark.webp',
      scene2Theme: 'dark',
      scene3Title: 'تبدأ من حيث توقفت مباشرةً',
      scene3Pill: 'لا إعلانات ولا تتبّع',
      scene3Screen: 'home-light.webp',
      scene3Theme: 'light',
    },
    en: {
      kicker: 'Private Sync',
      hook: 'Move your Khatma.\nNo account required.',
      subhook: 'A private link moves directly between your devices.',
      scene2Title: 'Pick up where you left off',
      scene2Pill: 'Zero login · Safe merge',
      scene2Screen: 'home-dark.webp',
      scene2Theme: 'dark',
      scene3Title: 'Your reading stays on device',
      scene3Pill: 'Zero ads · Zero tracking',
      scene3Screen: 'home-light.webp',
      scene3Theme: 'light',
    },
  },
  'mishkaah-covenant-privacy': {
    ar: {
      kicker: 'عهد مِشْكَاة',
      hook: 'وقتك مع القرآن\nخاصٌّ بك وحدك',
      subhook: 'مصدرٌ محقّق، وبلا إعلانات ولا حسابات إجبارية',
      scene2Title: 'مساحة صافية للعلم والتلاوة',
      scene2Pill: 'شفافية كاملة · إيقاف بضغطة واحدة',
      scene2Screen: 'home-dark.webp',
      scene2Theme: 'dark',
      scene3Title: 'بحثك وملاحظاتك على جهازك',
      scene3Pill: 'نصوص موثّقة من طبعاتها المحقّقة',
      scene3Screen: 'mushaf-light.webp',
      scene3Theme: 'light',
    },
    en: {
      kicker: 'The Covenant',
      hook: 'Your time with the Quran\nstays solely yours.',
      subhook: 'Verified editions only. Zero ads. No forced accounts.',
      scene2Title: 'A quiet room for sacred texts',
      scene2Pill: 'On-device history · Full transparency',
      scene2Screen: 'home-dark.webp',
      scene2Theme: 'dark',
      scene3Title: 'Authentic editions, calm craft',
      scene3Pill: 'Inspectable privacy with one-tap opt-out',
      scene3Screen: 'mushaf-light.webp',
      scene3Theme: 'light',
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
  const lower = blob.toLowerCase();
  for (const phrase of FORBIDDEN_PHRASES) {
    const isLatin = /[A-Za-z]/.test(phrase);
    const matched = isLatin ? lower.includes(phrase.toLowerCase()) : blob.includes(phrase);
    if (matched) {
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

function loadCanonicalEmblemSvgData() {
  if (!existsSync(FAVICON_SVG_PATH)) {
    throw new Error(`Canonical emblem SVG not found: ${FAVICON_SVG_PATH}`);
  }
  const raw = readFileSync(FAVICON_SVG_PATH, 'utf8');
  const clipMatch = raw.match(/<clipPath[^>]*>\s*<path\s+d="([^"]+)"/i);
  const archPath = clipMatch ? clipMatch[1] : CANONICAL_ARCH_PATH;
  const gMatch = raw.match(/<g\s+transform="([^"]+)"[^>]*>([\s\S]*?)<\/g>/i);
  if (!gMatch) {
    throw new Error(`Could not extract calligraphy <g> group from ${FAVICON_SVG_PATH}`);
  }
  const calligraphyTransform = gMatch[1];
  const calligraphyPaths = [...gMatch[2].matchAll(/<path\s+d="([^"]+)"\s*\/>/gi)].map((m) => m[1]);
  if (calligraphyPaths.length < 5) {
    throw new Error(`Unexpected calligraphy path count (${calligraphyPaths.length}) in ${FAVICON_SVG_PATH}`);
  }
  // Confirm zero inner circle in the canonical contour
  if (/<circle\b/i.test(raw)) {
    throw new Error(`Unexpected <circle> element found in ${FAVICON_SVG_PATH}`);
  }
  return { archPath, calligraphyTransform, calligraphyPaths };
}

function buildEmblemSvg(emblem, sizePx, idSuffix) {
  const pathsHtml = emblem.calligraphyPaths.map((d) => `<path d="${d}" />`).join('\n      ');
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" width="${sizePx}" height="${sizePx}" aria-hidden="true">
  <defs>
    <clipPath id="archClip-${idSuffix}">
      <path d="${emblem.archPath}" />
    </clipPath>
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

  const rules = [];
  for (const spec of specs) {
    if (!existsSync(spec.file)) {
      throw new Error(`Required offline font file missing: ${spec.file}`);
    }
    const b64 = readFileSync(spec.file).toString('base64');
    rules.push(
      `@font-face { font-family: '${spec.family}'; font-style: normal; font-weight: ${spec.weight}; font-display: block; src: url(data:font/woff2;base64,${b64}) format('woff2'); }`
    );
  }
  return rules.join('\n');
}

function loadScreenDataUri(relOrAbsPath) {
  const absPath = isAbsolute(relOrAbsPath) ? relOrAbsPath : join(SCREENS_DIR, relOrAbsPath);
  if (!existsSync(absPath)) {
    throw new Error(`Screenshot not found: ${absPath}`);
  }
  const lower = absPath.toLowerCase();
  const mime = lower.endsWith('.png')
    ? 'image/png'
    : lower.endsWith('.jpg') || lower.endsWith('.jpeg')
      ? 'image/jpeg'
      : 'image/webp';
  return `data:${mime};base64,${readFileSync(absPath).toString('base64')}`;
}

function buildStatusBarHtml(theme, idPrefix) {
  const isLight = theme === 'light';
  const ink = isLight ? '#09090B' : '#F4F1EA';
  const bg = isLight ? '#FFFFFF' : '#09090B';
  const trackOp = isLight ? '0.32' : '0.40';
  return `<div class="ios-status-bar" id="${idPrefix}" style="background:${bg};color:${ink};">
    <span class="ios-time">9:41</span>
    <span class="ios-island"><span class="ios-camera"></span></span>
    <span class="ios-indicators">
      <svg width="17" height="12" viewBox="0 0 18 12" fill="${ink}" aria-hidden="true">
        <rect x="0" y="7" width="3" height="5" rx="1" />
        <rect x="4.5" y="5" width="3" height="7" rx="1" />
        <rect x="9" y="2.5" width="3" height="9.5" rx="1" />
        <rect x="13.5" y="0" width="3" height="12" rx="1" />
      </svg>
      <svg width="15" height="12" viewBox="0 0 16 12" fill="none" aria-hidden="true">
        <path d="M8 9.6a1.15 1.15 0 1 1 0 2.3 1.15 1.15 0 0 1 0-2.3Z" fill="${ink}"/>
        <path d="M4.8 7.6a4.7 4.7 0 0 1 6.4 0" stroke="${ink}" stroke-width="1.5" stroke-linecap="round"/>
        <path d="M2 4.8a8.6 8.6 0 0 1 12 0" stroke="${ink}" stroke-width="1.5" stroke-linecap="round"/>
      </svg>
      <svg width="24" height="12" viewBox="0 0 25 12" fill="none" aria-hidden="true">
        <rect x="0.75" y="1" width="20.5" height="10" rx="2.8" stroke="${ink}" stroke-opacity="${trackOp}" stroke-width="1.2"/>
        <rect x="2.6" y="2.8" width="16.8" height="6.4" rx="1.5" fill="${ink}"/>
        <path d="M22.8 4v4a1.6 1.6 0 0 0 0-4Z" fill="${ink}" fill-opacity="${trackOp}"/>
      </svg>
    </span>
  </div>`;
}

function resolveReelConfig(post, lang) {
  const isAr = lang === 'ar';
  const preset = post?.id ? REEL_PRESETS[post.id]?.[lang] : null;
  if (preset) {
    assertNoForbiddenPhrases(preset, `preset ${post.id}:${lang}`);
    return preset;
  }

  const vc = post?.visual_card || {};
  const primaryId = vc.screen_id || 'home';
  const primaryTheme = vc.screen_theme === 'light' ? 'light' : 'dark';
  const oppositeTheme = primaryTheme === 'light' ? 'dark' : 'light';
  const secondaryScreen = vc.secondary_screen?.path
    ? vc.secondary_screen.path
    : `${primaryId}-${oppositeTheme}.webp`;
  const secondaryTheme = vc.secondary_screen?.theme
    ? vc.secondary_screen.theme
    : secondaryScreen.includes('light')
      ? 'light'
      : oppositeTheme;

  const fallback = isAr
    ? {
        kicker: vc.kicker_ar || 'مِشْكَاة',
        hook: vc.headline_ar || 'العلم الموثّق..\nفي مساحة واحدة صافية',
        subhook: vc.subline_ar || 'بلا إعلانات، وبلا حسابات إجبارية',
        scene2Title: vc.highlight_metric_ar || 'من النصوص المحقّقة مباشرة',
        scene2Pill: vc.kicker_ar || 'قراءة صافية بلا تشتّت',
        scene2Screen: vc.screen_path || `${primaryId}-${primaryTheme}.webp`,
        scene2Theme: primaryTheme,
        scene3Title: 'مظهر نهاري ووضع ليلي متكامل',
        scene3Pill: 'متاح الآن عبر الويب',
        scene3Screen: secondaryScreen,
        scene3Theme: secondaryTheme,
      }
    : {
        kicker: vc.kicker_en || 'Mishkaah',
        hook: vc.headline_en || 'Trusted Islamic knowledge.\nOne quiet home.',
        subhook: vc.subline_en || 'Verified editions only. Zero ads.',
        scene2Title: vc.highlight_metric_en || 'Straight from verified sources',
        scene2Pill: vc.kicker_en || 'Calm, distraction-free reading',
        scene2Screen: vc.screen_path || `${primaryId}-${primaryTheme}.webp`,
        scene2Theme: primaryTheme,
        scene3Title: 'Daylight and obsidian themes',
        scene3Pill: 'Explore the live web preview',
        scene3Screen: secondaryScreen,
        scene3Theme: secondaryTheme,
      };

  // Validate against strict forbidden phrase list
  assertNoForbiddenPhrases(fallback, `queue fallback ${post?.id || 'unknown'}:${lang}`);
  return fallback;
}

function formatPillText(text) {
  return escapeHtml(text).replaceAll(' · ', '<span class="pill-dot">•</span>');
}

function buildReelHtml({ post, lang, duration, cfg, emblem, fontCss }) {
  const isAr = lang === 'ar';
  const dir = isAr ? 'rtl' : 'ltr';
  const slogan = CANONICAL_SLOGAN[lang];
  const availability = AVAILABILITY_NOTE[lang];

  const screen1Uri = loadScreenDataUri(cfg.scene2Screen);
  const screen2Uri = loadScreenDataUri(cfg.scene3Screen);
  const emblemHeroSvg = buildEmblemSvg(emblem, 184, 's1');
  const emblemOutroSvg = buildEmblemSvg(emblem, 236, 's4');

  const hookHtml = escapeHtml(cfg.hook).replaceAll('\n', '<br />');
  const subhookHtml = escapeHtml(cfg.subhook);
  const kickerHtml = escapeHtml(cfg.kicker);
  const s2TitleHtml = escapeHtml(cfg.scene2Title);
  const s2PillHtml = formatPillText(cfg.scene2Pill);
  const s3TitleHtml = escapeHtml(cfg.scene3Title);
  const s3PillHtml = formatPillText(cfg.scene3Pill);

  const fontDisplay = isAr ? "'Amiri', serif" : "'Newsreader', Georgia, serif";
  const fontBody = isAr ? "'Noto Sans Arabic', sans-serif" : "'Inter', sans-serif";
  const hookSize = isAr ? 72 : 64;
  const hookLineHeight = isAr ? 1.50 : 1.14;
  const sloganSize = isAr ? 46 : 42;
  const sloganLineHeight = isAr ? 1.55 : 1.24;
  const captionTitleSize = isAr ? 46 : 42;
  const captionLineHeight = isAr ? 1.48 : 1.18;

  // Timeline ratios mapped proportionally to --duration (exact 0-3.0 / 3.0-8.5 / 8.5-12.2 / 12.2-15.0 at 15s)
  const T = {
    dur: duration,
    s1End: duration * (3.0 / 15),
    s2End: duration * (8.5 / 15),
    s3End: duration * (12.2 / 15),
  };

  return `<!DOCTYPE html>
<html lang="${lang}" dir="${dir}">
<head>
<meta charset="utf-8" />
<style>
${fontCss}
* { box-sizing: border-box; margin: 0; padding: 0; }
html, body {
  width: ${VIDEO_W}px;
  height: ${VIDEO_H}px;
  overflow: hidden;
  background: #09090B;
  color: #F6F2EA;
  -webkit-font-smoothing: antialiased;
  text-rendering: optimizeLegibility;
}
.stage {
  position: relative;
  width: ${VIDEO_W}px;
  height: ${VIDEO_H}px;
  overflow: hidden;
  background: radial-gradient(110% 70% at 50% 44%, #131116 0%, #09090B 62%, #060608 100%);
  font-family: ${fontBody};
}
.grain {
  position: absolute;
  inset: 0;
  pointer-events: none;
  z-index: 2;
  opacity: 0.024;
  background-image: radial-gradient(rgba(255,248,232,0.8) 0.7px, transparent 0.7px);
  background-size: 4px 4px;
}

/* Continuous Ambient Gold Glow */
.ambient-glow {
  position: absolute;
  left: 50%;
  top: 50%;
  width: 1120px;
  height: 1120px;
  margin-left: -560px;
  margin-top: -560px;
  border-radius: 999px;
  pointer-events: none;
  z-index: 1;
  background: radial-gradient(circle at 50% 50%,
    rgba(223, 196, 138, 0.24) 0%,
    rgba(200, 169, 106, 0.11) 34%,
    rgba(184, 150, 85, 0.03) 62%,
    rgba(9, 9, 11, 0) 76%);
  will-change: transform, opacity;
}
.ambient-glow-secondary {
  position: absolute;
  left: 50%;
  top: 18%;
  width: 900px;
  height: 900px;
  margin-left: -450px;
  margin-top: -450px;
  border-radius: 999px;
  pointer-events: none;
  z-index: 1;
  background: radial-gradient(circle at 50% 50%,
    rgba(241, 222, 178, 0.14) 0%,
    rgba(200, 169, 106, 0.05) 45%,
    rgba(9, 9, 11, 0) 72%);
  will-change: transform, opacity;
}

/* Architectural Arch Hairline Motif */
.arch-svg {
  position: absolute;
  left: 50%;
  top: 50%;
  width: 920px;
  height: 1240px;
  margin-left: -460px;
  margin-top: -620px;
  pointer-events: none;
  z-index: 3;
  will-change: transform, opacity;
}

/* Subtle Keynote Hairline Progress Bar (inside top safe zone y=184) */
.progress-track {
  position: absolute;
  left: 96px;
  right: 96px;
  top: 184px;
  height: 2px;
  background: rgba(229, 207, 160, 0.14);
  border-radius: 2px;
  overflow: hidden;
  z-index: 40;
}
.progress-fill {
  width: 100%;
  height: 100%;
  transform-origin: ${isAr ? 'right center' : 'left center'};
  background: linear-gradient(${isAr ? '270deg' : '90deg'}, #B89655 0%, #F1DEB2 100%);
  will-change: transform;
}

/* SCENE 1 — Opening Hook */
.scene-1 {
  position: absolute;
  inset: 0;
  padding: 196px 96px 340px;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  text-align: center;
  z-index: 12;
  will-change: opacity, transform;
}
.s1-emblem-wrap {
  position: relative;
  width: 220px;
  height: 220px;
  display: flex;
  align-items: center;
  justify-content: center;
  margin-bottom: 54px;
  will-change: transform, opacity;
}
.s1-emblem-halo {
  position: absolute;
  inset: -72px;
  border-radius: 999px;
  background: radial-gradient(circle, rgba(241, 222, 178, 0.30) 0%, rgba(200, 169, 106, 0.10) 44%, rgba(9, 9, 11, 0) 72%);
  pointer-events: none;
}
.s1-emblem-wrap svg {
  position: relative;
  z-index: 2;
  filter: drop-shadow(0 24px 56px rgba(0, 0, 0, 0.72)) drop-shadow(0 0 42px rgba(200, 169, 106, 0.24));
}
.s1-kicker {
  display: inline-flex;
  align-items: center;
  gap: 12px;
  font-family: ${fontBody};
  font-size: ${isAr ? '25px' : '20px'};
  font-weight: 600;
  letter-spacing: ${isAr ? '0' : '0.18em'};
  text-transform: ${isAr ? 'none' : 'uppercase'};
  color: #E5CFA0;
  margin-bottom: 24px;
  will-change: transform, opacity;
}
.kicker-diamond {
  width: 8px;
  height: 8px;
  transform: rotate(45deg);
  background: linear-gradient(135deg, #F6E5BB, #B89655);
  box-shadow: 0 0 14px rgba(223, 196, 138, 0.7);
  flex-shrink: 0;
}
.s1-hook {
  font-family: ${fontDisplay};
  font-weight: ${isAr ? '700' : '500'};
  font-size: ${hookSize}px;
  line-height: ${hookLineHeight};
  color: #FAF7F0;
  max-width: 880px;
  letter-spacing: ${isAr ? '-0.005em' : '-0.02em'};
  text-shadow: 0 16px 46px rgba(0, 0, 0, 0.56);
  will-change: transform, opacity;
}
.s1-subhook {
  margin-top: 30px;
  font-family: ${fontBody};
  font-size: ${isAr ? '29px' : '25px'};
  font-weight: 400;
  line-height: 1.56;
  color: #C7C0B3;
  max-width: 780px;
  will-change: transform, opacity;
}

/* SCENES 2 & 3 — Floating Callouts Above Phone Bezel */
.callout-layer {
  position: absolute;
  left: 96px;
  right: 96px;
  top: 214px;
  height: 190px;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: flex-start;
  text-align: center;
  z-index: 20;
  will-change: transform, opacity;
}
.callout-title {
  font-family: ${fontDisplay};
  font-weight: ${isAr ? '700' : '500'};
  font-size: ${captionTitleSize}px;
  line-height: ${captionLineHeight};
  color: #F7F3EB;
  max-width: 880px;
  text-shadow: 0 10px 30px rgba(0, 0, 0, 0.58);
}
.callout-pill {
  margin-top: 18px;
  display: inline-flex;
  align-items: center;
  gap: 12px;
  padding: 12px 28px;
  border-radius: 999px;
  background: linear-gradient(135deg, rgba(30, 27, 23, 0.86) 0%, rgba(13, 13, 16, 0.92) 100%);
  border: 1px solid rgba(229, 207, 160, 0.42);
  box-shadow:
    0 16px 40px rgba(0, 0, 0, 0.62),
    inset 0 1px 0 rgba(255, 244, 218, 0.24);
  backdrop-filter: blur(18px);
  -webkit-backdrop-filter: blur(18px);
  font-family: ${fontBody};
  font-size: ${isAr ? '23px' : '20px'};
  font-weight: 600;
  color: #F3E4BE;
  white-space: nowrap;
}
.pill-dot-glow {
  width: 8px;
  height: 8px;
  border-radius: 999px;
  background: linear-gradient(180deg, #F8E9C4, #B89655);
  box-shadow: 0 0 12px rgba(229, 207, 160, 0.8);
  flex-shrink: 0;
}
.pill-dot {
  display: inline-block;
  margin: 0 12px;
  color: #C8A96A;
  opacity: 0.78;
}

/* Realistic Beveled Obsidian/Titanium Phone Stage (y=432..1560 -> fully inside safe zones!) */
.phone-stage {
  position: absolute;
  left: 0;
  right: 0;
  top: 434px;
  display: flex;
  justify-content: center;
  perspective: 1800px;
  z-index: 15;
  pointer-events: none;
}
.phone-wrap {
  position: relative;
  width: 506px;
  transform-style: preserve-3d;
  will-change: transform, opacity;
}
.phone-shadow-floor {
  position: absolute;
  left: 12%;
  right: 12%;
  bottom: -44px;
  height: 70px;
  border-radius: 999px;
  background: radial-gradient(ellipse at center, rgba(0,0,0,0.85) 0%, rgba(0,0,0,0) 72%);
  filter: blur(12px);
  z-index: 0;
}
.phone-shell {
  position: relative;
  width: 100%;
  border-radius: 58px;
  padding: 10px;
  background: linear-gradient(155deg, #544B3C 0%, #242327 16%, #101014 48%, #211E23 84%, #453C30 100%);
  box-shadow:
    0 0 0 1.2px rgba(241, 222, 178, 0.36),
    0 52px 110px rgba(0, 0, 0, 0.88),
    0 18px 46px rgba(0, 0, 0, 0.65),
    0 0 110px rgba(200, 169, 106, 0.16);
}
.phone-bezel-specular {
  position: absolute;
  inset: 1px;
  border-radius: 57px;
  border: 1px solid rgba(255, 246, 222, 0.18);
  pointer-events: none;
  z-index: 8;
}
.hw-btn {
  position: absolute;
  width: 3.5px;
  border-radius: 2px;
  background: linear-gradient(180deg, #595042, #222024, #4D4438);
  z-index: 0;
}
.hw-action { left: -3.5px; top: 13%; height: 4.2%; }
.hw-vol-up { left: -3.5px; top: 20.5%; height: 7.4%; }
.hw-vol-down { left: -3.5px; top: 29.8%; height: 7.4%; }
.hw-power { right: -3.5px; top: 23.5%; height: 11%; }
.phone-screen {
  position: relative;
  width: 486px;
  height: 1098px; /* 44px status bar + 1054px (486 * 1704/786) */
  border-radius: 48px;
  overflow: hidden;
  background: #09090B;
  z-index: 2;
  box-shadow: inset 0 0 0 1px rgba(255, 255, 255, 0.08);
}
.screen-layer {
  position: absolute;
  inset: 0;
  display: flex;
  flex-direction: column;
  will-change: opacity, transform;
}
.ios-status-bar {
  position: relative;
  width: 100%;
  height: 44px;
  flex-shrink: 0;
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 0 26px;
  direction: ltr;
  z-index: 6;
}
.ios-time {
  font-family: 'Inter', sans-serif;
  font-weight: 600;
  font-size: 14.5px;
  letter-spacing: -0.015em;
  width: 48px;
}
.ios-island {
  position: absolute;
  left: 50%;
  top: 50%;
  transform: translate(-50%, -50%);
  width: 112px;
  height: 27px;
  border-radius: 999px;
  background: #000000;
  display: flex;
  align-items: center;
  justify-content: flex-end;
  padding-right: 9px;
  box-shadow: 0 0 0 0.6px rgba(255, 255, 255, 0.07);
}
.ios-camera {
  width: 8px;
  height: 8px;
  border-radius: 999px;
  background: radial-gradient(circle at 35% 35%, #23304A 0%, #090C12 65%, #000 100%);
  box-shadow: inset 0 0 0 0.75px rgba(255, 255, 255, 0.12);
}
.ios-indicators {
  display: inline-flex;
  align-items: center;
  gap: 6px;
}
.shot-viewport {
  position: relative;
  flex: 1;
  width: 100%;
  overflow: hidden;
  background: #09090B;
}
.phone-shot {
  display: block;
  width: 100%;
  height: 100%;
  object-fit: cover;
  object-position: top center;
  transform-origin: 50% 42%;
  will-change: transform;
}
.screen-sheen {
  position: absolute;
  inset: -20%;
  pointer-events: none;
  z-index: 9;
  background: linear-gradient(
    112deg,
    rgba(255, 248, 228, 0) 36%,
    rgba(255, 248, 228, 0.11) 48%,
    rgba(255, 248, 228, 0.03) 53%,
    rgba(255, 248, 228, 0) 64%
  );
  will-change: transform, opacity;
}

/* SCENE 4 — Iconic Closing Sting */
.scene-4 {
  position: absolute;
  inset: 0;
  padding: 200px 96px 330px;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  text-align: center;
  z-index: 25;
  will-change: opacity, transform;
}
.s4-emblem-wrap {
  position: relative;
  width: 268px;
  height: 268px;
  display: flex;
  align-items: center;
  justify-content: center;
  margin-bottom: 48px;
  will-change: transform, opacity;
}
.s4-halo {
  position: absolute;
  inset: -115px;
  border-radius: 999px;
  background: radial-gradient(circle,
    rgba(241, 222, 178, 0.34) 0%,
    rgba(200, 169, 106, 0.14) 36%,
    rgba(184, 150, 85, 0.03) 64%,
    rgba(9, 9, 11, 0) 76%);
  pointer-events: none;
  will-change: transform, opacity;
}
.s4-emblem-wrap svg {
  position: relative;
  z-index: 2;
  filter: drop-shadow(0 28px 66px rgba(0, 0, 0, 0.78)) drop-shadow(0 0 54px rgba(200, 169, 106, 0.28));
}
.s4-slogan {
  font-family: ${fontDisplay};
  font-weight: ${isAr ? '700' : '500'};
  font-size: ${sloganSize}px;
  line-height: ${sloganLineHeight};
  color: #F8F4EC;
  max-width: 820px;
  letter-spacing: ${isAr ? '0' : '-0.015em'};
  text-shadow: 0 10px 34px rgba(0, 0, 0, 0.52);
  will-change: transform, opacity;
}
.s4-rule {
  width: 220px;
  height: 1.5px;
  margin: 42px 0 38px;
  background: linear-gradient(90deg, rgba(200, 169, 106, 0) 0%, rgba(241, 222, 178, 0.78) 50%, rgba(200, 169, 106, 0) 100%);
  transform-origin: center center;
  will-change: transform, opacity;
}
.s4-links {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 20px;
  direction: ltr;
  padding: 16px 36px;
  border-radius: 999px;
  background: linear-gradient(135deg, rgba(28, 25, 21, 0.86) 0%, rgba(12, 12, 15, 0.92) 100%);
  border: 1px solid rgba(229, 207, 160, 0.36);
  box-shadow: 0 18px 44px rgba(0, 0, 0, 0.58), inset 0 1px 0 rgba(255, 245, 220, 0.22);
  will-change: transform, opacity;
}
.s4-url {
  font-family: 'Inter', sans-serif;
  font-size: 28px;
  font-weight: 600;
  color: #FAF7F0;
  letter-spacing: -0.01em;
}
.s4-sep {
  width: 6px;
  height: 6px;
  transform: rotate(45deg);
  background: #DFC48A;
  flex-shrink: 0;
}
.s4-handle {
  font-family: 'Inter', sans-serif;
  font-size: 24px;
  font-weight: 500;
  color: #E5CFA0;
}
.s4-availability {
  margin-top: 28px;
  font-family: ${fontBody};
  font-size: ${isAr ? '24px' : '21px'};
  font-weight: 400;
  color: #C8C0B2;
  letter-spacing: ${isAr ? '0' : '0.015em'};
  will-change: transform, opacity;
}
</style>
</head>
<body>
  <div class="stage" id="stage">
    <div class="ambient-glow" id="ambientGlow"></div>
    <div class="ambient-glow-secondary" id="ambientGlow2"></div>
    <div class="grain"></div>

    <!-- Subtle expanding architectural arch hairline -->
    <svg class="arch-svg" id="archSvg" viewBox="0 0 920 1240" aria-hidden="true">
      <defs>
        <linearGradient id="bgArchGrad" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#F1DEB2" stop-opacity="0.34" />
          <stop offset="55%" stop-color="#C8A96A" stop-opacity="0.12" />
          <stop offset="100%" stop-color="#8A6D38" stop-opacity="0.0" />
        </linearGradient>
      </defs>
      <path id="archOuter"
            d="M 80,500 A 380,380 0 0 1 840,500 L 840,930 A 210,210 0 0 1 630,1140 L 290,1140 A 210,210 0 0 1 80,930 Z"
            fill="none" stroke="url(#bgArchGrad)" stroke-width="1.5" />
      <path id="archInner"
            d="M 118,505 A 342,342 0 0 1 802,505 L 802,916 A 178,178 0 0 1 624,1094 L 296,1094 A 178,178 0 0 1 118,916 Z"
            fill="none" stroke="url(#bgArchGrad)" stroke-width="0.9" stroke-opacity="0.55" />
    </svg>

    <div class="progress-track">
      <div class="progress-fill" id="progressFill"></div>
    </div>

    <!-- SCENE 1: Opening Hook -->
    <section class="scene-1" id="scene1">
      <div class="s1-emblem-wrap" id="s1Emblem">
        <div class="s1-emblem-halo" id="s1Halo"></div>
        ${emblemHeroSvg}
      </div>
      <div class="s1-kicker" id="s1Kicker">
        <span class="kicker-diamond"></span>
        <span>${kickerHtml}</span>
      </div>
      <h1 class="s1-hook" id="s1Hook">${hookHtml}</h1>
      <p class="s1-subhook" id="s1Subhook">${subhookHtml}</p>
    </section>

    <!-- SCENE 2 Callout -->
    <div class="callout-layer" id="callout2">
      <h2 class="callout-title">${s2TitleHtml}</h2>
      <div class="callout-pill">
        <span class="pill-dot-glow"></span>
        <span>${s2PillHtml}</span>
      </div>
    </div>

    <!-- SCENE 3 Callout -->
    <div class="callout-layer" id="callout3">
      <h2 class="callout-title">${s3TitleHtml}</h2>
      <div class="callout-pill">
        <span class="pill-dot-glow"></span>
        <span>${s3PillHtml}</span>
      </div>
    </div>

    <!-- SCENES 2 & 3: Hero Device Frame -->
    <div class="phone-stage" id="phoneStage">
      <div class="phone-wrap" id="phoneWrap">
        <div class="phone-shadow-floor"></div>
        <div class="phone-shell">
          <span class="hw-btn hw-action"></span>
          <span class="hw-btn hw-vol-up"></span>
          <span class="hw-btn hw-vol-down"></span>
          <span class="hw-btn hw-power"></span>
          <div class="phone-bezel-specular"></div>
          <div class="phone-screen">
            <!-- Screen Layer 1 -->
            <div class="screen-layer" id="screenLayer1">
              ${buildStatusBarHtml(cfg.scene2Theme, 'status1')}
              <div class="shot-viewport" style="background:${cfg.scene2Theme === 'light' ? '#FFFFFF' : '#09090B'};">
                <img class="phone-shot" id="shot1" src="${screen1Uri}" alt="" />
              </div>
            </div>
            <!-- Screen Layer 2 -->
            <div class="screen-layer" id="screenLayer2" style="opacity:0;">
              ${buildStatusBarHtml(cfg.scene3Theme, 'status2')}
              <div class="shot-viewport" style="background:${cfg.scene3Theme === 'light' ? '#FFFFFF' : '#09090B'};">
                <img class="phone-shot" id="shot2" src="${screen2Uri}" alt="" />
              </div>
            </div>
            <div class="screen-sheen" id="screenSheen"></div>
          </div>
        </div>
      </div>
    </div>

    <!-- SCENE 4: Iconic Closing Sting -->
    <section class="scene-4" id="scene4">
      <div class="s4-emblem-wrap" id="s4Emblem">
        <div class="s4-halo" id="s4Halo"></div>
        ${emblemOutroSvg}
      </div>
      <p class="s4-slogan" id="s4Slogan">${escapeHtml(slogan)}</p>
      <div class="s4-rule" id="s4Rule"></div>
      <div class="s4-links" id="s4Links">
        <span class="s4-url">web.mishkaah.org</span>
        <span class="s4-sep"></span>
        <span class="s4-handle">@mishkaah_org</span>
      </div>
      <p class="s4-availability" id="s4Avail">${escapeHtml(availability)}</p>
    </section>
  </div>

<script>
const T = ${JSON.stringify(T)};
const D = T.dur;
const s1End = T.s1End;
const s2End = T.s2End;
const s3End = T.s3End;

const el = (id) => document.getElementById(id);
const nodes = {
  ambientGlow: el('ambientGlow'),
  ambientGlow2: el('ambientGlow2'),
  archSvg: el('archSvg'),
  progressFill: el('progressFill'),
  scene1: el('scene1'),
  s1Emblem: el('s1Emblem'),
  s1Halo: el('s1Halo'),
  s1Kicker: el('s1Kicker'),
  s1Hook: el('s1Hook'),
  s1Subhook: el('s1Subhook'),
  callout2: el('callout2'),
  callout3: el('callout3'),
  phoneWrap: el('phoneWrap'),
  screenLayer1: el('screenLayer1'),
  screenLayer2: el('screenLayer2'),
  shot1: el('shot1'),
  shot2: el('shot2'),
  screenSheen: el('screenSheen'),
  scene4: el('scene4'),
  s4Emblem: el('s4Emblem'),
  s4Halo: el('s4Halo'),
  s4Slogan: el('s4Slogan'),
  s4Rule: el('s4Rule'),
  s4Links: el('s4Links'),
  s4Avail: el('s4Avail'),
};

const clamp = (v, min = 0, max = 1) => Math.max(min, Math.min(max, v));
const seg = (t, a, b) => clamp((t - a) / Math.max(0.0001, b - a));
const lerp = (a, b, p) => a + (b - a) * p;
const easeOutQuint = (x) => 1 - Math.pow(1 - x, 5);
const easeOutCubic = (x) => 1 - Math.pow(1 - x, 3);
const easeInCubic = (x) => x * x * x;
const easeInOutCubic = (x) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);
// Damped spring settle (0 -> 1 with crisp gentle overshoot <= 1.018)
const easeSpring = (x) => {
  if (x <= 0) return 0;
  if (x >= 1) return 1;
  return 1 - Math.exp(-6.4 * x) * Math.cos(7.2 * x);
};

window.__setTime = function(tRaw) {
  const t = clamp(Number(tRaw) || 0, 0, D);
  const k = D / 15; // timing scale relative to canonical 15s

  // Progress bar
  nodes.progressFill.style.transform = \`scaleX(\${clamp(t / D)})\`;

  // Continuous breathing ambient glow
  const breath = Math.sin(t * 1.15) * 0.5 + 0.5;
  const glowY = Math.sin(t * 0.55) * 28;
  const glowScale = 0.96 + breath * 0.11;
  nodes.ambientGlow.style.transform = \`translate3d(0, \${glowY.toFixed(1)}px, 0) scale(\${glowScale.toFixed(4)})\`;
  const morphGlowBoost = seg(t, s2End - 0.3 * k, s2End + 0.5 * k) * (1 - seg(t, s3End - 0.4 * k, s3End + 0.5 * k));
  nodes.ambientGlow.style.opacity = (0.72 + breath * 0.22 + morphGlowBoost * 0.12).toFixed(4);
  nodes.ambientGlow2.style.transform = \`translate3d(\${Math.cos(t * 0.42) * 32}px, 0, 0) scale(\${1 + breath * 0.08})\`;
  nodes.ambientGlow2.style.opacity = (0.60 + breath * 0.25).toFixed(4);

  // Architectural arch hairline choreography
  const archIn = easeOutQuint(seg(t, 0.0, 1.5 * k));
  const archScaleS2 = lerp(0.92, 1.08, archIn);
  const archToOutro = easeInOutCubic(seg(t, s3End - 0.25 * k, s3End + 0.75 * k));
  const archScale = lerp(archScaleS2, 0.86, archToOutro) + Math.sin(t * 0.8) * 0.008;
  const archY = lerp(lerp(20, 0, archIn), -18, archToOutro);
  const archFade = lerp(lerp(0.0, 0.62, easeOutCubic(seg(t, 0.0, 1.1 * k))), 0.82, archToOutro);
  nodes.archSvg.style.transform = \`translate3d(0, \${archY.toFixed(1)}px, 0) scale(\${archScale.toFixed(4)})\`;
  nodes.archSvg.style.opacity = archFade.toFixed(4);

  // ---- SCENE 1: Opening Hook (0 -> 3.0s) ----
  const s1Out = easeInCubic(seg(t, s1End - 0.52 * k, s1End + 0.12 * k));
  const s1Visible = t < s1End + 0.2 * k;
  nodes.scene1.style.opacity = s1Visible ? (1 - s1Out).toFixed(4) : '0';
  nodes.scene1.style.transform = \`translate3d(0, \${(-s1Out * 44).toFixed(1)}px, 0) scale(\${(1 - s1Out * 0.03).toFixed(4)})\`;

  const s1EmbIn = easeOutQuint(seg(t, 0.05 * k, 1.05 * k));
  nodes.s1Emblem.style.opacity = s1EmbIn.toFixed(4);
  nodes.s1Emblem.style.transform = \`translate3d(0, \${lerp(34, 0, s1EmbIn).toFixed(1)}px, 0) scale(\${lerp(0.86, 1.0, s1EmbIn).toFixed(4)})\`;
  nodes.s1Halo.style.opacity = (0.65 + Math.sin(t * 2.2) * 0.22).toFixed(4);

  const s1KickIn = easeOutQuint(seg(t, 0.26 * k, 0.98 * k));
  nodes.s1Kicker.style.opacity = s1KickIn.toFixed(4);
  nodes.s1Kicker.style.transform = \`translate3d(0, \${lerp(24, 0, s1KickIn).toFixed(1)}px, 0)\`;

  const s1HookIn = easeOutQuint(seg(t, 0.42 * k, 1.30 * k));
  nodes.s1Hook.style.opacity = s1HookIn.toFixed(4);
  nodes.s1Hook.style.transform = \`translate3d(0, \${lerp(38, 0, s1HookIn).toFixed(1)}px, 0)\`;

  const s1SubIn = easeOutQuint(seg(t, 0.72 * k, 1.50 * k));
  nodes.s1Subhook.style.opacity = s1SubIn.toFixed(4);
  nodes.s1Subhook.style.transform = \`translate3d(0, \${lerp(28, 0, s1SubIn).toFixed(1)}px, 0)\`;

  // ---- SCENES 2 & 3: Hero Device Frame (3.0 -> 12.2s) ----
  const phoneInP = seg(t, s1End - 0.16 * k, s1End + 1.25 * k);
  const phoneInSpring = easeSpring(phoneInP);
  const phoneFadeIn = easeOutCubic(seg(t, s1End - 0.16 * k, s1End + 0.55 * k));
  const phoneOut = easeInCubic(seg(t, s3End - 0.36 * k, s3End + 0.34 * k));
  const phoneOp = phoneFadeIn * (1 - phoneOut);

  const phoneY = lerp(220, 0, phoneInSpring) + phoneOut * 150 + Math.sin(t * 1.05) * 4.5 * phoneOp;
  const phoneRotZ = lerp(-2.2, 0, easeOutQuint(phoneInP)) + phoneOut * 1.1;
  const phoneRotX = lerp(7.0, 0, easeOutQuint(phoneInP));
  const phoneScale = lerp(0.92, 1.0, phoneInSpring) * lerp(1.0, 0.93, phoneOut);

  nodes.phoneWrap.style.opacity = phoneOp.toFixed(4);
  nodes.phoneWrap.style.transform = \`translate3d(0, \${phoneY.toFixed(1)}px, 0) rotateX(\${phoneRotX.toFixed(2)}deg) rotateZ(\${phoneRotZ.toFixed(2)}deg) scale(\${phoneScale.toFixed(4)})\`;

  // Morph transition between Screen 1 and Screen 2 at s2End (~8.5s)
  const morphP = easeInOutCubic(seg(t, s2End - 0.25 * k, s2End + 0.58 * k));
  nodes.screenLayer1.style.opacity = (1 - morphP).toFixed(4);
  nodes.screenLayer2.style.opacity = morphP.toFixed(4);
  nodes.screenLayer2.style.transform = \`scale(\${lerp(1.028, 1.0, morphP).toFixed(4)})\`;

  // Gentle Keynote focus breathe inside screenshots (kept subtle so card edges never clip)
  const zoom1 = lerp(1.00, 1.020, easeInOutCubic(seg(t, s1End + 0.6 * k, s2End + 0.3 * k)));
  const zoom2 = lerp(1.00, 1.018, easeInOutCubic(seg(t, s2End + 0.1 * k, s3End)));
  nodes.shot1.style.transform = \`scale(\${zoom1.toFixed(4)})\`;
  nodes.shot2.style.transform = \`scale(\${zoom2.toFixed(4)})\`;

  // Whisper-soft specular glass sheen sweep once in Scene 2 & gently in Scene 3
  const sheen1 = seg(t, s1End + 1.1 * k, s1End + 3.2 * k);
  const sheen2 = seg(t, s2End + 0.7 * k, s2End + 2.4 * k);
  let sheenX = -140;
  let sheenOp = 0;
  if (sheen1 > 0 && sheen1 < 1) {
    sheenX = lerp(-120, 140, easeInOutCubic(sheen1));
    sheenOp = Math.sin(sheen1 * Math.PI) * 0.9;
  } else if (sheen2 > 0 && sheen2 < 1) {
    sheenX = lerp(-120, 140, easeInOutCubic(sheen2));
    sheenOp = Math.sin(sheen2 * Math.PI) * 0.75;
  }
  nodes.screenSheen.style.transform = \`translate3d(\${sheenX.toFixed(1)}%, 0, 0)\`;
  nodes.screenSheen.style.opacity = sheenOp.toFixed(4);

  // Floating callout 2 (above bezel)
  const c2In = easeOutQuint(seg(t, s1End + 0.25 * k, s1End + 1.05 * k));
  const c2Out = easeInCubic(seg(t, s2End - 0.42 * k, s2End + 0.08 * k));
  nodes.callout2.style.opacity = (c2In * (1 - c2Out)).toFixed(4);
  nodes.callout2.style.transform = \`translate3d(0, \${(lerp(28, 0, c2In) - c2Out * 24).toFixed(1)}px, 0)\`;

  // Floating callout 3 (above bezel)
  const c3In = easeOutQuint(seg(t, s2End + 0.04 * k, s2End + 0.78 * k));
  const c3Out = easeInCubic(seg(t, s3End - 0.45 * k, s3End + 0.08 * k));
  nodes.callout3.style.opacity = (c3In * (1 - c3Out)).toFixed(4);
  nodes.callout3.style.transform = \`translate3d(0, \${(lerp(28, 0, c3In) - c3Out * 24).toFixed(1)}px, 0)\`;

  // ---- SCENE 4: Iconic Closing Sting (12.2 -> 15.0s) ----
  const s4Base = easeOutQuint(seg(t, s3End - 0.1 * k, s3End + 0.55 * k));
  nodes.scene4.style.opacity = s4Base.toFixed(4);

  const s4EmbIn = easeSpring(seg(t, s3End - 0.06 * k, s3End + 0.95 * k));
  nodes.s4Emblem.style.opacity = easeOutCubic(seg(t, s3End - 0.06 * k, s3End + 0.55 * k)).toFixed(4);
  nodes.s4Emblem.style.transform = \`translate3d(0, \${lerp(30, 0, easeOutQuint(seg(t, s3End - 0.06 * k, s3End + 0.8 * k))).toFixed(1)}px, 0) scale(\${lerp(0.84, 1.0, s4EmbIn).toFixed(4)})\`;
  nodes.s4Halo.style.opacity = (0.72 + Math.sin(t * 2.0) * 0.18).toFixed(4);
  nodes.s4Halo.style.transform = \`scale(\${(0.95 + Math.sin(t * 1.6) * 0.06).toFixed(4)})\`;

  const s4SlogIn = easeOutQuint(seg(t, s3End + 0.22 * k, s3End + 1.02 * k));
  nodes.s4Slogan.style.opacity = s4SlogIn.toFixed(4);
  nodes.s4Slogan.style.transform = \`translate3d(0, \${lerp(26, 0, s4SlogIn).toFixed(1)}px, 0)\`;

  const s4RuleIn = easeOutQuint(seg(t, s3End + 0.44 * k, s3End + 1.10 * k));
  nodes.s4Rule.style.opacity = s4RuleIn.toFixed(4);
  nodes.s4Rule.style.transform = \`scaleX(\${s4RuleIn.toFixed(4)})\`;

  const s4LinksIn = easeOutQuint(seg(t, s3End + 0.56 * k, s3End + 1.24 * k));
  nodes.s4Links.style.opacity = s4LinksIn.toFixed(4);
  nodes.s4Links.style.transform = \`translate3d(0, \${lerp(22, 0, s4LinksIn).toFixed(1)}px, 0)\`;

  const s4AvIn = easeOutQuint(seg(t, s3End + 0.72 * k, s3End + 1.38 * k));
  nodes.s4Avail.style.opacity = s4AvIn.toFixed(4);
  nodes.s4Avail.style.transform = \`translate3d(0, \${lerp(18, 0, s4AvIn).toFixed(1)}px, 0)\`;
};

window.__setTime(0);
</script>
</body>
</html>`;
}

function buildContactSheetHtml(frames, meta, fontCss) {
  const cells = frames
    .map(
      (f) => `<div class="cell">
      <div class="frame-box">
        <img src="data:image/png;base64,${f.b64}" alt="" />
        <div class="safe-zone"></div>
      </div>
      <div class="caption">
        <span class="ts">${f.timeLabel}</span>
        <span class="lbl">${escapeHtml(f.sceneLabel)}</span>
      </div>
    </div>`
    )
    .join('\n');

  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8" />
<style>
${fontCss}
* { box-sizing: border-box; margin: 0; padding: 0; }
body {
  width: 1920px;
  height: 1980px;
  background: #0D0D10;
  color: #F4EFE6;
  font-family: 'Inter', 'Noto Sans Arabic', sans-serif;
  padding: 40px 44px;
}
.hdr {
  display: flex;
  justify-content: space-between;
  align-items: baseline;
  border-bottom: 1px solid rgba(229, 207, 160, 0.25);
  padding-bottom: 18px;
  margin-bottom: 28px;
}
.title {
  font-size: 28px;
  font-weight: 600;
  color: #F1DEB2;
}
.meta {
  font-size: 16px;
  color: #A8A196;
}
.grid {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 28px 26px;
}
.cell {
  display: flex;
  flex-direction: column;
  gap: 10px;
}
.frame-box {
  position: relative;
  width: 100%;
  aspect-ratio: 9 / 16;
  border-radius: 14px;
  overflow: hidden;
  border: 1px solid rgba(229, 207, 160, 0.26);
  background: #09090B;
}
.frame-box img {
  width: 100%;
  height: 100%;
  display: block;
}
/* Dashed Reels/Shorts safe-zone guide: top 180/1920=9.375%, bottom 320/1920=16.667%, sides 96/1080=8.889% */
.safe-zone {
  position: absolute;
  top: 9.375%;
  bottom: 16.667%;
  left: 8.889%;
  right: 8.889%;
  border: 1px dashed rgba(229, 207, 160, 0.34);
  pointer-events: none;
}
.caption {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 0 4px;
}
.ts {
  font-size: 16px;
  font-weight: 600;
  color: #DFC48A;
  font-variant-numeric: tabular-nums;
}
.lbl {
  font-size: 15px;
  color: #B8B1A5;
}
</style>
</head>
<body>
  <div class="hdr">
    <div class="title">${escapeHtml(meta.title)}</div>
    <div class="meta">${escapeHtml(meta.subtitle)} · Dashed gold box = Reels/Shorts safe zone (top 180px · bottom 320px · sides 96px)</div>
  </div>
  <div class="grid">
    ${cells}
  </div>
</body>
</html>`;
}

function runPythonRender({ htmlPath, mp4Path, sheetPath, fps, duration, audioPath, ffmpegBin, pythonBin, meta, fontCssPath }) {
  const totalFrames = Math.round(fps * duration);
  const sampleIndices = CONTACT_SAMPLE_RATIOS.map((r) =>
    Math.min(totalFrames - 1, Math.max(0, Math.round(r * (totalFrames - 1))))
  );
  const sampleLabels = [
    'Scene 1 · Hook',
    'Scene 2 · Device Enter',
    'Scene 2 · Focus Hold',
    'Scene 3 · Morph/Proof',
    'Scene 3 · Second Hold',
    'Scene 4 · Closing Sting',
  ];

  const pyScript = `
import base64, json, os, subprocess, sys, time
from pathlib import Path
from playwright.sync_api import sync_playwright

cfg = json.loads(sys.stdin.read())
html_path = cfg["html_path"]
mp4_path = cfg["mp4_path"]
sheet_path = cfg["sheet_path"]
fps = cfg["fps"]
duration = cfg["duration"]
total_frames = cfg["total_frames"]
audio_path = cfg["audio_path"]
ffmpeg_bin = cfg["ffmpeg_bin"]
sample_indices = cfg["sample_indices"]
sample_labels = cfg["sample_labels"]
meta = cfg["meta"]
font_css = Path(cfg["font_css_path"]).read_text(encoding="utf-8")

os.makedirs(os.path.dirname(mp4_path), exist_ok=True)

cmd = [
    ffmpeg_bin, "-y",
    "-f", "image2pipe",
    "-vcodec", "png",
    "-r", str(fps),
    "-i", "-",
]
if audio_path:
    fade_out_start = max(0.0, duration - 1.2)
    cmd += [
        "-stream_loop", "-1",
        "-i", audio_path,
        "-filter_complex",
        f"[1:a]aresample=48000,aformat=channel_layouts=stereo,atrim=0:{duration:.3f},afade=t=in:st=0:d=0.6,afade=t=out:st={fade_out_start:.3f}:d=1.2[aout]",
        "-map", "0:v:0",
        "-map", "[aout]",
        "-c:a", "aac",
        "-b:a", "192k",
    ]
else:
    cmd += [
        "-f", "lavfi",
        "-i", "anullsrc=channel_layout=stereo:sample_rate=48000",
        "-map", "0:v:0",
        "-map", "1:a:0",
        "-c:a", "aac",
        "-b:a", "128k",
        "-shortest",
    ]

cmd += [
    "-c:v", "libx264",
    "-pix_fmt", "yuv420p",
    "-crf", "17",
    "-preset", "medium",
    "-movflags", "+faststart",
    "-t", f"{duration:.3f}",
    mp4_path,
]

sample_map = {}
sample_set = set(sample_indices)

t0 = time.time()
ff = subprocess.Popen(cmd, stdin=subprocess.PIPE, stdout=subprocess.PIPE, stderr=subprocess.PIPE)

try:
    with sync_playwright() as p:
        browser = p.chromium.launch(headless=True, args=["--disable-dev-shm-usage", "--no-sandbox"])
        context = browser.new_context(viewport={"width": 1080, "height": 1920}, device_scale_factor=1)
        page = context.new_page()
        page.goto(Path(html_path).as_uri(), wait_until="load")
        page.evaluate("() => document.fonts.ready")
        # Ensure initial paint and image decoding complete
        page.evaluate("() => Promise.all([...document.images].map(i => i.complete ? null : new Promise(r => { i.onload = r; i.onerror = r; })))")
        page.wait_for_timeout(120)

        for i in range(total_frames):
            t = i / fps
            page.evaluate(f"window.__setTime({t:.6f})")
            buf = page.screenshot(type="png", animations="allow")
            ff.stdin.write(buf)
            if i in sample_set:
                sample_map[i] = (t, base64.b64encode(buf).decode("ascii"))
            if (i + 1) % max(1, fps * 3) == 0 or i == total_frames - 1:
                elapsed = time.time() - t0
                print(f"  frame {i + 1}/{total_frames} ({t:.2f}s) — {elapsed:.1f}s elapsed", flush=True)

        ff.stdin.close()
        stderr_out = ff.stderr.read().decode("utf-8", errors="replace")
        rc = ff.wait()
        if rc != 0:
            raise RuntimeError(f"ffmpeg failed (rc={rc}):\\n{stderr_out}")

        if sheet_path:
            cells_html = []
            for idx, lbl in zip(sample_indices, sample_labels):
                ts, b64 = sample_map[idx]
                cells_html.append(
                    f'<div class="cell"><div class="frame-box"><img src="data:image/png;base64,{b64}" /><div class="safe-zone"></div></div>'
                    f'<div class="caption"><span class="ts">{ts:.2f}s</span><span class="lbl">{lbl}</span></div></div>'
                )
            sheet_html = f"""<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8" /><style>
{font_css}
* {{ box-sizing: border-box; margin: 0; padding: 0; }}
body {{ width: 1920px; height: 2220px; background: #0D0D10; color: #F4EFE6; font-family: 'Inter', 'Noto Sans Arabic', sans-serif; padding: 38px 44px; }}
.hdr {{ display: flex; justify-content: space-between; align-items: baseline; border-bottom: 1px solid rgba(229,207,160,0.28); padding-bottom: 18px; margin-bottom: 28px; }}
.title {{ font-size: 28px; font-weight: 600; color: #F1DEB2; }}
.meta {{ font-size: 16px; color: #A8A196; }}
.grid {{ display: grid; grid-template-columns: repeat(3, 1fr); gap: 28px 26px; }}
.cell {{ display: flex; flex-direction: column; gap: 10px; }}
.frame-box {{ position: relative; width: 100%; aspect-ratio: 9 / 16; border-radius: 14px; overflow: hidden; border: 1px solid rgba(229,207,160,0.28); background: #09090B; }}
.frame-box img {{ width: 100%; height: 100%; display: block; }}
.safe-zone {{ position: absolute; top: 9.375%; bottom: 16.667%; left: 8.889%; right: 8.889%; border: 1.5px dashed rgba(229,207,160,0.38); pointer-events: none; }}
.caption {{ display: flex; justify-content: space-between; align-items: center; padding: 0 4px; }}
.ts {{ font-size: 17px; font-weight: 600; color: #DFC48A; font-variant-numeric: tabular-nums; }}
.lbl {{ font-size: 15px; color: #B8B1A5; }}
</style></head><body>
<div class="hdr"><div class="title">{meta["title"]}</div><div class="meta">{meta["subtitle"]} · Dashed gold box = safe zone (top 180px · bottom 320px · sides 96px)</div></div>
<div class="grid">{"".join(cells_html)}</div>
</body></html>"""
            sheet_html_path = html_path + ".sheet.html"
            Path(sheet_html_path).write_text(sheet_html, encoding="utf-8")
            sp = context.new_page()
            sp.set_viewport_size({"width": 1920, "height": 2220})
            sp.goto(Path(sheet_html_path).as_uri(), wait_until="load")
            sp.evaluate("() => document.fonts.ready")
            sp.wait_for_timeout(80)
            os.makedirs(os.path.dirname(sheet_path), exist_ok=True)
            sp.screenshot(path=sheet_path, full_page=False)
            sp.close()

        browser.close()
except Exception:
    if ff.poll() is None:
        ff.kill()
    raise
`;

  return new Promise((resolvePromise, rejectPromise) => {
    const child = spawn(pythonBin, ['-c', pyScript], { stdio: ['pipe', 'inherit', 'inherit'] });
    child.on('error', rejectPromise);
    child.on('close', (code) => {
      if (code === 0) resolvePromise();
      else rejectPromise(new Error(`Python Playwright worker exited with code ${code}`));
    });
    child.stdin.write(
      JSON.stringify({
        html_path: htmlPath,
        mp4_path: mp4Path,
        sheet_path: sheetPath,
        fps,
        duration,
        total_frames: totalFrames,
        audio_path: audioPath || '',
        ffmpeg_bin: ffmpegBin,
        sample_indices: sampleIndices,
        sample_labels: sampleLabels,
        meta,
        font_css_path: fontCssPath,
      })
    );
    child.stdin.end();
  });
}

function parseArgs(argv) {
  const args = {
    id: '',
    lang: 'ar',
    fps: 30,
    duration: 15,
    audio: '',
    queue: DEFAULT_QUEUE_PATH,
    outDir: DEFAULT_OUT_DIR,
    out: '',
    contactSheet: true,
    help: false,
  };

  for (let i = 0; i < argv.length; i++) {
    const tok = argv[i];
    const next = () => {
      i += 1;
      return argv[i] ?? '';
    };
    switch (tok) {
      case '--id':
        args.id = next();
        break;
      case '--lang':
        args.lang = next().toLowerCase();
        break;
      case '--fps':
        args.fps = Number(next());
        break;
      case '--duration':
        args.duration = Number(next());
        break;
      case '--audio':
        args.audio = resolve(next());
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
      case '--no-contact-sheet':
        args.contactSheet = false;
        break;
      case '--help':
      case '-h':
        args.help = true;
        break;
      default:
        break;
    }
  }
  return args;
}

function printHelp() {
  process.stdout.write(`Usage: node generate_reel.mjs --id <post-id> [options]

Options:
  --id <post-id>        Post ID from content_queue.json (required unless queue has default)
  --lang <ar|en>        Monolingual reel language (default: ar)
  --fps <30|60>         Frame rate (default: 30)
  --duration <sec>      Reel duration in seconds (default: 15)
  --audio <path>        Optional background audio track (looped & faded gently)
  --out-dir <dir>       Output directory (default: brand/marketing/output/reels)
  --out <path>          Exact output MP4 path
  --queue <path>        Custom content_queue.json path
  --no-contact-sheet    Skip generating the 6-frame QA contact sheet PNG
`);
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  if (args.help) {
    printHelp();
    return;
  }

  if (args.lang !== 'ar' && args.lang !== 'en') {
    throw new Error(`Invalid --lang "${args.lang}". Must be "ar" or "en".`);
  }
  if (![24, 30, 60].includes(args.fps)) {
    throw new Error(`Invalid --fps "${args.fps}". Use 30 or 60.`);
  }
  if (!(args.duration >= 4 && args.duration <= 60)) {
    throw new Error(`Invalid --duration "${args.duration}". Use a value between 4 and 60 seconds.`);
  }
  if (args.audio && !existsSync(args.audio)) {
    throw new Error(`Audio file not found: ${args.audio}`);
  }

  const queueData = JSON.parse(readFileSync(args.queue, 'utf8'));
  const posts = Array.isArray(queueData.posts) ? queueData.posts : [];
  let post = null;
  if (args.id) {
    post = posts.find((p) => p.id === args.id) || null;
    if (!post && !REEL_PRESETS[args.id]) {
      throw new Error(`Post ID "${args.id}" not found in ${args.queue}`);
    }
    if (!post) post = { id: args.id };
  } else if (posts.length > 0) {
    post = posts[0];
  } else {
    throw new Error(`No posts found in ${args.queue}`);
  }

  const ffmpegBin = findBinary(['/opt/homebrew/bin/ffmpeg', '/usr/local/bin/ffmpeg', '/usr/bin/ffmpeg'], 'ffmpeg');
  const pythonBin = findBinary(
    ['/opt/homebrew/opt/python@3.14/bin/python3.14', '/opt/homebrew/bin/python3', '/usr/bin/python3'],
    'Python 3 with Playwright'
  );

  const emblem = loadCanonicalEmblemSvgData();
  const fontCss = buildFontFaceCss();
  const cfg = resolveReelConfig(post, args.lang);
  const html = buildReelHtml({ post, lang: args.lang, duration: args.duration, cfg, emblem, fontCss });

  mkdirSync(args.outDir, { recursive: true });
  const mp4Path = args.out || join(args.outDir, `${post.id}-${args.lang}-1080x1920.mp4`);
  const sheetPath = args.contactSheet
    ? join(dirname(mp4Path), `${post.id}-${args.lang}-contact-sheet.png`)
    : '';

  const workDir = mkdtempSync(join(tmpdir(), 'mishkaah-reel-'));
  const htmlPath = join(workDir, 'reel.html');
  const fontCssPath = join(workDir, 'fonts.css');

  try {
    writeFileSync(htmlPath, html, 'utf8');
    writeFileSync(fontCssPath, fontCss, 'utf8');

    process.stdout.write(
      `Rendering reel: ${post.id} (${args.lang}) -> ${mp4Path} [${VIDEO_W}x${VIDEO_H}, ${args.fps}fps, ${args.duration}s]\n`
    );
    await runPythonRender({
      htmlPath,
      mp4Path,
      sheetPath,
      fps: args.fps,
      duration: args.duration,
      audioPath: args.audio,
      ffmpegBin,
      pythonBin,
      meta: {
        title: `${post.id} · ${args.lang.toUpperCase()}`,
        subtitle: `${VIDEO_W}×${VIDEO_H} · ${args.fps}fps · ${args.duration}s`,
      },
      fontCssPath,
    });

    const sizeMb = (statSync(mp4Path).size / (1024 * 1024)).toFixed(2);
    process.stdout.write(`Done: ${mp4Path} (${sizeMb} MB)\n`);
    if (sheetPath && existsSync(sheetPath)) {
      const sheetKb = (statSync(sheetPath).size / 1024).toFixed(1);
      process.stdout.write(`Contact sheet: ${sheetPath} (${sheetKb} KB)\n`);
    }
  } finally {
    rmSync(workDir, { recursive: true, force: true });
  }
}

if (import.meta.url === pathToFileURL(process.argv[1] || '').href) {
  main().catch((err) => {
    process.stderr.write(`Error: ${err?.message ?? String(err)}\n`);
    process.exitCode = 1;
  });
}
