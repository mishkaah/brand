<div align="center">

**English** · [العربية](./README.ar.md)

# Mishkaah Mobile Application Icons

### **مِسَاحَتُكَ لِلعُلُومِ الإِسْلَامِيَّةِ المَوْثُوقَة**
### **Your home for trusted Islamic knowledge**

[![iOS 18 Ready](https://img.shields.io/badge/iOS%2018%2B-Dark%20%7C%20Light%20%7C%20Tinted-09090B?style=flat-square)](../docs/brand-guidelines.md)
[![Android Adaptive](https://img.shields.io/badge/Android-Adaptive%20%26%20Monochrome-10B981?style=flat-square)](../tokens/README.md)
[![Brand System](https://img.shields.io/badge/Arch%20Niche-v2.4%20(No%20Inner%20Circle)-C8A96A?style=flat-square)](../docs/brand-guidelines.md)

</div>

---

## Overview

The **`app-icons/`** directory provides launcher icons and web favicons for the Mishkaah Reader mobile app and web clients. Every asset adheres strictly to Apple Human Interface Guidelines (HIG) for iOS 18+ and Google Material Design specifications for Android 13+ adaptive launcher icons.

<div align="center">

![Mishkaah App Icon Showcase](./app-icon-showcase-grid.png)

</div>

---

## Arch Niche Geometry & Safe-Zone Invariants (`v2.4`)

All launcher icons and web favicons ship the unified **Arch Niche Identity Symbol** with **strictly zero inner circles**:

1. **Zero Inner Circular Rings**: Neither the hairline orbit ring nor any inner concentric circle appears inside launcher icons or favicons. Mobile OS masks (iOS continuous squircle, Android circle/squircle/pebble) frame the outer niche cleanly without moire clashes.
2. **Full Calligraphy Everywhere (`م` Monogram Retired)**: Every icon — down to `favicon-48.png` and `favicon.ico` — carries the full *Diwan Thuluth* **مِشْكَاة** wordmark. The single-letter `"م"` (*Meem*) monogram is **deprecated** and never used.
3. **iOS 18+ Nested Arch Niche (`[72, 952]`, `rBottom=184`)**: Opaque `1024×1024` sRGB PNG24 master with the warm niche gradient, top-center lamp glow, tapering inner-clipped rim, and full calligraphy hugging Apple's continuous squircle arc.
4. **Android 13+ Adaptive Safe Zone (`[236, 788]`, `rBottom=144`)**: Centered inside the `66dp` circular safe zone (`r = 341px` on `1024×1024`; outer niche corner max radius `330.7px < 341.3px`), ensuring zero clipping across Google Pixel, Samsung One UI, Xiaomi HyperOS, and OnePlus launchers.
5. **Standalone Web Favicon (`512×512` viewBox)**: Transparent-exterior canonical contour `M 8,256 A 248,248 0 0 1 504,256 L 504,376 A 128,128 0 0 1 376,504 L 136,504 A 128,128 0 0 1 8,376 Z`, synced directly from `landing/public/brand/favicon.svg`.

---

## Icon Variants Matrix

| Variant | Target Platform | Canvas Size | Key Assets | Description |
| :--- | :--- | :--- | :--- | :--- |
| **iOS Dark Mode** | iOS 18+, iPadOS, macOS | 1024×1024 | [`ios-dark.png`](./ios-dark.png), [`ios-dark.svg`](./ios-dark.svg) | Obsidian `#09090B` canvas with dark Arch Niche, gold rim, and `مِشْكَاة` calligraphy |
| **iOS Light Mode** | iOS 18+, iPadOS, macOS | 1024×1024 | [`ios-light.png`](./ios-light.png), [`ios-light.svg`](./ios-light.svg) | Warm alabaster `#F6F3EC` canvas with alabaster Arch Niche and Umber Bronze calligraphy |
| **iOS Tinted Mode** | iOS 18+ Customized Home | 1024×1024 | [`ios-tinted.png`](./ios-tinted.png), [`ios-tinted.svg`](./ios-tinted.svg) | Pure `#000000` canvas with crisp `#FFFFFF` Arch Niche outline and calligraphy silhouette |
| **Android Foreground** | Android 13+ Adaptive | 1024×1024 | [`android-adaptive-foreground.svg`](./android-adaptive-foreground.svg), [`android-adaptive-foreground.png`](./android-adaptive-foreground.png) | Transparent layer with nested dark Arch Niche inside `66dp` safe zone |
| **Android Monochrome** | Android 13+ Themed | 1024×1024 | [`android-adaptive-monochrome.svg`](./android-adaptive-monochrome.svg), [`android-adaptive-monochrome.png`](./android-adaptive-monochrome.png) | Transparent `#FFFFFF` Arch Niche silhouette for Material You themed icons |
| **Android Background (Dark)** | Android Adaptive Layer | 1024×1024 | [`android-adaptive-background-dark.svg`](./android-adaptive-background-dark.svg), [`android-adaptive-background-dark.png`](./android-adaptive-background-dark.png) | Subtle radial dark obsidian background (`#1A1712` → `#09090B`) |
| **Android Background (Light)** | Android Adaptive Layer | 1024×1024 | [`android-adaptive-background-light.svg`](./android-adaptive-background-light.svg), [`android-adaptive-background-light.png`](./android-adaptive-background-light.png) | Subtle radial warm alabaster background (`#F8F3E8` → `#ECE4D3`) |
| **Favicons & Web Touch** | Web Browsers, PWAs | Variable | [`favicon.svg`](./favicon.svg), [`favicon.png`](./favicon.png), [`favicon-48.png`](./favicon-48.png), [`favicon.ico`](./favicon.ico), [`apple-touch-icon.png`](./apple-touch-icon.png) | Canonical shipped v2.4 Arch Niche favicons synced from `landing/public/` |

---

## Implementation Guidelines

### iOS Deployment (`Info.plist` & Asset Catalogs)
For modern iOS projects utilizing Xcode asset catalogs:
- Provide `ios-dark.png` as the primary Dark variant in `AppIcon.appiconset`.
- Provide `ios-light.png` as the Light variant.
- Provide `ios-tinted.png` for iOS 18 tinted appearance rendering.

### Android Deployment (`res/mipmap-anydpi-v26/ic_launcher.xml`)
```xml
<adaptive-icon xmlns:android="http://schemas.android.com/apk/res/android">
    <background android:drawable="@drawable/android_adaptive_background_dark" />
    <foreground android:drawable="@drawable/android_adaptive_foreground" />
    <monochrome android:drawable="@drawable/android_adaptive_foreground" />
</adaptive-icon>
```

### Web Deployment (`index.html`)
```html
<link rel="icon" type="image/svg+xml" href="/brand/app-icons/favicon.svg" />
<link rel="apple-touch-icon" href="/brand/app-icons/apple-touch-icon.png" />
```
