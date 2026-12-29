<div align="center">

**English** · [العربية](./README.ar.md)

# Mishkaah Repository & Social Banners

### **مِسَاحَتُكَ لِلعُلُومِ الإِسْلَامِيَّةِ المَوْثُوقَة**
### **Your home for trusted Islamic knowledge**

[![Banner Status](https://img.shields.io/badge/Banners-4%20Pillars%20%2B%20Org%20Hero-C8A96A?style=flat-square)](../tokens/README.md)
[![Vector Quality](https://img.shields.io/badge/Vector-SVG%20%2B%20High--Res%20PNG-09090B?style=flat-square)](../docs/brand-guidelines.md)
[![OpenGraph Ready](https://img.shields.io/badge/OpenGraph-1280%C3%97640%20(2%3A1)-10B981?style=flat-square)](../docs/color-and-theme-system.md)

</div>

---

## Overview

The **`banners/`** directory contains visual banners, OpenGraph social preview cards, and repository pillar headers for the entire Mishkaah ecosystem. Each banner is designed with mathematical restraint, scholarly calm, and consistent typographic hierarchy reflecting the verse from Surah Al-Nur.

<div align="center">

![Mishkaah Social OpenGraph Card](./social-og-dark.png)

</div>

---

## Ecosystem Pillar Banners

Each pillar within the Mishkaah architecture features a dedicated banner with its accredited slogan:

> **Note (`v2.4`):** Baked banner SVGs/PNGs currently on disk still contain pre-v2.4 tagline outlines and await a full CoreText re-extraction & rebuild.

```
+---------------------------------------------------------------------------------------+
|                                    MISHKAAH CORPUS                                    |
|                      Your home for trusted Islamic knowledge                          |
|                    مِسَاحَتُكَ لِلعُلُومِ الإِسْلَامِيَّةِ المَوْثُوقَة                      |
+---------------------------------------------------------------------------------------+
|                                     MISHKAAH CORE                                     |
|                      Your home for trusted Islamic knowledge                          |
|                    مِسَاحَتُكَ لِلعُلُومِ الإِسْلَامِيَّةِ المَوْثُوقَة                      |
+---------------------------------------------------------------------------------------+
|                                      MISHKAAH SDK                                     |
|                      Your home for trusted Islamic knowledge                          |
|                    مِسَاحَتُكَ لِلعُلُومِ الإِسْلَامِيَّةِ المَوْثُوقَة                      |
+---------------------------------------------------------------------------------------+
|                                    MISHKAAH READER                                    |
|                      Your home for trusted Islamic knowledge                          |
|                    مِسَاحَتُكَ لِلعُلُومِ الإِسْلَامِيَّةِ المَوْثُوقَة                      |
+---------------------------------------------------------------------------------------+
```

---

## Asset Catalog

| Banner Description | Dimensions | Formats | Repository / Surface | Key Content |
| :--- | :--- | :--- | :--- | :--- |
| **Organization Hero Banner** | 1600×500 | [`.svg`](./github-hero-dark.svg), [`.png`](./github-hero-dark.png) | GitHub Org Profile ([`mishkaah`](https://github.com/mishkaah)) | Centered master calligraphic mark, celestial orbit, master bilingual slogan |
| **Social OpenGraph Card** | 1280×640 | [`.svg`](./social-og-dark.svg), [`.png`](./social-og-dark.png) | Twitter/X cards, LinkedIn previews, Discord/Slack unfurls | 2:1 aspect ratio, matte obsidian canvas, high-contrast gold typography |
| **Repository Banner: Corpus** | 1600×500 | [`.svg`](./repo-banner-corpus.svg), [`.png`](./repo-banner-corpus.png) | [`mishkaah/corpus`](https://github.com/mishkaah/corpus) | *Your home for trusted Islamic knowledge* |
| **Repository Banner: Core** | 1600×500 | [`.svg`](./repo-banner-core.svg), [`.png`](./repo-banner-core.png) | [`mishkaah/core`](https://github.com/mishkaah/core) | *Your home for trusted Islamic knowledge* |
| **Repository Banner: SDK** | 1600×500 | [`.svg`](./repo-banner-sdk.svg), [`.png`](./repo-banner-sdk.png) | [`mishkaah/sdk`](https://github.com/mishkaah/sdk) | *Your home for trusted Islamic knowledge* |
| **Repository Banner: App** | 1600×500 | [`.svg`](./repo-banner-app.svg), [`.png`](./repo-banner-app.png) | [`mishkaah/app`](https://github.com/mishkaah/app) | *Your home for trusted Islamic knowledge* |

---

## Layout Specifications

1. **Aspect Ratios**:
   - Organization Profile Header: `16:5` (`1600×500`)
   - Social OpenGraph Cards: `2:1` (`1280×640`)
   - Repository Readme Headers: `16:5` (`1600×500`)
2. **Typography Hierarchy**:
   - Brandmark: Classical *Diwan Thuluth* calligraphy.
   - Arabic Pillar Slogan: *Amiri* / *SF Arabic* at optical weight `500`.
   - English Pillar Slogan: *SF Pro Rounded* / *Inter* with `0.08em` tracking.
3. **Contrast Compliance**: Every banner maintains a minimum contrast ratio of `11.4:1` (WCAG AAA) between the obsidian canvas (`#09090B`) and golden foreground typography (`#E5CFA0` → `#B89655`).
