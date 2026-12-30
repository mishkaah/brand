# Mishkaah — Marketing Strategy & Organic Growth Playbook

> **Voice & Identity North Star:** *مِسَاحَتُكَ لِلعُلُومِ الإِسْلَامِيَّةِ المَوْثُوقَة* (*Your home for trusted Islamic knowledge*)
> **Product Stage:** Open Web Preview (`https://web.mishkaah.org`) · Closed Mobile Preview (iOS/Android tester groups by email invite only) · Stable Waitlist (`https://mishkaah.org`) · Community Channel (`@mishkaah_org`).

---

## 0. Editorial Guardrails (Non-Negotiable)

Every post, video script, landing blurb, and community reply must obey these strict boundaries:

1. **Dignified Restraint (Apple-like Calm, Scholarly Grounding):** Let real capabilities, typography, and authentic primary sources speak for themselves. Show a 15-second real interaction rather than making grand claims.
2. **Authentic Sources Only — Zero Hallucinated Claims:** Every stat, hadith text, Quranic verse, or product capability must trace directly to verified files in `mishkaah/app`, `mishkaah/landing`, or `mishkaah/corpus`. Never invent release dates, scholar endorsements, or unverified quotes.
3. **No Premature Stable or Store Promises:** Do **not** announce a stable release date, App Store availability, or Google Play availability until the owner explicitly declares Stable. Always state accurately: *النسخة التجريبية متاحة الآن عبر الويب (`web.mishkaah.org`)، وتطبيقات الجوال في تجربة مغلقة حالياً*.
4. **Zero Hype, Clickbait, Ads, or Gamification:** Never use streak-shaming, engagement bait ("اكتب تم في التعليقات!", "أفضل تطبيق إسلامي في التاريخ!"), exclamation-mark spam, or countdown urgency.
5. **Natural, First-Grade Arabic Copy:**
   - **Never use awkward translated phrases** such as `تصميم سكينة`, `متابعة هادئة`, `تجربة روحانية رقمية`, or `تطبيق إسلامي ثوري`.
   - **Never leak developer jargon into reader-facing Arabic posts:** no `SQLite`, `WASM`, `SHA-256`, `GZip`, `base64url`, `APK`, `IPA`, `PWA`, `RRF`, `FTS`, `CI/CD`, `PostHog`, `OpenITI`, raw commit hashes, GitHub URLs, or `مفتوح المصدر` / `open source`.
   - **Canonical Arabic product terms:** `مِشْكَاة`, `المصحف`, `المكتبة`, `محفوظاتي`, `الأذكار`, `الحفظ`, `التنزيلات والتخزين`, `عهد مِشْكَاة`.

### 0.1 Flagship Copy & Visual Craft Standard (Anti-Basic Rules)

Every draft in `content_queue.json` and every rendered promo card must look and read like a flagship product reveal—never a basic text-on-dark announcement or changelog dump.

1. **Ban Changelog Bullet Dumps:**
   - Never open or pad a social post with a checklist of feature specs or internal release-note milestone phrasing.
   - If a sentence reads like release notes, rewrite it around what the reader *feels* or *stops struggling with*.
2. **Enforce 3-Beat Storytelling (Both Arabic & English):**
   - **Beat 1 — Lived Hook (Line 1):** Open on one relatable Muslim moment or real friction point (*opening five apps to check a verse, losing your place at Fajr, squinting in Tahajjud, forgetting where a narration came from*).
   - **Beat 2 — Vivid Proof (1–2 concrete beats):** Show *why* Mishkaah feels transformative using 1–2 verifiable details—not a laundry list of 8 bullets.
   - **Beat 3 — Calm Invitation (1 line):** Close cleanly with `web.mishkaah.org` / `@mishkaah_org`, accurately noting that mobile apps are in closed preview until Stable is declared.
3. **Visual Card Billboard Rule:**
   - **Headline:** `<= 7 words` Arabic. Bold, editorial, effortless to read in 1 second on a phone feed.
   - **Subline:** `<= 14 words`. Single quiet supporting line—never a paragraph.
   - **Anti-Punchline & Dignified Voice Rule:** Mishkaah is a flagship Islamic knowledge and research app—never an ad campaign. Write in classical, unhurried Fusha Arabic and restrained editorial English: clear, factual, grounded descriptions that let authentic sources and craftsmanship speak. **Strictly ban** colloquial ad-copy, rhyming taglines, dramatic ellipsis punchlines, and gimmicky hooks including: `على مقاس عينك`, `مقاس عينك`, `انتقل للوضع الليلي لقيام الليل`, `لقيام الليل`, `خفّف وردك دون تأنيب`, `دون تأنيب`, `اكتب ما في خاطرك`, `تقرأ أفكارك`, `يرتاح له بصرك`, and gimmicky overuse of `في رفٍّ واحد` (prefer `في مكتبةٍ واحدة` or `في موضعٍ واحد`).
   - **Real App Screenshots Mandatory for Feature Cards:** Feature posts must use `device_hero` (single beveled Obsidian/Titanium phone frame with a real WebP screenshot from `landing/public/screens/`) or `comparison_split` (two overlapping dark/light devices for contrast moments like Arabic `«الكرسي»` vs English `"Cave"`). Reserve `editorial_quote` (asymmetric gallery poster, no boxed templates) strictly for covenant/philosophy posts such as `عهد مِشْكَاة`.
   - **Single Clean Status Bar:** Never stack an OS bar over a screenshot that already has one, and never cover key UI verses or headlines with floating badges.
4. **Logo Lockup, Kasra Clearance & Strict Monolingual Rule (Brand System v2.4):**
   - **Standalone Emblem on Cards:** Always place **only** the standalone Arch Niche Emblem (`68px` portrait / `56px` landscape, exact `NicheMark` arch contour, zero inner circle, tapering Champagne Gold rim, full Diwan Thuluth `مِشْكَاة`). **Never** pair the Arch Niche Emblem next to the Arabic `مِشْكَاة` wordmark.
   - **Kasra Clearance for Wordmark-Only Stacks:** If a wordmark-only bilingual stack (`مِشْكَاة` above `MISHKAAH`) is ever used outside promo cards, keep `>= 16px` clear vertical gap below the Arabic *kasra* so descenders/diacritics never collide with Latin caps.
   - **Strict Monolingual Promo Cards (`--lang ar|en|both`, default `ar`):**
     - `--lang ar` cards are **100% Arabic**: Arabic eyebrow (`◆ البحث الفوري`), Arabic headline/subline, Arabic metric pill, canonical Arabic slogan (`مِسَاحَتُكَ لِلعُلُومِ الإِسْلَامِيَّةِ المَوْثُوقَة`), Arabic footer, and BiDi-isolated comparison badges (`بحث بالعربية · «الكرسي»` / `بحث بالإنجليزية · "Cave"`). Zero stray English labels (`LIVE WEB PREVIEW`, `NO ADS · NO LOGIN`, English eyebrow tags, or English duplicate pills). Only canonical `web.mishkaah.org`, `@mishkaah_org`, and real in-screenshot UI text (such as `"Cave"`) may contain Latin.
     - `--lang en` cards are **100% English (`dir="ltr"`)**: English eyebrow, `Newsreader`/`Inter` headline & subline, English metric pill, canonical English slogan (`Your home for trusted Islamic knowledge`), English footer (`Live Web Preview · Mobile in closed preview`), and English comparison badges (`Arabic · "Al-Kursi"` / `English · "Cave"`). Output files use `-en-1080x1350.png` and `-en-1200x675.png`.
5. **Short Video Hook Rule (0–2 Seconds):**
   - Never start a Reel/Short on a logo, title card, or slow fade-in.
   - Open at `0–2s` on the **immediate visual payoff**: magnifying straight to `400%` Tahajjud Zoom, typing `"Cave"` and landing straight on Surah Al-Kahf, tapping one verse to reveal Ibn Kathir + Revelation Context, or opening parallel Hadith narrations in a single tap.
6. **Substance-First Rule (Never Brag About Table Stakes):**
   - **Never** present expected craftsmanship — transitions, scrolling, animation physics, `"تنقّل سلس"`, `"سلاسة"`, `"الانتقال السلس"`, `"بسلاسة"`, `"حركة سلسة"`, `"smooth transitions"`, `"smoothly"`, `"fluid animations"`, or `"calm tap counters"` — as selling points, hooks, or headlines.
   - Flagship products assume refined engineering by default. Spend every word on **authentic primary sources, scholarly depth, and substantive capabilities** that genuinely serve a Muslim reader and student of knowledge.

---

## 1. Phase 1 — Closed Preview & Scholarly Trust Loop (Now)

**Goal:** Build deep, quiet credibility among serious readers, *طلاب العلم* (students of knowledge), and Quran teachers—turning early preview testers into organic advocates without paid ads or hype.

### 1.1 Telegram `@mishkaah_org` Community Cadence

Telegram is the primary home during the closed preview phase (supported by the four canonical avatars in `brand/social/telegram/`: `@mishkaah_org` Official Channel, Community Chat, `@mishkaah_org_bot` Releases Bot, and Preview Testers group).

| Day (Cairo Time) | Format | Focus | Owner Effort |
| :--- | :--- | :--- | :--- |
| **Monday (10:00)** | Visual Promo Card (`1080×1350`) + concise Arabic note | **One Quiet Feature Spotlight** (e.g., grouped Hadith Riwayat, 8 Quran Riwayat, `#mk1.` zero-login sync, or `عهد مِشْكَاة`) | Review & approve draft from `content_queue.json`, then run `publish_telegram_post.mjs --send` |
| **Wednesday (19:00)** | Short 15–20s screen clip or 2-frame comparison | **Show, Don't Tell Demo** (real web/desktop interaction—no voiceover needed, clean Arabic caption) | Record clip once per 2 weeks or reuse verified screen demos |
| **Friday / On Release** | Release Note via `post_telegram_release.mjs` | **Preview Update Announcement** (plain-language Arabic highlights, link to `web.mishkaah.org` & `mishkaah.org/changelog`) | Automated via release workflow + owner approval |
| **Sunday (Optional)** | 1-question community poll in discussion group | **Listening Loop** (e.g., preferred Tafseer default, Mushaf layout feedback, book requests for the 60+ library) | 2 minutes |

### 1.2 Engaging Students of Knowledge (*طلاب العلم*) & Quran Teachers

- **Direct Scholarly Seeding (Quality > Volume):** Invite 15–30 trusted *طلاب العلم*, *حلقات تحفيظ* teachers, and classical-text researchers personally into the closed mobile preview (via email waitlist `wantsPreview`) and the Preview Testers Telegram group.
- **Concrete Value Anchors to Lead With (Never Pitching):**
  - *For Hadith & Fiqh students:* 14 Hadith collections with grouped Riwayat & Isnad inspection, 60+ classical books across 12 Islamic sciences, and multi-collection sourced notes (`محفوظاتي`).
  - *For Quran teachers & Hifz circles:* 8 Mutawatir Riwayat, 11 Mushaf layouts (including accurate 604 / 610 / 548-page counts), 6 authentic scripts, and 400% Tahajjud Zoom on tablets/desktops for teaching or night prayer.
  - *For everyday readers:* Instant web access (`web.mishkaah.org`) with zero login, zero ads, and transparent local-first privacy (`عهد مِشْكَاة`).
- **Feedback-to-Changelog Loop:** Whenever a tester suggests a genuine reading improvement (like separating Morning vs. Evening Adhkar counters or adding next-page opening ayah cues), ship it and quietly acknowledge the community improvement in the next preview changelog—this builds lasting word-of-mouth trust.

### 1.3 Built-In Organic Discovery Loop (Share Cards & Rich Links)

Mishkaah already contains a zero-friction, respectful organic distribution mechanism shipped in `v0.1.0-preview.2+`:

1. **Light & Dark Ayah Share Cards:** Readers export crisp, un-cluttered Ayah cards in both light (Alabaster) and dark (Obsidian) themes directly from the Mushaf reader. The footer carries only the quiet calligraphic Mishkaah attribution—no loud watermarks or QR clutter.
2. **Rich Link Previews (OpenGraph) Across Every Unit:** Sharing a URL from `web.mishkaah.org` for any Ayah (with famous titles like *آية الكرسي*, *آية النور*, *آية الدَّين*), Surah, Hadith, Matn unit, or Dhikr renders a dedicated, dignified preview card in WhatsApp, Telegram, and X—turning everyday scholarly sharing between friends and study groups into natural discovery.
3. **Zero-Login Sync & Deep Links:** When a teacher shares a specific verse or classical book passage link (`?page=&ayah=`, `?hadith=`, `?unit=`), the recipient opens the exact passage immediately on `web.mishkaah.org` with zero account wall.

---

## 2. Phase 2 — Pre-Launch Teaser Series (Show, Don't Brag)

**Format:** 8 calm, high-contrast 15–25 second vertical clips (`9:16` for Reels/Shorts/Telegram) or 3–5 slide carousels (`1080×1350`).
**Visual Rule:** Dark Obsidian (`#09090B`) or warm Alabaster (`#F6F3EC`) app screen capture, subtle natural UI spring motion, zero loud background music (silent or subtle ambient silence), crisp Arabic + English captions, and a calm closing slate: `web.mishkaah.org · @mishkaah_org` (*متاح الآن عبر الويب · تطبيقات الجوال في تجربة مغلقة*).

### Script 1 — Grouped Hadith Riwayat & Isnad
- **Duration:** 20s
- **Arabic Hook (0–3s):** «حديث واحد.. رواياته المتعددة وأسانيده في موضع واحد.»
- **English Hook (0–3s):** "One Hadith. All its Riwayat and Isnad chains, gathered cleanly."
- **Screen Flow to Record:**
  1. Open a Hadith in `Hadith Reader` (e.g., *إنما الأعمال بالنيات*).
  2. Toggle the Isnad fold directly to show the full chain, then collapse it back for clean Matn focus.
  3. Tap **الروايات المرتبطة / Grouped Riwayat** to inspect parallel narrations side-by-side without leaving the screen.
- **Calm CTA (17–20s):** «جرّبه الآن عبر الويب: `web.mishkaah.org` · وتابع التحديثات في `@mishkaah_org`.» / "Explore on the web at `web.mishkaah.org` · Follow updates on `@mishkaah_org`."

### Script 2 — 60+ Classical Books & 14 Hadith Collections in One Library
- **Duration:** 22s
- **Arabic Hook (0–3s):** «أكثر من ٦٠ كتاباً تراثياً و١٤ ديواناً للحديث.. في مكتبة واحدة على جهازك.»
- **English Hook (0–3s):** "60+ classical books and 14 Hadith collections—one unified library."
- **Screen Flow to Record:**
  1. Open the **المكتبة / Library** hub showing the discipline shelves (Mushafs, Tafseer, Hadith, Matns, Lexicons).
  2. Tap a classical Matn (e.g., *زاد المستقنع* or *رسالة ابن أبي زيد القيرواني*), open the interactive Table of Contents (`فهرس الأبواب`), and highlight a passage into a personal collection (`محفوظاتي`).
  3. Show the **متابعة القراءة / Continue Reading** strip returning to the exact unit.
- **Calm CTA:** «مكتبتك الشرعية الموحّدة — متاحة الآن على `web.mishkaah.org` · انضم لـ `@mishkaah_org`.»

### Script 3 — Bilingual Instant Search (`Cave` / `Kahf` / `الأعمال بالنيات`)
- **Duration:** 18s
- **Arabic Hook (0–3s):** «البحث بالعربية أو الإنجليزية يصل بك مباشرةً إلى الموضع الموثّق.»
- **English Hook (0–3s):** "Type `Cave`, `Kahf`, or `الأعمال بالنيات`—land straight on the verified source."
- **Screen Flow to Record:**
  1. Press `⌘K` / open **البحث / Search**.
  2. Type `Cave` → show the instant pinned jump to *سورة الكهف*.
  3. Clear and type `الأعمال بالنيات` → show matched Hadith cards with source attribution and domain filter counts.
  4. Switch briefly to **البحث بالجذر** (Root Search) to show concordance across Surahs.
- **Calm CTA:** «جرّب البحث الفوري الآن على `web.mishkaah.org` · وتابعنا على `@mishkaah_org`.»

### Script 4 — 400% Tahajjud Zoom & 8 Mutawatir Quran Riwayat
- **Duration:** 22s
- **Arabic Hook (0–3s):** «تكبيرٌ واضح حتى ٤٠٠٪ للقراءة عن بُعد أو التعليم، مع ٨ روايات متواترة.»
- **English Hook (0–3s):** "Built for night prayer and study: 400% Tahajjud Zoom across 8 Quran Riwayat."
- **Screen Flow to Record:**
  1. Open the Mushaf on a tablet/desktop in Dark Obsidian (`#09090B`) mode.
  2. Step the font zoom up to `400%` (Tahajjud XL), showing razor-sharp classical script with zero clutter.
  3. Open Mushaf layout/Riwayah picker and switch cleanly between Hafs and Warsh (showing 8 Riwayat & 11 layouts).
- **Calm CTA:** «افتح المصحف الآن على `web.mishkaah.org` · وسجّل لقائمة الإصدار المستقر في `mishkaah.org`.»

### Script 5 — Zero-Login Cross-Device Sync Links
- **Duration:** 20s
- **Arabic Hook (0–3s):** «انقل ختمتك وملاحظاتك بين أجهزتك.. دون إنشاء حساب ودون خادم يحفظ بياناتك.»
- **English Hook (0–3s):** "Move your Khatma, bookmarks, and notes across devices—zero login, zero cloud account."
- **Screen Flow to Record:**
  1. Open **النسخ الاحتياطي والمزامنة / Backup & Sync** → tap **مزامنة سريعة / Quick Sync**.
  2. Generate the private `#mk1.` link (highlight on screen: the fragment after `#` never touches any server).
  3. Paste/open on a second browser window → show the clean merge preview restoring the exact Khatma page and saved collections.
- **Calm CTA:** «بياناتك تبقى ملكك وحدك · جرّب نسخة الويب على `web.mishkaah.org`.»

### Script 6 — Linked Verse Study: Tafseer, Word Lens & Revelation Context
- **Duration:** 24s
- **Arabic Hook (0–3s):** «التفسير وسياق النزول وعدسة الكلمة مرتبطةٌ بكل آية في موضعها.»
- **English Hook (0–3s):** "Tap any verse—Tafseer, revelation context, and word-by-word lens open in place."
- **Screen Flow to Record:**
  1. Tap a verse in the Mushaf; show the synchronized verse bloom and rising study sheet.
  2. Switch between built-in **ابن كثير** and **السعدي** (zero download needed).
  3. Tap **أسباب وسياق النزول** (showing Makki/Madani & verified source pill), then tap a single word to watch the highlight capsule morph cleanly into **عدسة الكلمة / Word Lens**.
  4. Select one sentence from Tafseer and save it as a sourced note.
- **Calm CTA:** «دراسة مترابطة في موضع واحد · `web.mishkaah.org` · `@mishkaah_org`.»

### Script 7 — Built-In Hisn al-Muslim Adhkar with Authentic Sources
- **Duration:** 16s
- **Arabic Hook (0–3s):** «أذكارك اليومية بتخريجها الصحيح وفضلها المأثور.. ورسم قرآني موحّد.»
- **English Hook (0–3s):** "Daily Adhkar from Hisn al-Muslim—authentic sources, virtues, and unified Quranic script."
- **Screen Flow to Record:**
  1. Open **الأذكار / Adhkar** showing independent Morning and Evening tabs (21 categories, 257 adhkar).
  2. Tap a card gently to show the calm ripple counter without jarring animations.
  3. Tap the subtle source icon to reveal the authentic Hadith sourcing and virtue (*التخريج والفضل المأثور*).
- **Calm CTA:** «متاح الآن عبر الويب: `web.mishkaah.org` · مجتمع تيليجرام: `@mishkaah_org`.»

### Script 8 — `عهد مِشْكَاة` (The Mishkaah Privacy Covenant)
- **Duration:** 18s
- **Arabic Hook (0–3s):** «وقتك مع القرآن والعلم الشرعي خاصٌّ بك وحدك.. والشفافية تراها بعينك.»
- **English Hook (0–3s):** "Your time with the Quran is yours alone—and you can inspect our privacy in Settings."
- **Screen Flow to Record:**
  1. Scroll briefly through `mishkaah.org/privacy` showing the side-by-side comparison table (**ما يُرسَل فعلياً** vs **لا يغادر جهازك أبداً**).
  2. Inside the app Settings, open the privacy/statistics disclosure showing 1-tap opt-out and zero tracking of search queries, notes, or reading history.
- **Calm CTA:** «اقرأ عهد الخصوصية كاملاً: `mishkaah.org/privacy` · `@mishkaah_org`.»

---

## 3. Phase 3 — SEO & Organic Search Discovery

**Goal:** Capture high-intent Arabic and English researchers searching for authentic, ad-free Quran, Hadith, and classical Islamic library web tools—routing directly to `mishkaah.org` and `web.mishkaah.org`.

### 3.1 High-Intent Keyword Clusters Mapped to `mishkaah.org`

| Intent Cluster | Arabic Queries (Primary) | English Queries (Secondary) | Target Page / Future FAQ Surface |
| :--- | :--- | :--- | :--- |
| **Unified Islamic Library & Reader** | تطبيق علوم شرعية بدون إعلانات · مكتبة إسلامية موثقة للويب · قارئ كتب تراثية إسلامية | authentic Islamic library web app · ad-free Quran and Hadith app · classical Islamic books reader | `mishkaah.org/` & `mishkaah.org/en/` (Core hero + Pillars + FAQ schema) |
| **Quran Mushaf, 8 Riwayat & Tahajjud** | مصحف برواية ورش وقالون للويب · مصحف خط كبير للتهجد · مقارنة قراءات القرآن | Quran Mushaf 8 riwayat web · large font Quran for Tahajjud · offline Mushaf web app | `mishkaah.org/` (Mushaf pillar) + future lightweight FAQ block on Mushaf layouts & Riwayat |
| **Hadith Riwayat & Verification** | البحث في كتب الحديث الأربعة عشر · عرض روايات الحديث وأسانيده · بحث حديث بدون إنترنت | search 14 hadith collections · compare hadith riwayat and isnad · verified hadith reader | `mishkaah.org/` (Library & Search pillars) + future `/faq` or structured JSON-LD Q&A |
| **Tafseer, Roots & Revelation Context** | بحث بالجذر في القرآن الكريم · تفسير ابن كثير والسعدي معاً · أسباب وسياق النزول موثق | Arabic root search Quran · Ibn Kathir and Al-Saadi tafseer · authentic asbab al-nuzul | `mishkaah.org/` (Study pillar) + rich deep-link previews on `web.mishkaah.org` |
| **Privacy-First Islamic App** | تطبيق قرآن بدون إعلانات ولا تتبع · تطبيق أذكار حصن المسلم بدون إعلانات | privacy first Quran app · no tracking Islamic app · zero login Quran sync | `mishkaah.org/privacy` & `mishkaah.org/en/privacy` |
| **Release Transparency** | تحديثات تطبيق مشكاة · تحميل مشكاة ويب | Mishkaah changelog · Mishkaah web preview | `mishkaah.org/changelog` & `mishkaah.org/en/changelog` |

### 3.2 Search Engine & Privacy-Safe Measurement Setup

1. **Google Search Console (GSC):**
   - Verify root domain `mishkaah.org` via Cloudflare DNS `TXT` record (covers `mishkaah.org`, `web.mishkaah.org`, and `studio.mishkaah.org` cleanly under one Domain Property).
   - Submit `https://mishkaah.org/sitemap.xml` (already generated by `landing/src/pages/sitemap.xml.ts`).
   - Monitor Arabic vs. English impressions, top queries, and crawl health monthly—no invasive scripts required.
2. **Bing Webmaster Tools (feeds DuckDuckGo, Ecosia & Copilot Search):**
   - Import directly from verified GSC property (zero extra DNS records) and submit `https://mishkaah.org/sitemap.xml`.
3. **Cloudflare Web Analytics + Mishkaah Studio Referral Tracking:**
   - Enable privacy-first **Cloudflare Web Analytics** (cookie-less, zero personal profiling, fully consistent with `عهد مِشْكَاة`) on `mishkaah.org` to monitor organic search referrers (`google.*`, `bing.com`, `duckduckgo.com`, `t.me`, `x.com`).
   - Track waitlist conversion quality (`mishkaah.org` → `/api/waitlist` in Cloudflare D1, visible in `studio.mishkaah.org` waitlist view) and high-level anonymous module adoption in **Mishkaah Studio Analytics** (`studio.mishkaah.org`), keeping 100% alignment with our zero-PII covenant.
   - Use clean, minimal campaign parameters only on outbound bio links if desired (e.g., `?ref=tg` or `?ref=x` without personal tracking IDs), or rely on standard HTTP `Referer` aggregation in Cloudflare Analytics.

---

## 4. Phase 4 — Future Public Launch Week Blueprint

> **GATE — TRIGGER ONLY WHEN OWNER DECLARES STABLE:**
> Do **not** activate, schedule, or quote any asset from Phase 4 while mobile remains in closed preview. Every draft in this phase stays strictly locked behind `--allow-stable` until the owner explicitly declares `v1.0.0` (or the designated first stable release) live across Web, Android, and iOS.

### Launch Week Runbook (T-7 to T+7 Once Stable Is Declared)

| Timing | Channel | Deliverable | Gate / Verification |
| :--- | :--- | :--- | :--- |
| **T-7 Days** | Internal + Preview Testers (`@mishkaah_org` tester group) | Final candidate check across Web, Android, and iOS; thank preview testers by collective acknowledgment; verify store screenshots & privacy nutrition labels match `عهد مِشْكَاة`. | All release builds signed & verified |
| **T-2 Days** | Waitlist Prep (Cloudflare D1 via Studio) | Prepare calm, single-send bilingual stable release email (plain text + minimal HTML, zero spam, matching waitlist pledge *"نراسلك عند إطلاق النسخة المستقرة فقط"*). | Owner reviews final copy + test send |
| **Day 0 (Launch)** | `mishkaah.org` + `@mishkaah_org` + Waitlist Email | 1. Publish stable release to `mishkaah.org/changelog`.<br>2. Send Telegram stable announcement via `post_telegram_release.mjs --channel stable`.<br>3. Send the single promised Waitlist notification email.<br>4. Publish flagship launch post on X (Arabic thread + English concise note) with a 25s silent product showcase reel. | Owner approval + explicit `--send --allow-stable` |
| **Day 2** | X / Instagram / Telegram | Feature deep-dive carousel #1: Unified Library (60+ books, 14 Hadith collections, 8 Quran Riwayat). | Owner approval |
| **Day 4** | Scholarly & Community Circles | Calm, personal outreach to Islamic study circles, *حلقات القرآن*, Arabic typography communities, and privacy-focused Arabic tech newsletters (sharing facts + direct links, never asking for fake reviews). | Owner manual outreach |
| **Day 7** | `@mishkaah_org` + Studio Digest | Post-launch transparency note: thank early adopters, share first week's fixed rough edges from community feedback, and publish the next calm roadmap focus. | Studio analytics + crash health review |

---

## 5. Automation vs. Manual Owner Matrix

Honest operational split between what runs deterministically inside this repository / Antigravity Desktop today and what requires external credentials or human owner action.

| Workflow / Capability | Status | Runs In | Requirements & Honest Notes |
| :--- | :--- | :--- | :--- |
| **Weekly editorial draft generation** | **Automated today** (draft-only) | Antigravity Desktop Automation (`ANTIGRAVITY_WORKFLOWS.md`) | Reads recent repo commits + changelog + Studio summary; appends `status: "draft"` items to `content_queue.json`. Zero public posting. |
| **Promo card PNG rendering (`1080×1350` & `1200×675`)** | **Automated today** | `brand/marketing/scripts/generate_promo_card.mjs` (Node + headless Chrome + bundled `@fontsource` + `sharp`/`magick`) | 100% local, offline, deterministic HarfBuzz Arabic shaping with exact `NicheMark` Bezier calligraphy. |
| **Telegram publishing (`@mishkaah_org`)** | **Automated after human review** | `brand/marketing/scripts/publish_telegram_post.mjs` via `@mishkaah_org_bot` + Infisical secrets | Defaults to `--dry-run`; requires explicit `--send` and blocks dev jargon & premature stable leaks unless `--allow-stable`. |
| **Release announcement sync (Changelog → Telegram)** | **Automated today** | `app/tools/release/post_telegram_release.mjs` + Post-Release Content Pack recipe | Sanitizes highlights automatically; pairs with X/Instagram draft generation in `ANTIGRAVITY_WORKFLOWS.md`. |
| **Studio analytics & waitlist weekly digest** | **Automated today** (local brief) | Antigravity Desktop Automation → `brand/marketing/digests/` | Summarizes Studio insights, waitlist growth, and tester feedback into a concise owner Markdown brief. |
| **Final human approval of every public post** | **Manual Owner Action** | Owner review | Mandatory editorial gate—every post must pass human judgment for Islamic accuracy, tone, and restraint before `--send` or manual posting. |
| **X (Twitter) publishing** | **Requires Owner Action / External Credentials** | Manual posting, Buffer/Typefully, or X API | X API **Basic tier is paid (USD 200/mo)**; Free tier has strict write-only limits and fragile app reviews. **Recommendation:** Keep X manual (copy from `content_queue.json` + attach rendered `1200×675` PNG) or use a low-cost scheduler like Buffer until stable launch. |
| **Instagram & Threads publishing** | **Requires Owner Action / External Credentials** | Meta Business Suite (manual) or Meta Graph API | Programmatic API requires a **Meta Business Account**, Facebook Page linkage, Meta App Review, and long-lived Graph API tokens. **Recommendation:** Upload rendered `1080×1350` PNGs manually via Meta Business Suite (5 min/week). |
| **YouTube Shorts & TikTok uploads** | **Requires Owner Action / External Credentials** | YouTube Studio / TikTok Studio (manual) | Requires channel creation, OAuth verification (YouTube Data API audits unverified apps to private-only uploads), and authentic screen-recorded clips. |
| **Live screen-demo reels (`9:16` `1080×1920` & `16:9` `1280×720`, `60fps`)** | **Automated today** | `brand/marketing/scripts/generate_live_reel.mjs` (`--target flutter --format both` / native capture / Playwright fallback) | Renders verified vertical Shorts/Reels/Stories and landscape YouTube videos from real app interactions. Optional manual recording remains available via QuickTime. |
| **Google Search Console & Bing Webmaster verification** | **Manual Owner Action** | Cloudflare DNS + GSC / Bing dashboards | One-time owner DNS `TXT` verification on `mishkaah.org` and submission of `https://mishkaah.org/sitemap.xml`. |
| **Waitlist Stable-Launch Email Blast** | **Manual Owner Action** (Phase 4 only) | Resend / Postmark / Cloudflare Email Routing | Requires verified sending domain (`DKIM`/`SPF`/`DMARC` on `mishkaah.org`) and explicit owner trigger when Stable launches. |

---

## 6. Asset Production Catalog & Live Reel Pipeline

### 6.1 Complete 20-Pillar Multi-Format Static Promo Card Catalog

Every pillar in `brand/marketing/content_queue.json` carries full bilingual AR + EN copy verified against real files in `mishkaah/app` and `mishkaah/landing`, and renders offline via `brand/marketing/scripts/generate_promo_card.mjs` (Brand System v2.4 standalone Arch Niche Emblem, canonical slogans, strict monolingual mode, expanded `FORBIDDEN_PHRASES` guard):

```bash
node scripts/generate_promo_card.mjs --all --sizes telegram,youtube,story --lang ar
node scripts/generate_promo_card.mjs --id <slug> --sizes 1080x1350,1280x720 --lang en
```

| # | Slug (`id`) | Layout | Screen / Mode | Rendered Languages | Output Formats |
| :--- | :--- | :--- | :--- | :--- | :--- |
| 1 | `hadith-riwayat-isnad` | `device_hero` | `library` (light) | AR + EN | AR: `1080×1350`, `1280×720`, `1080×1920` · EN: `1080×1350`, `1280×720` |
| 2 | `unified-library-60-books` | `device_hero` | `library` (dark) | AR + EN | AR: `1080×1350`, `1280×720`, `1080×1920` · EN: `1080×1350`, `1280×720` |
| 3 | `bilingual-fast-search` | `comparison_split` | `search` (dark) + `en/search-light.webp` | AR + EN | AR: `1080×1350`, `1280×720`, `1080×1920` · EN: `1080×1350`, `1280×720` |
| 4 | `tahajjud-zoom-8-riwayat` | `device_hero` | `mushaf` (light) | AR + EN | AR: `1080×1350`, `1280×720`, `1080×1920` · EN: `1080×1350`, `1280×720` |
| 5 | `zero-login-sync-links` | `device_hero` | `home` (dark) | AR + EN | AR: `1080×1350`, `1280×720`, `1080×1920` · EN: `1080×1350`, `1280×720` |
| 6 | `mishkaah-covenant-privacy` | `editorial_quote` | Typographic poster (no phone) | AR + EN | AR: `1080×1350`, `1280×720`, `1080×1920` · EN: `1080×1350`, `1280×720` |
| 7 | `linked-verse-study-context` | `device_hero` | `mushaf` (dark) | AR + EN | AR: `1080×1350`, `1280×720`, `1080×1920` · EN: `1080×1350`, `1280×720` |
| 8 | `hisn-adhkar-daily-sources` | `device_hero` | `adhkar` (light) | AR + EN | AR: `1080×1350`, `1280×720`, `1080×1920` · EN: `1080×1350`, `1280×720` |
| 9 | `khatma-hifz-multi-profiles` | `device_hero` | `home` (light) | AR + EN | AR: `1080×1350`, `1280×720`, `1080×1920` · EN: `1080×1350`, `1280×720` |
| 10 | `mushaf-customization-themes` | `comparison_split` | `mushaf` (dark) + `mushaf-light.webp` | AR + EN | AR: `1080×1350`, `1280×720`, `1080×1920` · EN: `1080×1350`, `1280×720` |
| 11 | `word-lens-morphology-tafsir` | `device_hero` | `mushaf` (dark) | AR (EN on demand) | AR: `1080×1350`, `1280×720`, `1080×1920` |
| 12 | `quran-root-concordance` | `device_hero` | `search` (light) | AR (EN on demand) | AR: `1080×1350`, `1280×720`, `1080×1920` |
| 13 | `revelation-context-trust-tiers` | `device_hero` | `mushaf` (light) | AR (EN on demand) | AR: `1080×1350`, `1280×720`, `1080×1920` |
| 14 | `personal-library-collections` | `device_hero` | `home` (dark) | AR (EN on demand) | AR: `1080×1350`, `1280×720`, `1080×1920` |
| 15 | `verified-share-cards-studio` | `comparison_split` | `mushaf` (dark) + `adhkar-light.webp` | AR (EN on demand) | AR: `1080×1350`, `1280×720`, `1080×1920` |
| 16 | `hifz-masking-voice-tasmee` | `device_hero` | `mushaf` (dark) | AR (EN on demand) | AR: `1080×1350`, `1280×720`, `1080×1920` |
| 17 | `classical-matns-toc-reader` | `device_hero` | `library` (light) | AR (EN on demand) | AR: `1080×1350`, `1280×720`, `1080×1920` |
| 18 | `two-page-spread-study-desk` | `device_hero` | `mushaf` (light) | AR (EN on demand) | AR: `1080×1350`, `1280×720`, `1080×1920` |
| 19 | `nine-tafaseer-comparative-study` | `device_hero` | `library` (dark) | AR (EN on demand) | AR: `1080×1350`, `1280×720`, `1080×1920` |
| 20 | `fourteen-hadith-collections-72k` | `device_hero` | `library` (dark) | AR (EN on demand) | AR: `1080×1350`, `1280×720`, `1080×1920` |

> **Total rendered catalog:** **80 verified PNGs** (`60` AR across `4:5` Telegram/IG, `16:9` YouTube, and `9:16` Story + `20` EN across `4:5` and `16:9`). On-demand EN renders for pillars 11–20 and legacy `1200×675` X exports are supported via `--lang en` and `--size 1200x675`.

### 6.2 Multi-Format Live Demo Video Pipeline (10-Video Index)

For authentic, high-trust demos in **both** vertical (`9:16`, `1080×1920`) and landscape (`16:9`, `1280×720`) formats showcasing real in-app interactions, use `brand/marketing/scripts/generate_live_reel.mjs`:

```bash
node scripts/generate_live_reel.mjs --scenario <name|all> --target flutter --format both [--lang ar|en] [--fps 60] [--audio <path>] [--out-dir <dir>]
```

| Flag | Purpose | Default / Options |
| :--- | :--- | :--- |
| `--scenario <name\|all>` | Select one scenario or render all 10 scenarios | Required scenario slug or `all` |
| `--target flutter\|ios\|web` | Capture engine (`flutter` recommended for deterministic multi-format captures) | `flutter` / `ios` / `web` |
| `--format both\|portrait\|landscape` | Output aspect ratios: `9:16` (`1080×1920`), `16:9` (`1280×720`), or both | `both` for multi-channel releases |
| `--lang ar\|en` | Monolingual caption & chrome language | `ar` (or `en`) |
| `--fps 60` | Frame rate for capture and encode | `60` |
| `--audio <path>` | Optional ambient audio track | Silent if omitted |
| `--out-dir <dir>` | Output directory for MP4s & contact sheets | `brand/marketing/output/reels/` |

**10-Video Multi-Format Index (`9:16` + `16:9`, `--target flutter --format both`):**

| # | Scenario Slug | Showcase Focus | Formats & Channels |
| :--- | :--- | :--- | :--- |
| 1 | `live-search-mastery` | Bilingual Arabic/English instant search, direct Surah/Ayah jumps, and root concordance | `1080×1920` (`9:16`) + `1280×720` (`16:9`) · Telegram, Shorts, Reels, YouTube |
| 2 | `live-mushaf-customization` | Dual light/dark themes, 4 palettes, 6 authentic scripts, and customizable page chrome | `1080×1920` (`9:16`) + `1280×720` (`16:9`) · Telegram, Shorts, Reels, YouTube |
| 3 | `live-khatma-hifz-contexts` | Independent Khatma & Hifz profiles with separate bookmarks and progress tracking | `1080×1920` (`9:16`) + `1280×720` (`16:9`) · Telegram, Shorts, Reels, YouTube |
| 4 | `live-hadith-library-isnad` | Unified library browsing, 14 Hadith collections, and Isnad chain inspection | `1080×1920` (`9:16`) + `1280×720` (`16:9`) · Telegram, Shorts, Reels, YouTube |
| 5 | `live-adhkar-daily-ritual` | Separate Morning & Evening Adhkar counters, Mushaf script consistency, and Hadith sources | `1080×1920` (`9:16`) + `1280×720` (`16:9`) · Telegram, Shorts, Reels, YouTube |
| 6 | `live-verse-study-word-lens` | Ayah study sheet, Ibn Kathir/Al-Saadi switching, and Word Lens root morphology | `1080×1920` (`9:16`) + `1280×720` (`16:9`) · Telegram, Shorts, Reels, YouTube |
| 7 | `live-verified-share-cards` | Exporting verified Ayah, multi-ayah range, and Hadith cards in `1:1`, `4:5`, `9:16`, `1.91:1` | `1080×1920` (`9:16`) + `1280×720` (`16:9`) · Telegram, Shorts, Reels, YouTube |
| 8 | `live-revelation-context` | Makki/Madani context card, scholarly exceptions, short sources, and trust badges | `1080×1920` (`9:16`) + `1280×720` (`16:9`) · Telegram, Shorts, Reels, YouTube |
| 9 | `live-matns-classical-reader` | Foundational scholarly Matns, interactive chapter ToC, highlights, and exact resume | `1080×1920` (`9:16`) + `1280×720` (`16:9`) · Telegram, Shorts, Reels, YouTube |
| 10 | `live-zero-login-privacy` | Zero-login private sync links (`#mk1.`) and inspectable `عهد مِشْكَاة` privacy controls | `1080×1920` (`9:16`) + `1280×720` (`16:9`) · Telegram, Shorts, Reels, YouTube |

> **Editorial reminder:** Never start a live reel with a logo slate or title card. Open directly on the first real interaction (`0–2s`) and verify rendered frames against the contact sheet before sharing. For Telegram publishing, pass `--media-type video --video <mp4> --thumb <png>` to `publish_telegram_post.mjs` (always review with `--dry-run` first). See [TELEGRAM_NEWS_FEED_PLAN.md](./TELEGRAM_NEWS_FEED_PLAN.md) for the outbound cadence and inbound news feed architecture.
