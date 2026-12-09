"use client";

import Link from "next/link";
import {
  Banknote,
  ChevronLeft,
  Facebook,
  Phone,
  ShieldCheck,
  Smartphone,
  Truck,
} from "lucide-react";
import { SITE_CONFIG } from "@/data/site";
import { WhatsAppIcon } from "@/components/ui/WhatsAppIcon";
import { useIsEnglish } from "@/lib/i18n";

function phoneToIntl(display: string) {
  return `+20${display.replace(/^0/, "")}`;
}

function readableIntl(display: string) {
  const body = phoneToIntl(display).slice(3); // drop the +20 country code
  return `+20 ${body.slice(0, 3)} ${body.slice(3, 6)} ${body.slice(6)}`;
}

const PAYMENT_METHODS = [
  {
    label: "الدفع عند الاستلام",
    labelEn: "Cash on delivery",
    icon: Banknote,
    tone: "text-accent",
    ltr: false,
  },
  {
    label: "InstaPay",
    labelEn: "InstaPay",
    icon: Smartphone,
    tone: "text-oxblood",
    ltr: true,
  },
  {
    label: "محفظة إلكترونية",
    labelEn: "E-wallet",
    icon: ShieldCheck,
    tone: "text-accent",
    ltr: false,
  },
] as const;

const QUICK_LINKS = [
  {
    href: "/bundles",
    label: "البوكسات والباقات المنسّقة",
    labelEn: "Curated boxes & bundles",
  },
  {
    href: "/shop",
    label: "المنيو الرئيسي (38 صنفاً)",
    labelEn: "Main menu (38 cuts)",
  },
  {
    href: "/our-farm",
    label: "كيف نعمل ومواعيد التوصيل",
    labelEn: "How we work & delivery windows",
  },
  {
    href: "/wholesale",
    label: "المصانع والشركات",
    labelEn: "Factories & companies",
  },
  {
    href: "/our-farm",
    label: "تابع المزرعة والأسئلة الشائعة",
    labelEn: "Follow the farm & FAQs",
  },
] as const;

export function Footer() {
  const isEn = useIsEnglish();
  // One line for calls and one for transfers — but never print the same number
  // twice just because both point at the same line.
  const callLine = SITE_CONFIG.phones.primaryDisplay;
  const transferLine = SITE_CONFIG.payments.instapayNumber;
  const phones = [
    {
      display: callLine,
      role: isEn ? "Calls & WhatsApp" : "اتصال وواتساب",
    },
    ...(transferLine && transferLine !== callLine
      ? [
          {
            display: transferLine,
            role: isEn ? "Transfer & e-wallet" : "تحويل ومحفظة إلكترونية",
          },
        ]
      : []),
  ];

  return (
    <footer className="border-t border-border-hairline bg-subtle/60">
      <div className="mx-auto max-w-6xl px-5 pb-10 pt-12 sm:px-6 lg:px-8 lg:pb-12 lg:pt-16">
        <div className="grid items-start gap-10 sm:grid-cols-2 lg:grid-cols-12 lg:gap-x-8">
          {/* ── Brand ─────────────────────────────────────────────── */}
          <div className="sm:col-span-2 lg:col-span-5 lg:pt-2">
            <p className="font-serif text-xl font-bold leading-snug text-ink lg:text-2xl">
              {isEn ? SITE_CONFIG.brandNameEn : SITE_CONFIG.brandNameAr}
              <span className="mx-2 font-sans text-[13px] font-semibold tracking-[0.18em] text-accent">
                {isEn ? SITE_CONFIG.brandTaglineEn : SITE_CONFIG.brandNameEn}
              </span>
            </p>
            <p className="mt-2 text-sm text-ink-secondary">
              {isEn
                ? "Quality you trust, flavour that does you proud."
                : SITE_CONFIG.sloganAr}
            </p>
            <p className="mt-4 max-w-md text-xs leading-relaxed text-ink-muted">
              {isEn
                ? "Daily delivery in chilled vans (0° – 4°) across Greater Cairo and Giza, with no prepayment needed."
                : "توصيل يومي بسيارات مبردة (0° – 4°) داخل القاهرة الكبرى والجيزة بدون أي دفع مسبق."}
            </p>
            <ul className="mt-5 flex flex-wrap gap-1.5">
              {(isEn
                ? [
                    "Fresh daily slaughter",
                    "Tightly packed",
                    "Instant replacement",
                    "Wholesale pricing",
                  ]
                : [
                    "ذبح يومي طازج",
                    "تغليف محكم",
                    "ضمان استبدال فوري",
                    "أسعار الجملة متاحة",
                  ]
              ).map((t) => (
                <li
                  key={t}
                  className="inline-flex items-center gap-1 rounded-full border border-border-hairline bg-surface/60 px-2.5 py-1 text-[10.5px] font-semibold text-ink-muted"
                >
                  <span className="h-1 w-1 rounded-full bg-accent/70" />
                  {t}
                </li>
              ))}
            </ul>
          </div>

          {/* ── Quick links ───────────────────────────────────────── */}
          <div className="mx-auto w-full max-w-[16rem] sm:max-w-[18rem] lg:col-span-3 lg:mx-0 lg:max-w-none lg:pt-2 lg:text-right">
            <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-ink-muted">
              {isEn ? "Quick links" : "روابط سريعة"}
            </p>
            <ul className="mt-4 space-y-2.5 text-xs text-ink-secondary">
              {QUICK_LINKS.map((l) => (
                <li key={l.href}>
                  <Link
                    href={isEn ? `/en${l.href}` : l.href}
                    className="group inline-flex items-center gap-1 transition-colors hover:text-accent"
                  >
                    <ChevronLeft className="h-3 w-3 -translate-x-1 text-accent/0 transition-all group-hover:translate-x-0 group-hover:text-accent" />
                    <span>{isEn ? l.labelEn : l.label}</span>
                  </Link>
                </li>
              ))}
            </ul>

            {/* Follow the farm: page + groups live on the social page */}
            <p className="mt-4 text-[11px] font-bold uppercase tracking-[0.16em] text-ink-muted">
              {isEn ? "Follow the farm" : "تابع المزرعة"}
            </p>
            <ul className="mt-2 space-y-1.5 text-xs text-ink-secondary">
              <li>
                <a
                  href={SITE_CONFIG.social.facebookUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 transition-colors hover:text-accent"
                >
                  <Facebook className="h-3 w-3 text-[#1877F2]" />
                  <span>{isEn ? "Facebook page" : "صفحة الفيسبوك"}</span>
                </a>
              </li>
              <li>
                <Link
                  href={isEn ? "/en/our-farm" : "/our-farm"}
                  className="inline-flex items-center gap-1.5 transition-colors hover:text-accent"
                >
                  <WhatsAppIcon className="h-3 w-3 text-[#25D366]" />
                  <span>{isEn ? "WhatsApp groups" : "جروبات الواتس"}</span>
                </Link>
              </li>
            </ul>
          </div>

          {/* ── Contact card ──────────────────────────────────────── */}
          <div className="sm:mx-auto sm:w-full sm:max-w-sm lg:col-span-4 lg:mx-0 lg:max-w-none">
            <div className="rounded-2xl border border-border-hairline bg-surface/70 p-4 lg:p-5">
              <div className="flex items-center justify-between gap-3">
                <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-ink-muted">
                  {isEn ? "Order & enquiries" : "للحجز والاستفسار الفوري"}
                </p>
                <div className="flex shrink-0 items-center gap-1.5">
                  <a
                    href={`https://wa.me/${SITE_CONFIG.phones.primaryWhatsApp}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex shrink-0 items-center gap-1 rounded-full border border-accent/35 bg-accent/5 px-2.5 py-1 text-[10.5px] font-bold text-accent transition-colors hover:bg-accent/12"
                  >
                    <WhatsAppIcon className="h-3 w-3" />
                    {isEn ? "WhatsApp" : "واتساب"}
                  </a>
                  <a
                    href={SITE_CONFIG.social.facebookUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label={
                      isEn
                        ? "Happy Farm on Facebook"
                        : `صفحة ${SITE_CONFIG.brandNameAr} على فيسبوك`
                    }
                    className="inline-flex shrink-0 items-center gap-1 rounded-full border border-border-hairline bg-subtle px-2.5 py-1 text-[10.5px] font-bold text-ink-secondary transition-colors hover:border-accent/45 hover:text-accent"
                  >
                    <Facebook className="h-3 w-3" />
                    {isEn ? "Facebook" : "فيسبوك"}
                  </a>
                </div>
              </div>

              <ul className="mt-3 space-y-1">
                {phones.map((p) => (
                  <li key={p.display}>
                    <a
                      href={`tel:${phoneToIntl(p.display)}`}
                      className="group flex items-center gap-2.5 rounded-xl px-1.5 py-1.5 transition-colors hover:bg-subtle"
                      aria-label={`اتصل بـ ${readableIntl(p.display)}`}
                    >
                      <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg border border-border-hairline bg-subtle text-ink-secondary transition-colors group-hover:border-accent/45 group-hover:text-accent">
                        <Phone className="h-3.5 w-3.5" />
                      </span>
                      <span className="min-w-0">
                        <span className="block truncate text-[10px] font-medium leading-tight text-ink-muted">
                          {p.role}
                        </span>
                        <span
                          dir="ltr"
                          className="tabular-price block text-[15px] font-bold leading-tight tracking-tight text-ink"
                        >
                          {readableIntl(p.display)}
                        </span>
                      </span>
                    </a>
                  </li>
                ))}
              </ul>

              <div className="mt-3 grid grid-cols-3 gap-1.5 border-t border-border-hairline pt-3">
                {PAYMENT_METHODS.map((m) => {
                  const Icon = m.icon;
                  return (
                    <span
                      key={m.label}
                      className="flex min-w-0 items-center justify-center gap-1 rounded-lg bg-subtle/80 px-1 py-1.5 text-center text-[10px] font-semibold leading-tight text-ink-secondary"
                    >
                      <Icon className={`h-3 w-3 shrink-0 ${m.tone}`} />
                      <span
                        className="truncate"
                        dir={m.ltr ? "ltr" : undefined}
                      >
                        {isEn ? m.labelEn : m.label}
                      </span>
                    </span>
                  );
                })}
              </div>
            </div>
          </div>
        </div>

        {/* ── Bottom bar ───────────────────────────────────────────── */}
        <div className="mt-10 flex flex-col items-center justify-between gap-3 border-t border-border-hairline pt-6 text-center text-[11px] text-ink-muted sm:flex-row sm:text-right">
          <p>
            © {new Date().getFullYear()}{" "}
            {isEn ? SITE_CONFIG.brandNameEn : SITE_CONFIG.brandNameAr} —{" "}
            <span dir="ltr">{SITE_CONFIG.brandNameEn}</span> ·{" "}
            {isEn ? "All rights reserved" : "جميع الحقوق محفوظة"}
          </p>
          <p className="inline-flex items-center gap-1.5">
            <Truck className="h-3.5 w-3.5 text-accent" />
            <span>
              {isEn
                ? "An unbroken cold chain from our farm to your door"
                : "سلسلة تبريد محكمة من المزرعة حتى باب بيتك"}
            </span>
          </p>
        </div>

        {/* ── Engineering signature ────────────────────────────────── */}
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: JSON.stringify({
              "@context": "https://schema.org",
              "@type": "Organization",
              name: `${SITE_CONFIG.brandNameAr} | ${SITE_CONFIG.brandNameEn}`,
              url: process.env.NEXT_PUBLIC_SITE_URL || "https://happy-farm-storefront.vercel.app",
              telephone: [
                ...new Set(
                  [
                    SITE_CONFIG.phones.primaryDisplay,
                    SITE_CONFIG.phones.secondaryDisplay,
                  ].map((n) => `+2${n}`)
                ),
              ],
              sameAs: [SITE_CONFIG.social.facebookUrl],
            }),
          }}
        />

        <div className="mt-5 border-t border-border-hairline/60 pt-4 text-center">
          <p className="flex flex-wrap items-center justify-center gap-x-2 gap-y-1 text-[10.5px] font-medium leading-relaxed tracking-[0.12em] text-ink-muted/85">
            {isEn ? (
              <>
                Website designed &amp; developed by{" "}
                <span className="font-semibold text-ink-secondary">
                  Eng. Abdallah Gad
                </span>
                <span className="mx-2 text-accent/70">·</span>
                <a
                  href={SITE_CONFIG.social.facebookUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="font-semibold text-ink-secondary transition-colors hover:text-accent"
                >
                  Facebook
                </a>
              </>
            ) : (
              <>
                تصميم وتطوير الموقع{" "}
                <span className="font-semibold text-ink-secondary">
                  المهندس عبدالله جاد
                </span>
                <span className="mx-2 text-accent/70">·</span>
                <a
                  href={SITE_CONFIG.social.facebookUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="font-semibold text-ink-secondary transition-colors hover:text-accent"
                >
                  صفحة الفيسبوك
                </a>
              </>
            )}
          </p>
        </div>

      </div>
    </footer>
  );
}
