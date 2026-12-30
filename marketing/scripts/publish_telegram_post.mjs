#!/usr/bin/env node
/**
 * Safe Telegram publisher for `@mishkaah_org` via `@mishkaah_org_bot`.
 *
 * Safety invariants:
 *   - DEFAULTS TO DRY-RUN (`--dry-run` is active unless `--send` is explicitly passed).
 *   - Reads `TELEGRAM_BOT_TOKEN` & `TELEGRAM_CHANNEL_ID` strictly from environment
 *     (designed for `infisical run --projectId=b9e5aa5e-29e9-416d-9c21-ae8efb097345 --env=prod -- node ...`).
 *   - NEVER prints or leaks bot tokens in stdout or error messages.
 *   - Blocks developer jargon, unnatural banned Arabic phrases, and premature "stable launched"
 *     announcements unless `--allow-stable` is explicitly passed.
 *   - Supports `--id <post_id>` (from content_queue.json), `--text-file <path>`,
 *     `--media-type photo|video` (default `photo`), `--photo <png>`, `--video <mp4>`,
 *     and `--thumb <png>` (Telegram `sendPhoto`, `sendVideo` with `supports_streaming: true`,
 *     or `sendMessage` HTML).
 *
 * Zero external dependencies — Node.js 20/22+ built-ins only.
 */

import { existsSync, readFileSync, statSync } from 'node:fs';
import { basename, dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);
const DEFAULT_QUEUE_PATH = resolve(__dirname, '..', 'content_queue.json');

const TELEGRAM_MESSAGE_MAX_CHARS = 4096;
const TELEGRAM_CAPTION_MAX_CHARS = 1024;

// Developer jargon & repo leaks strictly barred from everyday Telegram posts
const BANNED_JARGON_RULES = [
  { label: 'GitHub URL', regex: /https?:\/\/github\.com\/\S+/gi },
  { label: 'Raw commit hash', regex: /\b(?=[0-9a-f]*[0-9])(?=[0-9a-f]*[a-f])[0-9a-f]{8,40}\b/gi },
  { label: 'Open-source phrasing', regex: /open[\s-]?source|مفتوح(?:ة)?\s+المصدر/gi },
  {
    label: 'Developer jargon',
    regex: /\b(sha-?256|sqlite|wasm|zstd|gzip|base64url|apk|aab|ipa|gradle|jdk|ci\/cd|posthog|openiti|rrf|fts5?)\b/gi,
  },
  { label: 'Inline code backticks', regex: /`[^`]+`/g },
  { label: 'Banned unnatural Arabic phrase', regex: /تصميم\s+سكينة|متابعة\s+هادئة/g },
  {
    label: 'Banned legacy slogan or table-stakes phrase',
    regex: /نَصٌّ\s+مَصُون|نص\s+مصون|وَعِلْمٌ\s+مَأْمُون|وعلم\s+مأمون|Preserved Text\. Trusted Knowledge\.|Wave\s+1|الانتقال\s+السلس|تنقّل\s+سلس|بسلاسة|حركة\s+سلسة|smooth\s+transitions|smoothly|fluid\s+animations/gi,
  },
];

// Premature stable / app-store launch claims blocked unless --allow-stable is set
const PREMATURE_STABLE_RULES = [
  {
    label: 'Premature Arabic stable launch claim',
    regex: /(?:تم|أطلقنا|نعلن)\s+إطلاق\s+الإصدار\s+المستقر|الإصدار\s+المستقر\s+(?:متاح|متوفر)\s+الآن|متوفر\s+الآن\s+على\s+(?:متجر\s+أبل|آب\s+ستور|جوجل\s+بلاي)/gi,
  },
  {
    label: 'Premature English stable/store launch claim',
    regex: /stable\s+(?:release|version)\s+is\s+(?:now\s+)?(?:live|out|available)|now\s+available\s+on\s+(?:the\s+)?(?:app\s+store|google\s+play)/gi,
  },
];

export function escapeHtml(value) {
  return String(value ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;');
}

function stripHtmlForLengthCheck(html) {
  return String(html ?? '')
    .replace(/<[^>]+>/g, '')
    .replaceAll('&amp;', '&')
    .replaceAll('&lt;', '<')
    .replaceAll('&gt;', '>')
    .replaceAll('&quot;', '"');
}

export function validatePostContent(html, { allowStable = false, hasPhoto = false } = {}) {
  const errors = [];
  const text = String(html ?? '').trim();

  if (!text) {
    errors.push('Post content is empty.');
    return errors;
  }

  for (const rule of BANNED_JARGON_RULES) {
    const matches = text.match(rule.regex);
    if (matches && matches.length > 0) {
      errors.push(`${rule.label} detected: ${[...new Set(matches)].join(', ')}`);
    }
  }

  if (!allowStable) {
    for (const rule of PREMATURE_STABLE_RULES) {
      const matches = text.match(rule.regex);
      if (matches && matches.length > 0) {
        errors.push(
          `${rule.label} detected (pass --allow-stable only after owner declares Stable): ${matches.join(', ')}`
        );
      }
    }
  }

  const visibleLen = stripHtmlForLengthCheck(text).length;
  const maxLen = hasPhoto ? TELEGRAM_CAPTION_MAX_CHARS : TELEGRAM_MESSAGE_MAX_CHARS;
  if (visibleLen > maxLen) {
    errors.push(
      `Visible text length (${visibleLen}) exceeds Telegram ${hasPhoto ? 'photo caption' : 'message'} limit (${maxLen}).`
    );
  }

  // Basic tag balance check for supported Telegram tags
  for (const tag of ['b', 'i', 'u', 's', 'a']) {
    const opens = (text.match(new RegExp(`<${tag}(\\s|>)`, 'gi')) || []).length;
    const closes = (text.match(new RegExp(`</${tag}>`, 'gi')) || []).length;
    if (opens !== closes) {
      errors.push(`Unbalanced <${tag}> HTML tag (${opens} open vs ${closes} close).`);
    }
  }

  return errors;
}

function loadPostFromQueue(queuePath, postId) {
  const data = JSON.parse(readFileSync(queuePath, 'utf8'));
  const posts = Array.isArray(data.posts) ? data.posts : [];
  const post = posts.find((p) => p.id === postId);
  if (!post) {
    throw new Error(`Post ID "${postId}" not found in ${queuePath}`);
  }
  const html = post.variants?.telegram_ar || escapeHtml(post.body_ar || '');
  return { post, html };
}

function detectMimeType(filePath) {
  const lower = filePath.toLowerCase();
  if (lower.endsWith('.jpg') || lower.endsWith('.jpeg')) return 'image/jpeg';
  if (lower.endsWith('.webp')) return 'image/webp';
  if (lower.endsWith('.mp4')) return 'video/mp4';
  if (lower.endsWith('.mov')) return 'video/quicktime';
  if (lower.endsWith('.webm')) return 'video/webm';
  return 'image/png';
}

export async function sendTelegramMessage({ botToken, channelId, html, fetchImpl = fetch }) {
  const url = `https://api.telegram.org/bot${botToken}/sendMessage`;
  const response = await fetchImpl(url, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({
      chat_id: channelId,
      text: html,
      parse_mode: 'HTML',
      link_preview_options: { is_disabled: true },
    }),
  });

  if (!response.ok) {
    const bodyText = await response.text().catch(() => '');
    const safeDetail = bodyText.replaceAll(botToken, '[REDACTED]');
    throw new Error(`Telegram sendMessage HTTP ${response.status}: ${safeDetail.slice(0, 300)}`);
  }

  const payload = await response.json();
  if (!payload?.ok) {
    throw new Error(`Telegram sendMessage rejected: ${String(payload?.description ?? 'unknown error')}`);
  }
  return payload.result;
}

export async function sendTelegramPhoto({ botToken, channelId, html, photoPath, fetchImpl = fetch }) {
  const url = `https://api.telegram.org/bot${botToken}/sendPhoto`;
  const fileBytes = readFileSync(photoPath);
  const blob = new Blob([fileBytes], { type: detectMimeType(photoPath) });

  const form = new FormData();
  form.append('chat_id', channelId);
  form.append('caption', html);
  form.append('parse_mode', 'HTML');
  form.append('photo', blob, basename(photoPath));

  const response = await fetchImpl(url, {
    method: 'POST',
    body: form,
  });

  if (!response.ok) {
    const bodyText = await response.text().catch(() => '');
    const safeDetail = bodyText.replaceAll(botToken, '[REDACTED]');
    throw new Error(`Telegram sendPhoto HTTP ${response.status}: ${safeDetail.slice(0, 300)}`);
  }

  const payload = await response.json();
  if (!payload?.ok) {
    throw new Error(`Telegram sendPhoto rejected: ${String(payload?.description ?? 'unknown error')}`);
  }
  return payload.result;
}

export async function sendTelegramVideo({
  botToken,
  channelId,
  html,
  videoPath,
  thumbPath = '',
  fetchImpl = fetch,
}) {
  const url = `https://api.telegram.org/bot${botToken}/sendVideo`;
  const videoBytes = readFileSync(videoPath);
  const videoBlob = new Blob([videoBytes], { type: detectMimeType(videoPath) });

  const form = new FormData();
  form.append('chat_id', channelId);
  form.append('caption', html);
  form.append('parse_mode', 'HTML');
  form.append('supports_streaming', 'true');
  form.append('video', videoBlob, basename(videoPath));

  if (thumbPath) {
    const thumbBytes = readFileSync(thumbPath);
    const thumbBlob = new Blob([thumbBytes], { type: detectMimeType(thumbPath) });
    form.append('thumbnail', thumbBlob, basename(thumbPath));
  }

  const response = await fetchImpl(url, {
    method: 'POST',
    body: form,
  });

  if (!response.ok) {
    const bodyText = await response.text().catch(() => '');
    const safeDetail = bodyText.replaceAll(botToken, '[REDACTED]');
    throw new Error(`Telegram sendVideo HTTP ${response.status}: ${safeDetail.slice(0, 300)}`);
  }

  const payload = await response.json();
  if (!payload?.ok) {
    throw new Error(`Telegram sendVideo rejected: ${String(payload?.description ?? 'unknown error')}`);
  }
  return payload.result;
}

function parseArgs(argv) {
  const args = {
    id: '',
    queue: DEFAULT_QUEUE_PATH,
    textFile: '',
    mediaType: 'photo',
    photo: '',
    video: '',
    thumb: '',
    send: false,
    dryRun: true,
    allowStable: false,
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
      case '--queue':
        args.queue = resolve(next());
        break;
      case '--text-file':
        args.textFile = resolve(next());
        break;
      case '--media-type':
        args.mediaType = next().toLowerCase();
        break;
      case '--photo':
        args.photo = resolve(next());
        break;
      case '--video':
        args.video = resolve(next());
        break;
      case '--thumb':
        args.thumb = resolve(next());
        break;
      case '--send':
        args.send = true;
        args.dryRun = false;
        break;
      case '--dry-run':
        args.dryRun = true;
        args.send = false;
        break;
      case '--allow-stable':
        args.allowStable = true;
        break;
      default:
        break;
    }
  }
  return args;
}

async function main() {
  const args = parseArgs(process.argv.slice(2));

  if (!args.id && !args.textFile) {
    throw new Error('Specify either --id <post_id> or --text-file <path>.');
  }
  if (args.id && args.textFile) {
    throw new Error('Use either --id or --text-file, not both.');
  }
  if (args.mediaType !== 'photo' && args.mediaType !== 'video') {
    throw new Error(`Unsupported --media-type "${args.mediaType}". Use photo or video.`);
  }
  if (args.video && args.mediaType === 'photo') {
    args.mediaType = 'video';
  }
  if (args.mediaType === 'video' && !args.video) {
    throw new Error('Specify --video <path.mp4> when --media-type video is selected.');
  }

  let html = '';
  let sourceMeta = '';
  if (args.id) {
    const loaded = loadPostFromQueue(args.queue, args.id);
    html = loaded.html;
    sourceMeta = `queue:${args.id} (status=${loaded.post.status})`;
  } else {
    html = readFileSync(args.textFile, 'utf8').trim();
    sourceMeta = `file:${args.textFile}`;
  }

  let photoInfo = null;
  if (args.mediaType === 'photo' && args.photo) {
    if (!existsSync(args.photo)) {
      throw new Error(`Photo file not found: ${args.photo}`);
    }
    const sizeKb = (statSync(args.photo).size / 1024).toFixed(1);
    photoInfo = `${args.photo} (${sizeKb} KB)`;
  }

  let videoInfo = null;
  let thumbInfo = null;
  if (args.mediaType === 'video') {
    if (!existsSync(args.video)) {
      throw new Error(`Video file not found: ${args.video}`);
    }
    const sizeMb = (statSync(args.video).size / (1024 * 1024)).toFixed(2);
    videoInfo = `${args.video} (${sizeMb} MB, supports_streaming=true)`;
    if (args.thumb) {
      if (!existsSync(args.thumb)) {
        throw new Error(`Thumbnail file not found: ${args.thumb}`);
      }
      const thumbKb = (statSync(args.thumb).size / 1024).toFixed(1);
      thumbInfo = `${args.thumb} (${thumbKb} KB)`;
    }
  }

  const hasCaptionMedia = Boolean(
    (args.mediaType === 'photo' && args.photo) || args.mediaType === 'video'
  );
  const errors = validatePostContent(html, {
    allowStable: args.allowStable,
    hasPhoto: hasCaptionMedia,
  });
  if (errors.length > 0) {
    process.stderr.write('Guardrail check FAILED:\n');
    for (const err of errors) {
      process.stderr.write(`  - ${err}\n`);
    }
    process.exitCode = 1;
    return;
  }

  const visibleLen = stripHtmlForLengthCheck(html).length;
  const method =
    args.mediaType === 'video' ? 'sendVideo' : args.photo ? 'sendPhoto' : 'sendMessage';

  if (args.dryRun || !args.send) {
    const mediaLines =
      args.mediaType === 'video'
        ? [`Video:    ${videoInfo}`, `Thumb:    ${thumbInfo || 'none'}`]
        : [`Photo:    ${photoInfo || 'none'}`];
    process.stdout.write(
      [
        '=== DRY-RUN (no network call; pass --send to publish) ===',
        `Source:   ${sourceMeta}`,
        `Endpoint: Telegram Bot API (${method})`,
        `Channel:  ${process.env.TELEGRAM_CHANNEL_ID?.trim() || '@mishkaah_org (default)'}`,
        `Media:    ${args.mediaType}`,
        ...mediaLines,
        `Length:   ${visibleLen} visible chars (limit ${hasCaptionMedia ? TELEGRAM_CAPTION_MAX_CHARS : TELEGRAM_MESSAGE_MAX_CHARS})`,
        `Stable:   ${args.allowStable ? 'allowed (--allow-stable)' : 'blocked (preview guard active)'}`,
        'Guardrails: PASSED',
        '--- HTML Payload ---',
        html,
        '--------------------',
      ].join('\n') + '\n'
    );
    return;
  }

  const botToken = process.env.TELEGRAM_BOT_TOKEN?.trim() || '';
  const channelId = process.env.TELEGRAM_CHANNEL_ID?.trim() || '';
  if (!botToken || !channelId) {
    throw new Error(
      'Missing TELEGRAM_BOT_TOKEN or TELEGRAM_CHANNEL_ID. Run via: infisical run --projectId=b9e5aa5e-29e9-416d-9c21-ae8efb097345 --env=prod -- node ... --send'
    );
  }

  const result =
    args.mediaType === 'video'
      ? await sendTelegramVideo({
          botToken,
          channelId,
          html,
          videoPath: args.video,
          thumbPath: args.thumb,
        })
      : args.photo
        ? await sendTelegramPhoto({ botToken, channelId, html, photoPath: args.photo })
        : await sendTelegramMessage({ botToken, channelId, html });

  process.stdout.write(
    `Published Telegram post via ${method} (channel=${channelId}, message_id=${result?.message_id ?? 'unknown'}).\n`
  );
}

if (import.meta.url === pathToFileURL(process.argv[1] || '').href) {
  main().catch((err) => {
    const token = process.env.TELEGRAM_BOT_TOKEN?.trim();
    const rawMsg = err?.message ?? String(err);
    const safeMsg = token ? rawMsg.replaceAll(token, '[REDACTED]') : rawMsg;
    process.stderr.write(`Error: ${safeMsg}\n`);
    process.exitCode = 1;
  });
}
