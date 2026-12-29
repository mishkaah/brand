<div align="center">

**English** · [العربية](./README.ar.md)

# Mishkaah Vector Logos & Marks

### **مِسَاحَتُكَ لِلعُلُومِ الإِسْلَامِيَّةِ المَوْثُوقَة**
### **Your home for trusted Islamic knowledge**

[![Vector Quality](https://img.shields.io/badge/Vector-Cubic%20Bezier%20Paths-C8A96A?style=flat-square)](../tokens/README.md)
[![Brand System](https://img.shields.io/badge/Brand-v2.4%20Arch%20Niche-09090B?style=flat-square)](../docs/brand-guidelines.md)
[![Zero Font Dependency](https://img.shields.io/badge/Text%20Tags-Zero%20(Pure%20Paths)-10B981?style=flat-square)](../docs/typography-and-calligraphy.md)

</div>

---

## Overview

The **`logos/`** directory contains the vector brandmarks, horizontal lockups, and monograms for the Mishkaah ecosystem. All marks are rooted in classical Arabic calligraphy and engineered for architectural elegance, geometric restraint, and timeless readability across high-density digital displays and physical print surfaces.

The identity is anchored by two active canonical marks:
1. **Canonical Arch Niche Emblem (`niche-emblem-*`)**: Full *Diwan Thuluth* `مِشْكَاة` centered inside the standardized `512×512` architectural *mishkah* niche (`M 8,256 A 248,248 0 0 1 504,256 L 504,376 A 128,128 0 0 1 376,504 L 136,504 A 128,128 0 0 1 8,376 Z`) with tapering rim, subtle top-center lamp glow, and **strictly no inner circle**.
2. **Primary Calligraphic Wordmark (`مِشْكَاة`)**: The full name rendered in classical *Diwan Thuluth* calligraphy for standalone editorial and print surfaces.

> **Deprecated (`v2.4`):** The single-letter **`"م"` (*Meem*) monogram** (`monogram-*`) is **formally retired**. Do **not** use it for favicons, avatars, app icons, or new surfaces — use the **Arch Niche Emblem** instead. Legacy `monogram-*` files remain archived for history only.

---

## Visual Showcase

<div align="center">

| Arch Niche Emblem (Dark) | Arch Niche Emblem (Light) | Arch Niche Emblem (Mono) |
| :---: | :---: | :---: |
| <img src="./niche-emblem-dark.png" width="220" alt="Mishkaah Arch Niche Emblem Dark" /> | <img src="./niche-emblem-light.png" width="220" alt="Mishkaah Arch Niche Emblem Light" /> | <img src="./niche-emblem-monochrome.png" width="220" alt="Mishkaah Arch Niche Emblem Monochrome" /> |

| Primary Mark (Dark) | Primary Mark (Gold Transparent) | Primary Mark (Light) |
| :---: | :---: | :---: |
| <img src="./mark-dark.svg" width="220" alt="Mishkaah Primary Mark Dark" /> | <img src="./mark-gold-transparent.svg" width="220" alt="Mishkaah Primary Mark Gold Transparent" /> | <img src="./mark-light.svg" width="220" alt="Mishkaah Primary Mark Light" /> |

</div>

---

## Geometry & Mathematical Specification

Every vector file in this directory follows strict geometric parameters:

- **Coordinate System**: Square canvas of `1024×1024` user units with origin `(0, 0)` at top-left and optical center at `(512, 512)`.
- **Celestial Orbit Ring**: Centered at `(512, 512)` with radius `r = 360`, stroke width `1.5`, stroke opacity `0.28`, and subtle golden gradient stroke.
- **Rasm (Letterform Core)**: Classical *Diwan Thuluth* ligature stacking extracted directly to cubic Bezier curve paths via macOS CoreText.
- **Tashkeel (Vocalization Elements)**: Diacritical marks (*Kasra*, *Sheen Dots*, *Sukun*, *Fatha*, *Ta Marbuta Dots*) positioned along balanced vertical axes.
- **Zero Font Dependency**: The SVG files contain zero `<text>` elements. All glyphs are rendered as independent `<path>` definitions. They render identically in any browser, mobile platform, PDF reader, or vector editor without requiring font installations.

---

## Asset Catalog

| File Name | Dimensions | Format | Palette | Intended Placement |
| :--- | :--- | :--- | :--- | :--- |
| [`niche-emblem-dark.svg`](./niche-emblem-dark.svg) · [`.png`](./niche-emblem-dark.png) · [`.webp`](./niche-emblem-dark.webp) | 1024×1024 (viewBox 512) | SVG/PNG/WebP | Transparent exterior + Obsidian niche + Gold rim & calligraphy | **Canonical emblem**: favicons, avatars, dark UI badges, app icons |
| [`niche-emblem-light.svg`](./niche-emblem-light.svg) · [`.png`](./niche-emblem-light.png) · [`.webp`](./niche-emblem-light.webp) | 1024×1024 (viewBox 512) | SVG/PNG/WebP | Transparent exterior + Alabaster `#F6F3EC` niche + Umber Bronze | **Canonical emblem**: light surfaces, print headers, documentation |
| [`niche-emblem-monochrome.svg`](./niche-emblem-monochrome.svg) · [`.png`](./niche-emblem-monochrome.png) | 1024×1024 (viewBox 512) | SVG/PNG | Transparent exterior + Pure `#FFFFFF` silhouette | OS tinting, monochrome watermarks, dark single-ink overlays |
| [`mark-dark.svg`](./mark-dark.svg) | 1024×1024 | SVG | Obsidian Canvas + Champagne Gold | Primary standalone editorial surfaces, dark mode covers |
| [`mark-light.svg`](./mark-light.svg) | 1024×1024 | SVG | Alabaster Canvas + Umber Bronze | Print manuscripts, light mode interfaces, research publications |
| [`mark-gold-transparent.svg`](./mark-gold-transparent.svg) | 1024×1024 | SVG | Transparent + Champagne Gold | Dark background overlays, media presentations, video watermarks |
| [`lockup-horizontal-dark.svg`](./lockup-horizontal-dark.svg) | 1600×400 | SVG | Obsidian Canvas + Gold Mark & Typography | Legacy baked tagline (rebuild pending for v2.4 slogan paths) |
| [`lockup-horizontal-light.svg`](./lockup-horizontal-light.svg) | 1600×400 | SVG | Alabaster Canvas + Bronze Mark & Typography | Legacy baked tagline (rebuild pending for v2.4 slogan paths) |
| `monogram-*.{svg,png,webp}` | 1024×1024 | SVG/PNG/WebP | Legacy *Meem* (`م`) | **DEPRECATED / RETIRED in v2.4** — archival only; do not use |

---

## Usage Guidelines & Sizing Rules

### Clear Space
Maintain a minimum clear space surrounding all marks equal to `20%` of the mark height (`0.2H`). No typography, UI components, borders, or graphic elements may intrude into this exclusion zone.

### Minimum Reproducible Sizing
- **Arch Niche Emblem (`niche-emblem-*`)**:
  - Digital displays: Minimum `16×16px` (Favicon size)
  - Print reproduction: Minimum `8×8mm`
- **Primary Calligraphic Mark (`mark-*`)**:
  - Digital displays: Minimum `48×48px`
  - Print reproduction: Minimum `15×15mm`
- **Horizontal Lockup**:
  - Digital displays: Minimum `120×30px`
  - Print reproduction: Minimum `35×10mm`

### Prohibited Treatments & Anti-Duplication (`v2.4`)
- **Never** pair the Arch Niche Emblem next to the Arabic `مِشْكَاة` wordmark (both render `مِشْكَاة`).
- **Never** stack `مِشْكَاة` above `MISHKAAH` with less than `16px` vertical clearance below the *kasra*.
- **Never** add an inner circle inside the Arch Niche Emblem.
- **Never** deploy the deprecated single-letter `"م"` (*Meem*) monogram for new work.
- Do not stretch, condense, skew, rotate, or alter the proportional aspect ratio (`1:1`).
- Do not recolor the mark with saturated neon colors or hues outside the defined brand tokens.
- Do not apply drop shadows, heavy outer glows, or plastic bevel effects.
