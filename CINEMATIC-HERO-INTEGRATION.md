# CinematicHero Integration Guide (Happy Farm — Scene 02)

## ما تمت إضافته
- **`src/components/home/CinematicHero.tsx`**: مكوّن React 19 / Next.js 15 ثنائي اللغة (`ar` / `en`) بهوية **CINEMATIC LUXURY — المشهد الثاني (الحرفة والجودة)** بأسلوب حركة **Hybrid**.
- يعتمد على **صور حقيقية موجودة فعليًا في المستودع**:
  - `/images/cuts/ribeye.webp`
  - `/images/cuts/fillet-solo.webp`
  - `/images/cuts/steak.webp`
- يحترم **`prefers-reduced-motion`** تلقائيًا، ويتوقف عن التشغيل والحركة والمؤثرات عند تفعيل تقليل الحركة من نظام المستخدم.
- **آمن 100% للبناء على Vercel:** بدون أي اعتماديات إضافية جديدة في `package.json`.

## طريقة الدمج في الصفحة الرئيسية

### 1) النسخة العربية — `src/app/(ar)/page.tsx`
```tsx
import CinematicHero from "@/components/home/CinematicHero";

export default function HomePage() {
  return (
    <main>
      <CinematicHero locale="ar" />
      {/* باقي أقسام الصفحة الحالية كما هي */}
    </main>
  );
}
```

### 2) النسخة الإنجليزية — `src/app/en/page.tsx`
```tsx
import CinematicHero from "@/components/home/CinematicHero";

export default function EnHomePage() {
  return (
    <main>
      <CinematicHero locale="en" />
      {/* Keep existing sections as-is */}
    </main>
  );
}
```

### 3) تفعيل فيديو خلفي حقيقي (اختياري)
عند تصوير أو توليد ملف `MP4` / `WebM` مضغوط (يفضل ≤ 5MB)، ضعه في `public/videos/hero-craft.mp4` ثم مرّره للمكوّن:
```tsx
<CinematicHero locale="ar" videoSrc="/videos/hero-craft.mp4" />
```

## بوابة الجودة Q1–Q4 (قبل الدمج إلى `main`)
- [x] **Q1 وصول + `prefers-reduced-motion`:** أزرار `type="button"` مع `aria-pressed` و`focus-visible:ring`، وتعطيل تلقائي للحركة والمؤثرات عند تفعيل تقليل الحركة.
- [ ] **Q2 أداء (CWV):** تحقق من `LCP` على Vercel Preview (أول صورة `priority` والباقي lazy).
- [ ] **Q3 مراجعة بصرية:** مراجعة مقاسات `1440px` و`768px` و`390px` (AR/EN) قبل الدمج.
- [x] **Q4 أسرار:** لا توجد أي مفاتيح أو توكنات داخل الملفات المرفوعة.
