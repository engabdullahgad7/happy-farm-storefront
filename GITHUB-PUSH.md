# رفع المشروع على GitHub — خطوات جاهزة

الريبو مُجهّز بالكامل في هذا المجلد (`git init` + أول commit + فرع `main`).
اتأكدت إن كل حاجة بتتبني (`npm run build` ✅ 106 صفحة) وإن `.env.local` **مش** داخل الـcommit.

## 1) اعمل الريبو على GitHub
- افتح <https://github.com/new>
- الاسم: `happy-farm-storefront`
- Visibility: **Private**
- ❌ متعلّمش على "Add a README" ولا ".gitignore" (موجودين بالفعل)

## 2) ارفع من جهازك (من جوه مجلد المشروع)
```bash
git remote add origin https://github.com/<USERNAME>/happy-farm-storefront.git
git branch -M main
git push -u origin main
```
هيطلب منك تسجيل دخول: استخدم **Personal Access Token** كباسورد
(GitHub → Settings → Developer settings → Personal access tokens → Fine-grained → صلاحية **Contents: Read and write** على الريبو ده).

## 3) (اختياري) اربط Vercel للنشر التلقائي
- Vercel → المشروع `happy-farm-storefront` → **Settings → Git → Connect Git Repository** → اختار الريبو
- بعدها ضيف المتغيرات من `.env.example` في **Settings → Environment Variables (Production)**
- بعد كده أي `git push` على `main` بينشر تلقائي.

## 4) اختبر محلياً قبل أي push
```bash
npm install
cp .env.example .env.local     # ثم املأ القيم
npm run typecheck && npm run build
```

## ملفات مهمة
| الملف | فايدته |
|---|---|
| `.gitignore` | بيمنع رفع `node_modules`, `.next`, `.env*.local`, `.vercel` |
| `.env.example` | كل المتغيرات المطلوبة بأسماء واضحة (بدون قيم سرية) |
| `README.md` | وصف المشروع + التشغيل + النشر |
| `.github/workflows/ci.yml` | CI: typecheck + lint + build على كل push/PR |
| `.gitattributes` | توحيد نهايات السطور (LF) للصور والملفات |

## لو حصل غلط وعايز تبدأ الـgit من جديد
```bash
rm -rf .git && git init && git add -A && git commit -m "feat: initial commit"
```
