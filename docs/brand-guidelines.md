<div align="center">

**English** · [العربية](./brand-guidelines.ar.md)

# Mishkaah Brand Guidelines & Identity Manual

### **مِسَاحَتُكَ لِلعُلُومِ الإِسْلَامِيَّةِ المَوْثُوقَة**
### **Your home for trusted Islamic knowledge**

[![Specification Version](https://img.shields.io/badge/Version-2.4%20Canonical-C8A96A?style=flat-square)](../README.md)
[![Design Philosophy](https://img.shields.io/badge/Inspiration-Surah%20Al--Nur%2024%3A35-09090B?style=flat-square)](../docs/README.md)
[![License](https://img.shields.io/badge/License-CC%20BY--SA%204.0-10B981?style=flat-square)](https://creativecommons.org/licenses/by-sa/4.0/)

</div>

---

## 1. Philosophical Foundations & Heritage

The visual identity of **Mishkaah (مِشْكَاة)** is inspired by the Verse of Light (*Ayat al-Nur*, Surah Al-Nur 24:35):

> *"Allah is the Light of the heavens and the earth. The example of His light is like a niche within which is a lamp..."*

In classical Arabic architectural and linguistic traditions, a **mishkah (مِشْكَاة)** is an unpierced niche in a wall designed to hold an oil lamp (*misbah*). The niche gathers the light, prevents stray gusts from extinguishing the flame, and directs illumination forward with serene intensity.

Within our open corpus ecosystem, Mishkaah serves as that digital and scholarly niche:
- **Preservation**: Shielding sacred texts from corruption, OCR noise, and inaccurate attributions.
- **Illumination**: Illuminating relationships between Quranic verses, prophetic Hadith, narrator biographies (*Tarajim*), and classical jurisprudence (*Fiqh*).
- **Restraint**: Presenting texts with academic modesty, visual stillness, and negative space rather than decorative extravagance.

---

## 2. The Master Marks & Formal Lockup Governance (`v2.4`)

As of **Brand System v2.4**, the identity comprises two active canonical marks and one formally retired legacy mark:

### 2.1 Canonical Arch Niche Identity Symbol (`logos/niche-emblem-*`)
The primary container symbol used for app icons, favicons, avatars, and standalone brand badges:

- **ViewBox**: `0 0 512 512` (exported at `1024×1024` PNG/WebP with transparent exterior).
- **Exact Arch Niche Contour**:
  ```svg
  <path d="M 8,256 A 248,248 0 0 1 504,256 L 504,376 A 128,128 0 0 1 376,504 L 136,504 A 128,128 0 0 1 8,376 Z" />
  ```
- **Visual Construction**:
  - **Dark (`niche-emblem-dark`)**: Obsidian gradient niche (`#231E15` → `#13110E`), subtle radial top-center lamp glow (`cx=50% cy=37% r=54%`, `#C8A96A`), tapering Champagne Gold inner-clipped rim (`#E5CFA0` 0.72 → `#9A7A42` 0.28), and full *Diwan Thuluth* **مِشْكَاة** calligraphy (`scale(0.66)`, centered optically at `(256, 266)`).
  - **Light (`niche-emblem-light`)**: Warm Alabaster gradient niche (`#F6F3EC` → `#ECE4D3`), subtle umber lamp glow (`#705622`), tapering Umber Bronze inner-clipped rim (`#8A6B2F` 0.65 → `#553F16` 0.25), and Umber Bronze *Diwan Thuluth* calligraphy.
  - **Monochrome (`niche-emblem-monochrome`)**: Pure `#FFFFFF` single-color arch outline and calligraphy on transparent exterior (for OS tinting, engraving, and single-ink overlays).
- **Strict Structural Rule**: **Strictly NO inner circle** inside the Arch Niche Emblem, app icons, or favicons.

### 2.2 Primary Calligraphic Wordmark (`مِشْكَاة`)
The standalone calligraphic mark renders the complete name **مِشْكَاة** in master *Diwan Thuluth* calligraphy:

- **Canvas Dimensions**: `1024×1024` square coordinate space (`logos/mark-*`).
- **Editorial Orbit Variant**: Centered at `(512, 512)` with subtle hairline ring (`r = 360`, stroke `1.5`, opacity `0.28`) **only** on open editorial/print surfaces — never inside mobile launcher icons or favicons.
- **Primary Use Cases**: Repository landing headers, editorial publications, academic preprints, certificates, and desktop splash screens.

### 2.3 Deprecated / Retired Mark: Single-Letter *Meem* Monogram (`م`)
> **DEPRECATED as of Brand System v2.4.** The single-letter `"م"` (*Meem*) monogram is **formally retired** and must **never** be used for favicons, social avatars, mobile app icons, or new UI badges. Always use the canonical **Arch Niche Emblem** (`niche-emblem-*` / `app-icons/favicon.svg`) at small and large sizes alike. Legacy `monogram-*` files remain in `logos/` solely for archival continuity.

### 2.4 Formal Lockup & Anti-Duplication Rules
1. **No Mark + Arabic Wordmark Duplication**: **Never** pair the Arch Niche Emblem next to the Arabic `مِشْكَاة` wordmark — both already display `مِشْكَاة`. Use **either** the standalone Arch Niche Emblem **or** the standalone Wordmark.
2. **Stacked Arabic-above-Latin Clearance (`>= 16px`)**: Whenever the Arabic `مِشْكَاة` wordmark is stacked above Latin `MISHKAAH` (wordmark-only lockup), enforce at least **`16px` vertical clearance** below the bottom edge of the Arabic *kasra* so diacritical marks never touch or collide with Latin characters.
3. **Strictly Monolingual Social & Reel Assets**: Social graphics, carousels, and Reels must be **strictly monolingual per asset** (`ar` or `en`). Never mix Arabic and English copy on the same social frame.

---

## 3. Geometric Proportions & Exclusion Zones

### 3.1 Clear Space
To preserve the sacred dignity and legibility of the mark, maintain a minimum exclusion zone of `0.2H` (where `H` is the total height of the mark) on all four sides:

```
+-------------------------------------------------------+
|                       [ 0.2H ]                        |
|        +-------------------------------------+        |
|        |                                     |        |
|[ 0.2H ]|            MISHKAAH MARK            |[ 0.2H ]|
|        |                                     |        |
|        +-------------------------------------+        |
|                       [ 0.2H ]                        |
+-------------------------------------------------------+
```

No typography, photographic elements, UI borders, or secondary graphics may penetrate this boundary.

### 3.2 Minimum Sizing Rules
- **Arch Niche Emblem (`niche-emblem-*`)**:
  - Digital displays: `16×16px` minimum (favicons, compact avatars).
  - Physical print: `8×8mm` minimum.
- **Primary Calligraphic Mark (`mark-*`)**:
  - Digital displays: `48×48px` minimum. Below this threshold, legibility of diacritical marks (*tashkeel*) degrades.
  - Physical print: `15×15mm` minimum.
- **Horizontal Lockup**:
  - Digital displays: `120×30px` minimum.
  - Physical print: `35×10mm` minimum.
- **Monogram *Meem* (`م`)**: *Deprecated — do not deploy.*

---

## 4. Color Palette Application

| Environment | Background Token | Foreground Mark | Contrast Ratio |
| :--- | :--- | :--- | :--- |
| **Dark Mode (Default)** | Obsidian (`#09090B`) | Champagne Gold (`#E5CFA0` → `#B89655`) | **11.4:1** (WCAG AAA) |
| **Light Mode (Reading)** | Parchment Alabaster (`#F6F3EC`) | Umber Bronze (`#8A6B2F` → `#553F16`) | **12.8:1** (WCAG AAA) |
| **Transparent Dark Overlay** | Any dark media / video | Gold Transparent Mark | Target `>= 7.0:1` |
| **Monochrome Print** | White Paper (`#FFFFFF`) | Pure Black (`#000000`) | **21.0:1** (WCAG AAA) |

---

## 5. Prohibited Usages

To safeguard brand consistency, the following treatments are strictly banned:

1. **Aspect Ratio Distortion**: Never stretch, squeeze, or non-uniformly scale the Arch Niche Emblem or calligraphic wordmark.
2. **Rotation & Angling**: Never rotate the mark off its horizontal baseline.
3. **Inner Circles in Arch Niche / App Icons**: Never add an inner circular ring or hairline orbit inside the Arch Niche Emblem, mobile application launcher icons, or favicons.
4. **Mark Duplication**: Never place the Arch Niche Emblem alongside the Arabic `مِشْكَاة` wordmark.
5. **Retired *Meem* Monogram**: Never recommend or deploy the deprecated single-letter `"م"` monogram for favicons, avatars, or icons.
6. **Kasra Collision**: Never leave less than `16px` vertical clearance below the Arabic *kasra* when stacking `مِشْكَاة` above `MISHKAAH`.
7. **Bilingual Social Clutter**: Never mix Arabic and English headlines/body copy within the same social card or Reel asset.
8. **Arbitrary Colorization**: Never recolor the mark with colors outside the accredited tokens (e.g., saturated blues, greens, or neon reds).
9. **Decorative Filters**: Never apply drop shadows, 3D bevels, outer glows, or photographic texture maps over the calligraphic paths.
10. **Live Text Replacement**: Never replace the vector Bezier paths with live font `<text>` tags.

---

## 6. Voice, Tone & Scholarly Humility

The Mishkaah voice embodies classical Islamic scholarly ethics (*Adab al-Talib*):

- **Reverent & Measured**: We handle Quranic text and Hadith with utmost deference. We do not use sensational marketing slogans, hype words, or commercial jargon.
- **Evidence-Based**: Every assertion is backed by verifiable manuscript citations, chain of transmission (*Isnad*) metadata, and accredited scholar attributions.
- **Calm & Focused**: Interfaces emphasize distraction-free reading, generous whitespace, and pure typographic hierarchy.
