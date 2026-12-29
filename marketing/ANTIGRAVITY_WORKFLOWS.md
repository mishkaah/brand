# Antigravity Desktop Automation Recipes — Mishkaah Marketing

Ready-to-install scheduled automation recipes following the Antigravity `/automation` sidecar specification (`"builtin": "schedule"`, `CRON_TZ=Africa/Cairo`, strict least-privilege `agent_permissions`, **draft-only by default**).

> [!IMPORTANT]
> **Human-in-the-Loop Safety Invariant:**
> None of these automations hold Telegram bot tokens, Infisical send flags, or social credentials. They **never** run `publish_telegram_post.mjs --send` and **never** post publicly. Every recipe writes drafts, preview PNGs, or private owner digests locally for your review.

---

## How to Install & Enable Any Recipe in Antigravity Desktop

1. **Create the sidecar folder** under your Antigravity config directory:
   ```bash
   mkdir -p ~/.gemini/config/sidecars/<sidecar-id>
   ```
2. **Copy the recipe's JSON** into `~/.gemini/config/sidecars/<sidecar-id>/sidecar.json`.
3. **Every new automation starts DISABLED** by design in Antigravity Desktop.
4. **Run a manual test first (Recommended):** In Antigravity Desktop, open the **Automations** dashboard (or ask Antigravity *"run a test of `<display_name>`"*), confirm the generated drafts/PNGs look right, and verify no permissions were auto-denied.
5. **Enable manually when ready:** Toggle **Enable** on the automation card in the Antigravity **Automations** dashboard (`sidecar://dashboard`). It will not run on schedule until you explicitly turn it on.

---

## Recipe 1 — Weekly Monday Editorial & Promo Card Draft Generator

- **Sidecar ID:** `mishkaah-weekly-editorial-drafts`
- **Schedule:** Every Monday at **10:00 AM** `Africa/Cairo` (`CRON_TZ=Africa/Cairo 0 10 * * 1`)
- **Expected Output:** Appends **2 fresh `status: "draft"` posts** to `/Users/elkattan/Developer/personal/mishkaah/brand/marketing/content_queue.json` and renders preview PNGs (`1080×1350` & `1200×675`) into `/Users/elkattan/Developer/personal/mishkaah/brand/marketing/output/`.

### `~/.gemini/config/sidecars/mishkaah-weekly-editorial-drafts/sidecar.json`

```json
{
  "builtin": "schedule",
  "args": [
    "CRON_TZ=Africa/Cairo 0 10 * * 1",
    "agentapi",
    "new-conversation",
    "--model=pro",
    "--",
    "Generate 2 fresh draft social posts for Mishkaah and render their preview promo cards. Steps: (1) Read /Users/elkattan/Developer/personal/mishkaah/brand/marketing/MARKETING_PLAYBOOK.md (guardrails) and /Users/elkattan/Developer/personal/mishkaah/brand/marketing/content_queue.json (existing IDs so you never duplicate topics). (2) Inspect the last 7 days of git log in /Users/elkattan/Developer/personal/mishkaah/app and /Users/elkattan/Developer/personal/mishkaah/landing, plus /Users/elkattan/Developer/personal/mishkaah/app/apps/mishkaah/CHANGELOG.md and any latest digest in /Users/elkattan/Developer/personal/mishkaah/brand/marketing/digests/ for top-used modules. (3) Pick 2 verified, reader-relevant highlights (zero developer jargon in Arabic copy, zero unnatural phrases like تصميم سكينة or متابعة هادئة, zero premature stable release announcements—always state Web preview live and Mobile in closed preview). (4) Append 2 new entries with status 'draft' and exact verified_fact_source paths to /Users/elkattan/Developer/personal/mishkaah/brand/marketing/content_queue.json. (5) For each new post id, run: node /Users/elkattan/Developer/personal/mishkaah/brand/marketing/scripts/generate_promo_card.mjs --id <id> --format both and verify via publish_telegram_post.mjs --id <id> --dry-run (NEVER pass --send). (6) Summarize the 2 new post IDs, rendered PNG paths, and dry-run check results."
  ],
  "restart_policy": "always",
  "display_name": "Mishkaah Weekly Editorial Drafts",
  "description": "Every Monday at 10:00 AM (Africa/Cairo), drafts 2 verified bilingual posts from recent commits and top modules, appends them to content_queue.json, and renders preview promo cards (draft-only, never posts).",
  "agent_permissions": {
    "workspace_uris": [
      "file:///Users/elkattan/Developer/personal/mishkaah/brand/marketing"
    ],
    "access_grants": [
      "read_file(/Users/elkattan/Developer/personal/mishkaah/app/apps/mishkaah/CHANGELOG.md)",
      "read_file(/Users/elkattan/Developer/personal/mishkaah/landing/src/i18n/copy.ts)",
      "read_file(/Users/elkattan/Developer/personal/mishkaah/brand/marketing)",
      "write_file(/Users/elkattan/Developer/personal/mishkaah/brand/marketing)",
      "command(git -C /Users/elkattan/Developer/personal/mishkaah/app log)",
      "command(git -C /Users/elkattan/Developer/personal/mishkaah/landing log)",
      "command(node /Users/elkattan/Developer/personal/mishkaah/brand/marketing/scripts/generate_promo_card.mjs)",
      "command(node /Users/elkattan/Developer/personal/mishkaah/brand/marketing/scripts/publish_telegram_post.mjs)"
    ]
  }
}
```

---

## Recipe 2 — Weekly Thursday Community & Analytics Digest

- **Sidecar ID:** `mishkaah-thursday-owner-digest`
- **Schedule:** Every Thursday at **6:00 PM** `Africa/Cairo` (`CRON_TZ=Africa/Cairo 0 18 * * 4`)
- **Expected Output:** Writes a concise dated owner brief to `/Users/elkattan/Developer/personal/mishkaah/brand/marketing/digests/YYYY-MM-DD-weekly-digest.md`.

> [!NOTE]
> `studio.mishkaah.org` is protected behind GitHub App OAuth. If you export a weekly JSON snapshot from Studio Analytics / Waitlist into `/Users/elkattan/Developer/personal/mishkaah/brand/marketing/inputs/` (or query D1 read-only via `wrangler d1 execute` with an approved grant), this recipe folds those numbers directly into the digest; otherwise it summarizes repo/feedback/changelog signals cleanly and flags any missing Studio export without fabricating metrics.

### `~/.gemini/config/sidecars/mishkaah-thursday-owner-digest/sidecar.json`

```json
{
  "builtin": "schedule",
  "args": [
    "CRON_TZ=Africa/Cairo 0 18 * * 4",
    "agentapi",
    "new-conversation",
    "--model=flash",
    "--",
    "Produce the weekly Mishkaah Community & Analytics Owner Digest. Steps: (1) Check /Users/elkattan/Developer/personal/mishkaah/brand/marketing/inputs/ for any exported Studio analytics JSON, waitlist CSV/JSON, or Telegram tester feedback notes from the last 7 days. (2) Inspect /Users/elkattan/Developer/personal/mishkaah/brand/marketing/content_queue.json to count draft vs approved vs published posts. (3) Check recent user-facing updates in /Users/elkattan/Developer/personal/mishkaah/app/apps/mishkaah/CHANGELOG.md and /Users/elkattan/Developer/personal/mishkaah/app/docs/bug-and-ux-backlog.md. (4) Write a concise, scannable Markdown brief to /Users/elkattan/Developer/personal/mishkaah/brand/marketing/digests/<YYYY-MM-DD>-weekly-digest.md containing: (a) Studio Top Modules & Waitlist Snapshot (explicitly noting if no fresh export was placed in inputs/—never invent numbers), (b) Preview Tester Feedback Themes, (c) Content Queue Readiness, and (d) Top 2 Recommended Actions for Next Week. Never post externally."
  ],
  "restart_policy": "always",
  "display_name": "Mishkaah Thursday Owner Digest",
  "description": "Every Thursday at 6:00 PM (Africa/Cairo), compiles Studio insights, waitlist changes, tester feedback, and queue status into a dated Markdown brief in brand/marketing/digests/.",
  "agent_permissions": {
    "workspace_uris": [
      "file:///Users/elkattan/Developer/personal/mishkaah/brand/marketing"
    ],
    "access_grants": [
      "read_file(/Users/elkattan/Developer/personal/mishkaah/brand/marketing)",
      "read_file(/Users/elkattan/Developer/personal/mishkaah/app/apps/mishkaah/CHANGELOG.md)",
      "read_file(/Users/elkattan/Developer/personal/mishkaah/app/docs/bug-and-ux-backlog.md)",
      "write_file(/Users/elkattan/Developer/personal/mishkaah/brand/marketing/digests)"
    ]
  }
}
```

---

## Recipe 3 — Post-Release Content Pack Generator

- **Sidecar ID:** `mishkaah-post-release-pack`
- **Schedule:** Every Saturday at **12:00 PM** `Africa/Cairo` (`CRON_TZ=Africa/Cairo 0 12 * * 6`) — also ideal to trigger immediately via **Run Now** in the Automations dashboard right after cutting a release!
- **Expected Output:** Checks the latest **released** (non-`[Unreleased]`) version heading in `app/apps/mishkaah/CHANGELOG.md`. If no pack exists yet at `brand/marketing/output/release-packs/<version>.md`, generates a complete **X Thread (Arabic + English) + Instagram 5-Slide Carousel Script + Telegram Follow-Up Note**, renders the matching lead promo card PNG, and exits cleanly if the latest version was already processed (idempotent).

### `~/.gemini/config/sidecars/mishkaah-post-release-pack/sidecar.json`

```json
{
  "builtin": "schedule",
  "args": [
    "CRON_TZ=Africa/Cairo 0 12 * * 6",
    "agentapi",
    "new-conversation",
    "--model=pro",
    "--",
    "Check if a newly published Mishkaah release needs a Post-Release Content Pack. Steps: (1) Read /Users/elkattan/Developer/personal/mishkaah/app/apps/mishkaah/CHANGELOG.md and locate the newest published release section (skip [Unreleased]). (2) Extract its version string (e.g. 0.1.0-preview.4). Check if /Users/elkattan/Developer/personal/mishkaah/brand/marketing/output/release-packs/<version>.md already exists; if it exists, report 'Already generated for <version>' and stop cleanly. (3) Read /Users/elkattan/Developer/personal/mishkaah/brand/marketing/MARKETING_PLAYBOOK.md to enforce calm tone, zero developer jargon in Arabic copy, and preview-vs-stable guardrails (do NOT claim Stable unless the changelog version is a stable release without '-preview'). (4) Write /Users/elkattan/Developer/personal/mishkaah/brand/marketing/output/release-packs/<version>.md with: (a) 4-tweet Arabic X thread + concise English X post, (b) 5-slide Instagram carousel copy (Arabic-first + English caption), and (c) a calm Telegram follow-up tip highlighting 1 practical improvement from that release. (5) Append 1 corresponding 'draft' entry to /Users/elkattan/Developer/personal/mishkaah/brand/marketing/content_queue.json and render its preview cards via generate_promo_card.mjs --id release-<version> --format both. (6) Run publish_telegram_post.mjs --id release-<version> --dry-run (NEVER pass --send) to verify guardrails."
  ],
  "restart_policy": "always",
  "display_name": "Mishkaah Post-Release Content Pack",
  "description": "Checks CHANGELOG.md every Saturday at 12:00 PM (Africa/Cairo) or on manual Run Now, and generates a bilingual X thread, Instagram carousel, Telegram follow-up draft, and promo cards once per new release (never auto-posts).",
  "agent_permissions": {
    "workspace_uris": [
      "file:///Users/elkattan/Developer/personal/mishkaah/brand/marketing"
    ],
    "access_grants": [
      "read_file(/Users/elkattan/Developer/personal/mishkaah/app/apps/mishkaah/CHANGELOG.md)",
      "read_file(/Users/elkattan/Developer/personal/mishkaah/brand/marketing)",
      "write_file(/Users/elkattan/Developer/personal/mishkaah/brand/marketing)",
      "command(node /Users/elkattan/Developer/personal/mishkaah/brand/marketing/scripts/generate_promo_card.mjs)",
      "command(node /Users/elkattan/Developer/personal/mishkaah/brand/marketing/scripts/publish_telegram_post.mjs)"
    ]
  }
}
```

---

## Owner Approval & Manual Publish Flow (After Any Automation Runs)

1. Open the generated preview PNGs in `brand/marketing/output/` and inspect the drafted copy in `brand/marketing/content_queue.json`.
2. Edit wording if needed and change `"status": "draft"` → `"status": "approved"`.
3. Preview the exact Telegram payload safely (dry-run is the default):
   ```bash
   node /Users/elkattan/Developer/personal/mishkaah/brand/marketing/scripts/publish_telegram_post.mjs \
     --id hadith-riwayat-isnad \
     --photo /Users/elkattan/Developer/personal/mishkaah/brand/marketing/output/hadith-riwayat-isnad-1080x1350.png
   ```
4. When satisfied, publish explicitly via Infisical production secrets with `--send`:
   ```bash
   infisical run --projectId=b9e5aa5e-29e9-416d-9c21-ae8efb097345 --env=prod -- \
     node /Users/elkattan/Developer/personal/mishkaah/brand/marketing/scripts/publish_telegram_post.mjs \
       --id hadith-riwayat-isnad \
       --photo /Users/elkattan/Developer/personal/mishkaah/brand/marketing/output/hadith-riwayat-isnad-1080x1350.png \
       --send
   ```
