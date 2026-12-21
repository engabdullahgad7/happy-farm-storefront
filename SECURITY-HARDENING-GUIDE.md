# دليل تفعيل التأمين الإضافي (90 يوم + حماية ضد البوتات)

هذه الحزمة تعمل **بدون اشتراط موافقة العميل على لافتة الكوكيز/الخصوصية** لأنها إجراءات أمنية وتشغيلية لحماية المتجر وتقليل البيانات المؤقتة (بينما يبقى تتبّع التسويق والتحليلات في `api/track` و`MetaPixel` و`meta-capi` خلف موافقة `ConsentBanner` / `hf:consent` كما هو).

## 1. الملفات المضافة
- `src/server/rateLimit.ts`: محدد معدل طلبات (Rate Limiter) بدون أي مكتبات خارجية، يعتمد على SHA-256 لتشفير الـ IP ورقم الهاتف في الذاكرة + فحص `Content-Length`.
- `src/server/orderGuard.ts`: حارس مسار الطلبات `/api/orders` (فحص Honeypot، الحد الأدنى لزمن ملء النموذج 3 ثوانٍ، التحقق من رقم الموبايل المصري `010/011/012/015` مع تحويل الأرقام العربية، حدين منفصلين للـ IP والرقم، وربط اختياري مع Cloudflare Turnstile).
- `scripts/cleanup-retention.ts`: سكريبت تنظيف البيانات المؤقتة الأقدم من **90 يوماً** (`visitor_events` و`activity_log` فقط). **لا يمس أبداً** جداول `orders` أو `order_lines` أو `customers` أو `order_events`.

## 2. الربط داخل `src/app/api/orders/route.ts` (سطرين)
```ts
import { guardOrderSubmission } from '@/server/orderGuard';

// داخل دالة POST بعد قراءة الـ body:
const guard = await guardOrderSubmission({
  headers: req.headers,
  phone: body.phone,
  honeypot: body.website,           // حقل مخفي في الفورم (اختياري)
  formStartedAt: body.formStartedAt, // Timestamp فتح الفورم (اختياري)
  turnstileToken: body.turnstileToken,
});
if (!guard.ok) {
  return NextResponse.json(
    { error: guard.message, code: guard.code },
    {
      status: guard.status,
      headers: guard.retryAfterSec
        ? { 'Retry-After': String(guard.retryAfterSec) }
        : undefined,
    }
  );
}
// استخدم guard.normalizedPhone بدلاً من body.phone
```

## 3. متغيرات البيئة (في Vercel / `.env` فقط — لا تُوضع في Git)
- `RATE_LIMIT_SALT`: نص عشوائي سري لتعزيز تشفير الـ SHA-256 داخل Rate Limiter.
- `TURNSTILE_SECRET_KEY`: (اختياري) لتفعيل Cloudflare Turnstile تلقائياً. عند عدم ضبطه يستمر استقبال الطلبات بشكل طبيعي (fail-open).
- `DATABASE_URL`: مطلوب فقط عند تشغيل سكريبت التنظيف `scripts/cleanup-retention.ts`.

## 4. تشغيل تنظيف الـ 90 يوماً
```bash
# تجربة آمنة بدون حذف أي صف (Dry-run)
npx tsx scripts/cleanup-retention.ts

# تنفيذ الحذف الفعلي للسجلات المؤقتة الأقدم من 90 يوماً
npx tsx scripts/cleanup-retention.ts --execute
```

## 5. ملف فحص الأمان في GitHub Actions (`.github/workflows/security.yml`)
لأن تعديل مجلد `.github/workflows/` يتطلب صلاحية `workflow` في OAuth، يمكنك إضافته يدوياً من واجهة GitHub بالمسار `.github/workflows/security.yml`:

```yaml
name: Security Checks

on:
  pull_request:
  push:
    branches: [main]

permissions:
  contents: read

jobs:
  secret-scan:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
        with:
          fetch-depth: 0
      - uses: gitleaks/gitleaks-action@v2
        env:
          GITHUB_TOKEN: ${{ secrets.GITHUB_TOKEN }}

  dependency-audit:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with:
          node-version: 20
      - run: npm audit --omit=dev --audit-level=high
```
