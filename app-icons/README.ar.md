<div align="center">

[English](./README.md) · **العربية**

# أيقونات تطبيقات الهواتف الذكية لمِشْكَاة

### **مِسَاحَتُكَ لِلعُلُومِ الإِسْلَامِيَّةِ المَوْثُوقَة**
### **Your home for trusted Islamic knowledge**

[![جاهز لنظام iOS 18](https://img.shields.io/badge/iOS%2018%2B-داكن%20%7C%20فاتح%20%7C%20ملوّن-09090B?style=flat-square)](../docs/brand-guidelines.ar.md)
[![أيقونات أندرويد التكيفية](https://img.shields.io/badge/أندرويد-تكيفي%20%D9%88%D8%A3%D8%AD%D8%A7%D8%AF%D9%8A%20%D8%A7%D9%84%D9%84%D9%88%D9%86-10B981?style=flat-square)](../tokens/README.ar.md)
[![إصدار الهوية](https://img.shields.io/badge/المحراب-v2.4%20(دون%20دائرة%20داخلية)-C8A96A?style=flat-square)](../docs/brand-guidelines.ar.md)

</div>

---

## نظرة عامة

يضم مجلد **`app-icons/`** أيقونات إطلاق التطبيقات والأيقونات المصغرة للمواقع (Favicons) الخاصة بتطبيق قارئ مِشْكَاة ومنصات الويب المرتبطة به. تلتزم كافة الأصول بدقة بإرشادات واجهات المستخدم لشركة آبل (Apple HIG) لأنظمة iOS 18+ ومعايير التصميم المادي لشركة جوجل (Material Design) للأيقونات التكيفية في نظام Android 13+.

<div align="center">

![لوحة استعراض أيقونات التطبيقات](./app-icon-showcase-grid.png)

</div>

---

## هندسة المحراب والمنطقة الآمنة (`v2.4`)

تعتمد كافة أيقونات التطبيقات وأيقونات الويب على **رمز المحراب المعماري الموحّد** دون أي **دائرة داخلية**:

1. **إلغاء الدوائر الداخلية تماماً**: لا توجد أي حلقة دائرية أو مدار رفيع داخل الأيقونات أو أيقونات التبويب، لتنسجم تماماً مع أقنعة أنظمة iOS وAndroid دون تداخل أو اقتطاع.
2. **الكلمة الكاملة في جميع المقاسات (تقاعد مونوغرام `م`)**: تحمل جميع الأيقونات — حتى `favicon-48.png` و`favicon.ico` — كلمة **مِشْكَاة** الكاملة بخط الثلث الديواني. مونوغرام الحرف الواحد `"م"` **متقاعد** ويُحظر استخدامه.
3. **أيقونات iOS 18+ (`[72, 952]`، `rBottom=184`)**: صور `1024×1024` غير شفافة (sRGB PNG24) بقوس محراب متدرج وتوهج مصباح علوي وحافة مدببة مقصوصة للداخل.
4. **المنطقة الآمنة لأندرويد 13+ (`[236, 788]`، `rBottom=144`)**: يتوسط المحراب دائرة الأمان `66dp` (أقصى نصف قطر للزاوية السفلية `330.7px < 341.3px`) لمنع أي اقتطاع في Google Pixel وSamsung One UI وXiaomi HyperOS وOnePlus.
5. **أيقونة الويب (`512×512` viewBox)**: خلفية خارجية شفافة بالمسار المعتمد `M 8,256 A 248,248 0 0 1 504,256 L 504,376 A 128,128 0 0 1 376,504 L 136,504 A 128,128 0 0 1 8,376 Z` متزامنة حرفياً مع `landing/public/brand/favicon.svg`.

---

## مصفوفة أنماط الأيقونات

| النمط | المنصة المستهدفة | أبعاد مساحة العمل | الملفات الرئيسية | الوصف والخصائص |
| :--- | :--- | :--- | :--- | :--- |
| **نمط iOS الداكن** | iOS 18+, iPadOS, macOS | 1024×1024 | [`ios-dark.png`](./ios-dark.png)، [`ios-dark.svg`](./ios-dark.svg) | خلفية سبجية `#09090B` مع محراب داكن وحافة ذهبية وكلمة `مِشْكَاة` |
| **نمط iOS الفاتح** | iOS 18+, iPadOS, macOS | 1024×1024 | [`ios-light.png`](./ios-light.png)، [`ios-light.svg`](./ios-light.svg) | خلفية مرمرية `#F6F3EC` مع محراب فاتح وكلمة `مِشْكَاة` بالبرونز الداكن |
| **نمط iOS الملوّن** | واجهات iOS 18 المخصصة | 1024×1024 | [`ios-tinted.png`](./ios-tinted.png)، [`ios-tinted.svg`](./ios-tinted.svg) | خلفية `#000000` نقية مع مخطط المحراب والكلمة باللون `#FFFFFF` |
| **طبقة واجهة أندرويد (Foreground)** | Android 13+ التكيفي | 1024×1024 | [`android-adaptive-foreground.svg`](./android-adaptive-foreground.svg)، [`android-adaptive-foreground.png`](./android-adaptive-foreground.png) | طبقة شفافة تحتوي على المحراب الداكن داخل المنطقة الآمنة `66dp` |
| **طبقة أندرويد الأحادية (Monochrome)** | Android 13+ الملوّن | 1024×1024 | [`android-adaptive-monochrome.svg`](./android-adaptive-monochrome.svg)، [`android-adaptive-monochrome.png`](./android-adaptive-monochrome.png) | مخطط المحراب الأبيض `#FFFFFF` الشفاف لأنظمة Material You |
| **خلفية أندرويد (الداكنة)** | طبقة خلفية أندرويد | 1024×1024 | [`android-adaptive-background-dark.svg`](./android-adaptive-background-dark.svg)، [`android-adaptive-background-dark.png`](./android-adaptive-background-dark.png) | تدرج شعاعي سبجي داكن (`#1A1712` ← `#09090B`) |
| **خلفية أندرويد (الفاتحة)** | طبقة خلفية أندرويد | 1024×1024 | [`android-adaptive-background-light.svg`](./android-adaptive-background-light.svg)، [`android-adaptive-background-light.png`](./android-adaptive-background-light.png) | تدرج شعاعي مرمري دافئ (`#F8F3E8` ← `#ECE4D3`) |
| **أيقونات الويب المصغرة** | متصفحات الويب وتطبيقات PWA | قياسات متعددة | [`favicon.svg`](./favicon.svg)، [`favicon.png`](./favicon.png)، [`favicon-48.png`](./favicon-48.png)، [`favicon.ico`](./favicon.ico)، [`apple-touch-icon.png`](./apple-touch-icon.png) | أيقونات المحراب المعتمدة v2.4 المتزامنة مع `landing/public/` |

---

## إرشادات الدمج والتطبيق البرمجي

### تكوين نظام iOS (عبر حزم أصول Xcode)
في مشاريع أنظمة تشغيل آبل الحديثة:
- يُعين الملف `ios-dark.png` كخيار رئيسي للنمط الداكن داخل `AppIcon.appiconset`.
- يُعين الملف `ios-light.png` كخيار للنمط الفاتح.
- يُعين الملف `ios-tinted.png` للتعامل مع خيارات التلوين في iOS 18.

### تكوين نظام أندرويد (`res/mipmap-anydpi-v26/ic_launcher.xml`)
```xml
<adaptive-icon xmlns:android="http://schemas.android.com/apk/res/android">
    <background android:drawable="@drawable/android_adaptive_background_dark" />
    <foreground android:drawable="@drawable/android_adaptive_foreground" />
    <monochrome android:drawable="@drawable/android_adaptive_foreground" />
</adaptive-icon>
```

### تكوين صفحات الويب (`index.html`)
```html
<link rel="icon" type="image/svg+xml" href="/brand/app-icons/favicon.svg" />
<link rel="apple-touch-icon" href="/brand/app-icons/apple-touch-icon.png" />
```
