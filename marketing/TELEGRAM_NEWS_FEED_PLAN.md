# Mishkaah — Telegram News Feed & Multi-Channel Publishing Plan

> **Canonical Brand Motto:** *مِسَاحَتُكَ لِلعُلُومِ الإِسْلَامِيَّةِ المَوْثُوقَة* (*Your home for trusted Islamic knowledge*)
> **Primary Channels:** Telegram `@mishkaah_org` · Bot `@mishkaah_org_bot` · Web Preview `https://web.mishkaah.org` · Landing `https://mishkaah.org`
> **Operating Cost Target:** USD 0/mo (Cloudflare Workers + R2/KV free tier, zero paid social scheduling SaaS required)

---

## 1. Outbound Publishing Pipeline

All editorial posts originate in [`content_queue.json`](./content_queue.json) and follow a strict human-gated lifecycle:

```
draft  ──(owner editorial & source verification)──►  approved  ──(--send after --dry-run)──►  published
```

### 1.1 Editorial Gate Before Every Publish
1. **Substance-First Check:** Lead with authentic primary sources, scholarly depth, and concrete capabilities—never advertise expected craftsmanship (animations, transitions, scrolling, or tap counters).
2. **Guardrail Check (`publish_telegram_post.mjs`):**
   - Run **without** `--send` first (`--dry-run` is the default).
   - Blocks developer jargon, inline backticks, GitHub URLs, commit hashes, legacy slogans, table-stakes bragging, and premature stable/store launch claims unless `--allow-stable` is explicitly passed after Stable is declared.
   - Enforces Telegram HTML tag balance and caption length limits (`<= 1024` visible chars for `sendPhoto`/`sendVideo`, `<= 4096` for `sendMessage`).
3. **Media Pairing Commands:**
   - **Static card (`4:5`, `1080×1350`):**
     ```bash
     node brand/marketing/scripts/publish_telegram_post.mjs \
       --id <post-id> \
       --media-type photo \
       --photo brand/marketing/output/<post-id>-1080x1350.png \
       --dry-run
     ```
   - **Video / Live Reel (`9:16` `1080×1920` or `16:9` `1280×720`):**
     ```bash
     node brand/marketing/scripts/publish_telegram_post.mjs \
       --id <post-id> \
       --media-type video \
       --video brand/marketing/output/reels/<scenario>-ar-1080x1920.mp4 \
       --thumb brand/marketing/output/<post-id>-1280x720.png \
       --dry-run
     ```
   - Live publishing appends `--send` via Infisical secrets (`TELEGRAM_BOT_TOKEN`, `TELEGRAM_CHANNEL_ID`) only after owner approval.

### 1.2 Weekly Multi-Channel Cadence (Cairo Time)

| Day | Telegram (`@mishkaah_org`) | YouTube | Notes |
| :--- | :--- | :--- | :--- |
| **Monday (10:00)** | Feature Spotlight card (`4:5`, `1080×1350`) + Arabic note | — | Pull one `approved` pillar from the 20-pillar catalog |
| **Wednesday (19:00)** | Live Demo Video (`sendVideo`, `supports_streaming: true`) + caption | **YouTube Short (`9:16`, `1080×1920`)** | Open at `0–2s` on real in-app payoff; zero intro logo slate |
| **Thursday (18:00)** | **Telegram Story (`9:16`, `1080×1920`)** teaser | **Landscape Video (`16:9`, `1280×720`)** + custom `1280×720` thumbnail | Paired with WhatsApp Status teaser using the same `9:16` PNG |
| **Friday (Post-Jumu'ah)** | Release announcement via `@mishkaah_org_bot` (when shipping) | — | Plain-language Arabic summary linking `mishkaah.org/changelog` |
| **Sunday (Optional)** | 1-question community poll in discussion group | — | Ask for preferred Tafseer defaults, Matn requests, or Mushaf feedback |

> **Preview-stage accuracy:** Keep every caption accurate: *النسخة التجريبية متاحة الآن عبر الويب (`web.mishkaah.org`)، وتطبيقات الجوال في تجربة مغلقة حالياً*. Never announce App Store or Google Play availability before Stable is declared.

---

## 2. Inbound Telegram News Feed Architecture (`USD 0/mo`)

Readers on `mishkaah.org` and inside the app can read official `@mishkaah_org` announcements **without ever contacting Telegram servers directly**—preserving reader IP privacy under `عهد مِشْكَاة` and avoiding CORS/rate-limit issues.

```
@mishkaah_org channel post / edit
        │
        ▼ (Telegram Bot API webhook over HTTPS)
  Cloudflare Worker (verify X-Telegram-Bot-Api-Secret-Token)
        │  • Accepts only channel_post & edited_channel_post from @mishkaah_org
        │  • Sanitizes HTML -> plain text + safe https:// links only
        │  • Extracts title, excerpt, timestamp, permalink, media type
        │  • Keeps newest 50 items sorted by published_at DESC
        ▼
  R2 Object / KV Key: feed/news.v1.json
        │  (Served at https://packs.mishkaah.org/feed/news.v1.json)
        │  (Cache-Control: public, max-age=900)
        ├──► mishkaah.org & mishkaah.org/en/ lightweight news widget
        └──► Optional in-app "أخبار وتحديثات مِشْكَاة" drawer (opt-in fetch)
```

### 2.1 Why This Preserves `عهد مِشْكَاة`
- **Zero User IP Sent to Telegram:** Client browsers and mobile apps fetch only from `packs.mishkaah.org` (our existing Cloudflare CDN origin)—never `api.telegram.org` or embedded `t.me` scripts.
- **Zero Cookies, Trackers, or Auth:** The endpoint is a static, public, read-only JSON document cached at the edge for 15 minutes (`max-age=900`).
- **USD 0/mo Free Tier:** A single low-traffic channel produces ~4–20 webhook events per month—orders of magnitude below Cloudflare Workers, KV, and R2 free-tier quotas.

### 2.2 Exact Feed Schema (`news.v1.json`)

```json
{
  "schema_version": "1.0.0",
  "channel": "@mishkaah_org",
  "channel_url": "https://t.me/mishkaah_org",
  "updated_at": "2026-12-30T10:00:00Z",
  "max_items": 50,
  "items": [
    {
      "id": 142,
      "published_at": "2026-12-30T08:00:00Z",
      "edited_at": null,
      "lang": "ar",
      "kind": "photo",
      "title": "الحديث الواحد برواياته وأسانيده",
      "summary": "في مِشْكَاة، تجتمع أكثر من ٧٢ ألف رواية من ١٤ ديواناً موثّقاً في صفحةٍ واحدة.",
      "text": "Full sanitized plain-text body (newlines preserved, zero raw HTML).",
      "links": [
        {
          "label": "web.mishkaah.org",
          "url": "https://web.mishkaah.org"
        }
      ],
      "telegram_url": "https://t.me/mishkaah_org/142",
      "pinned": false
    }
  ]
}
```

#### Field Constraints
| Field | Type | Rule |
| :--- | :--- | :--- |
| `schema_version` | string | Fixed `"1.0.0"` until breaking format change (`news.v2.json`) |
| `items` | array | Hard-capped at **50** newest items; `edited_channel_post` updates matching `id` in place |
| `kind` | enum | `"text"` · `"photo"` · `"video"` · `"document"` · `"poll"` |
| `title` | string | First line of post (trimmed, `<= 120` chars) |
| `summary` | string | Up to `220` chars plain text for compact homepage cards |
| `text` | string | Full sanitized plain text (no `<script>`, no inline HTML, no control chars) |
| `links` | array | Only `https://` URLs allow-listed to `mishkaah.org`, `web.mishkaah.org`, `t.me/mishkaah_org`, or verified YouTube URLs |
| `telegram_url` | string | Canonical `https://t.me/mishkaah_org/<message_id>` |

### 2.3 Worker Security Checklist
- [ ] **Secret Header Verification:** Reject every webhook request unless `X-Telegram-Bot-Api-Secret-Token` matches `env.TELEGRAM_WEBHOOK_SECRET` using constant-time comparison (`crypto.subtle.timingSafeEqual` or HMAC digest equality).
- [ ] **Chat ID Allow-List:** Ignore any update whose `chat.id` does not exactly match `env.TELEGRAM_ALLOWED_CHANNEL_ID` (numeric negative ID for `@mishkaah_org`).
- [ ] **Update Type Allow-List:** Process only `channel_post` and `edited_channel_post`. Drop private messages, inline queries, callback queries, and group chat chatter immediately with `200 OK`.
- [ ] **Strict Sanitization:** Strip all HTML/Markdown tags before storing `title`, `summary`, and `text`. Filter `links` strictly to `https://` allow-listed hosts; never render unescaped post text via `innerHTML`.
- [ ] **No Token Logging:** Never log `TELEGRAM_BOT_TOKEN`, `TELEGRAM_WEBHOOK_SECRET`, or full request headers.
- [ ] **Read Endpoint Hardening:** `GET /feed/news.v1.json` returns `Cache-Control: public, max-age=900`, `X-Content-Type-Options: nosniff`, `Access-Control-Allow-Origin: https://mishkaah.org` (and `https://web.mishkaah.org`), and rejects non-`GET`/`HEAD` requests.
- [ ] **Bounded Payload:** Cap stored JSON at 50 items and truncate any individual `text` over `4096` chars.

### 2.4 Cloudflare Setup Steps (One-Time Owner Runbook)
1. **Create Storage:** Reuse the existing `packs.mishkaah.org` R2 bucket (or create a small KV namespace) for the single object `feed/news.v1.json`.
2. **Generate Secret:** Generate a 32-byte random secret token for the webhook and store both `TELEGRAM_WEBHOOK_SECRET` and `TELEGRAM_ALLOWED_CHANNEL_ID` in Infisical and as Cloudflare Worker secrets (`wrangler secret put`).
3. **Deploy Worker:**
   - `POST /webhooks/telegram-news` — validates secret header, chat ID, sanitizes post, updates `feed/news.v1.json` in R2/KV, and purges edge cache if needed.
   - `GET /feed/news.v1.json` — serves the object with `Cache-Control: public, max-age=900`.
4. **Register Webhook via Bot API** (run once with token in Infisical; never commit tokens):
   ```bash
   curl -X POST "https://api.telegram.org/bot<TOKEN>/setWebhook" \
     -H "content-type: application/json" \
     -d '{
       "url": "https://packs.mishkaah.org/webhooks/telegram-news",
       "secret_token": "<TELEGRAM_WEBHOOK_SECRET>",
       "allowed_updates": ["channel_post", "edited_channel_post"],
       "drop_pending_updates": false
     }'
   ```
5. **Verify Live Feed:** Post a test message or check `getWebhookInfo`, then verify `curl -sI https://packs.mishkaah.org/feed/news.v1.json` returns `200`, `application/json`, and `cache-control: public, max-age=900`.
6. **Wire Consumers:**
   - **`mishkaah.org`:** Render a compact Arabic/English news strip reading the newest 3 items at build time or client-side fetch with graceful hidden fallback when offline/empty.
   - **In-app drawer (optional):** Add *أخبار وتحديثات مِشْكَاة* inside Settings/About fetching `news.v1.json` only when the reader explicitly opens the drawer—never on cold launch.
