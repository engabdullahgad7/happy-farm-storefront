<div dir="rtl">

# 🥩 HAPPY FARM — المزرعة السعيدة

**متجر لحوم بلدي طازة — تقطيع على مقاس المطبخ، توصيل مبرد، دفع عند الاستلام.**

Next.js 15 (App Router) · React 19 · TypeScript · Tailwind CSS · Zustand · Leaflet

الموقع: <https://happy-farm-storefront.vercel.app>

</div>

---

## ✨ Highlights

| Area | Details |
|---|---|
| **Catalog** | 38 cuts across 3 departments (steaks · artisan · dairy) + 5 bundles, bilingual AR/EN with full RTL parity |
| **Cart & checkout** | Persisted Zustand cart, live free-chilled-delivery progress, single-page checkout with in-map delivery-area selection |
| **Orders** | 11-digit order number (`DDMMYYYY` + daily sequence), server-side order log, canvas-rendered invoice image |
| **WhatsApp** | The invoice image is pushed to the farm's WhatsApp Cloud API after each order (degrades gracefully when unconfigured) |
| **Admin** | Passcode-gated dashboard + JSON order feed protected by a signed admin session |
| **SEO / a11y** | Metadata API, sitemap + robots, JSON-LD, skip links, visible focus rings, reduced-motion support |
| **Bilingual** | Arabic-first (default) with an English mirror under `/en` |

## 🚀 Quick start

```bash
git clone <repo-url> happy-farm && cd happy-farm
npm install
cp .env.example .env.local      # fill in the values
npm run dev                     # http://localhost:3000
```

| Script | Purpose |
|---|---|
| `npm run dev` | Dev server on `0.0.0.0:3000` |
| `npm run build` | Production build |
| `npm start` | Serve the production build |
| `npm run typecheck` | `tsc --noEmit` |
| `npm run lint` | ESLint (next lint) |

## 🔑 Environment variables

All variables are documented in [`.env.example`](./.env.example). No secrets are committed: `.env*` files
are git-ignored and only the placeholder `.env.example` is tracked.

| Variable | Required | Purpose |
|---|---|---|
| `NEXT_PUBLIC_SITE_URL` | ✅ | Canonical URL used by metadata, sitemap, OG tags |
| `NEXT_PUBLIC_WHATSAPP_PRIMARY` / `_TRANSFER` / `_SECONDARY` | ✅ | Public contact numbers (E.164, no `+`) |
| `PREVIEW_PASSCODE` / `PREVIEW_NOINDEX` | ⬜ | Staging gate enforced by `src/middleware.ts` |
| `ADMIN_PASSCODE` / `ADMIN_SESSION_SECRET` | ✅ | Admin dashboard authentication; use a random session secret of at least 32 characters |
| `WHATSAPP_TOKEN` / `WHATSAPP_PHONE_NUMBER_ID` / `WHATSAPP_RECIPIENT` | ⬜ | WhatsApp Cloud API invoice push |
| `WHATSAPP_TEMPLATE_*` | ⬜ | Approved Utility template fallback (outside the 24 h window) |
| `HF_ADMIN_KEY` | ⬜ | Legacy configuration; no longer authenticates the order feed |
| `HF_DATA_DIR` | ⬜ | Order-log directory (default `/tmp/happy-farm`) |

> Without the WhatsApp keys the notify route answers `{ "status": "skipped" }` and the order still succeeds.

## 🗂 Project structure

```
src/
├── app/                    # App Router routes (AR at /, EN under /en)
│   ├── api/orders/         # POST notify (store + WhatsApp) · GET admin feed
│   ├── (ar pages)          # /, /shop, /bundles, /checkout, /our-farm, /admin …
│   └── en/                 # English mirror
├── components/             # home · catalog · cart · checkout · layout · admin · ui
├── data/                   # products.ts (38) · bundles.ts (5) · site.ts · mediaManifest.ts
├── lib/                    # invoiceImage.ts · media.ts · savings.ts · format.ts · i18n.ts
├── server/                 # orderStore.ts · whatsapp.ts
├── services/               # orders.ts (submitOrder, buildOrderNumber, WhatsApp deep link)
├── store/                  # Zustand cart
└── middleware.ts           # staging passcode gate
public/images/              # optimised WebP studio photography (brand · bundles · categories · cuts)
supabase/                   # schema.sql + seed.sql
```

## ☁️ Deployment

The project is linked to the Vercel project `happy-farm-storefront` (`.vercel/project.json`).

```bash
npx vercel build --prod
npx vercel deploy --prebuilt --prod --archive=tgz
```

For **automatic deploys on every push**: import the repository in Vercel →
*Project Settings → Git* → connect it, then add the variables from `.env.example`
under *Settings → Environment Variables (Production)*.

## 🤝 Contributing

1. `git checkout -b feat/short-name`
2. `npm run typecheck && npm run build`
3. Conventional commits (`feat:`, `fix:`, `chore:`, `docs:`)
4. Open a PR — CI runs typecheck + build on every push.

## 📄 License

Proprietary — © 2026 HAPPY FARM. All rights reserved.

---

_آخر تحديث: 7 ديسمبر 2026_
