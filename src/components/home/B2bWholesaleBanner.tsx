"use client";

import { Building2, FileCheck2, PhoneCall, Snowflake, Truck } from "lucide-react";
import { SITE_CONFIG } from "@/data/site";
import { buildWhatsAppUrl } from "@/lib/format";
import { useIsEnglish } from "@/lib/i18n";
import { SECTIONS_EN } from "@/data/i18n/sections.en";

const WHOLESALE_PILLARS = [
  {
    icon: Building2,
    titleAr: "فنادق، مطاعم، مصانع وشركات",
    titleEn: "Hotels, restaurants, factories & corporates",
    descEn:
      "Dedicated wholesale price lists plus monthly and annual contracts for hotels, resorts, restaurants, central kitchens and factories.",
    descAr:
      "قوائم أسعار جملة خاصة وتعاقدات شهرية وسنوية للفنادق والمنتجعات والمطابخ المركزية وتوريدات المصانع والمناسبات الكبرى.",
  },
  {
    icon: FileCheck2,
    titleAr: "مواصفات الشيف وإشراف بيطري",
    titleEn: "Chef specs & veterinary supervision",
    descEn:
      "Trimming, denuding and tightly sealed packing to each kitchen's exact specification (defined fat ratios, uniform steak weights, baladi prepared items).",
    descAr:
      "تقطيع وتشفية وتغليف محكم (باكدج واستريتش) بالمواصفة الدقيقة لكل مطبخ (نِسَب دهن محددة، قطعيات ستيك موحّدة الأوزان، ومصنّعات بلدي).",
  },
  {
    icon: Truck,
    titleAr: "توريد مبرد في موعده",
    titleEn: "Chilled, on-schedule supply",
    descEn:
      "A 0° – 4° refrigerated fleet that keeps every delivery on its agreed slot across Greater Cairo and Giza.",
    descAr:
      "أسطول نقل مبرد (0° – 4°) بيوصّل التوريدات في موعدها المتفق عليه داخل القاهرة الكبرى والجيزة.",
  },
];

/**
 * Royal B2B / Wholesale & HORECA Concierge Section
 */
export function B2bWholesaleBanner() {
  const isEn = useIsEnglish();
  const en = SECTIONS_EN.b2b;
  // `wa.me?text=` is capped (~2k encoded chars); never pre-fill an unencoded
  // Arabic block this long or the link silently breaks on some phones.
  const b2bWaUrl = buildWhatsAppUrl(
    isEn
      ? [
          en.wa,
          "Business name / activity: ",
          "Average weekly or monthly volume: ",
        ].join("\n")
      : [
          "مرحباً — طلب قائمة أسعار الجملة (HAPPY FARM).",
          "اسم الجهة / النشاط: ",
          "متوسط الكمية الشهرية: ",
        ].join("\n")
  );

  return (
    <section
      id="wholesale"
      className="mx-auto max-w-6xl px-4 py-12 sm:px-6 sm:py-16"
    >
      <div className="royal-frame relative overflow-hidden rounded-2xl border border-[#D8B66C]/28 bg-gradient-to-br from-[#16110D] via-[#110D0A] to-[#0B0907] p-6 text-[#FAF6EE] shadow-[0_28px_70px_-20px_rgba(12,9,7,0.5)] sm:p-10 lg:p-12">
        <div
          className="pointer-events-none absolute -left-24 -top-24 h-72 w-72 rounded-full opacity-25 blur-3xl"
          style={{
            background:
              "radial-gradient(circle, rgba(216,182,108,0.45) 0%, transparent 70%)",
          }}
        />

        <div className="relative z-10 grid gap-8 lg:grid-cols-12 lg:items-center">
          <div className="lg:col-span-5">
            <p className="inline-flex items-center gap-3 text-[11px] font-semibold tracking-[0.14em] text-[#E2C584]">
              <span className="h-px w-7 bg-[#D8B66C]/70" />
              <span>{isEn ? en.kicker : "توريدات الجملة والضيافة · B2B & HORECA"}</span>
            </p>

            <h1 className="mt-3 font-serif text-3xl font-bold leading-snug text-[#FAF6EE] sm:text-4xl">
              {isEn ? en.title : "أسعار خاصة للمصانع والشركات"}
            </h1>

            <p className="mt-3 text-xs leading-relaxed text-[#C7BDB0] sm:text-sm">
              {isEn
                ? en.body
                : "بصفتنا مزرعة ومجزر إنتاج مباشر بدون وسطاء، نوفّر شرائح تسعير مخصصة لتجار الجملة، الفنادق والمنتجعات، سلاسل المطاعم، مصانع الأغذية، وشركات الكاترينج بعقود توريد ثابتة وجودة مضمونة."}
            </p>

            <div className="mt-6 flex flex-wrap items-center gap-3">
              <a
                href={b2bWaUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="btn-champagne inline-flex min-h-[46px] items-center justify-center gap-2 rounded-xl px-6 text-xs font-bold sm:text-sm"
              >
                <Snowflake className="h-4 w-4" />
                <span>{isEn ? en.cta : "اطلب قائمة أسعار الجملة (واتساب)"}</span>
              </a>

              <a
                href={`tel:${SITE_CONFIG.phones.primaryDisplay}`}
                className="inline-flex min-h-[46px] items-center justify-center gap-2 rounded-xl border border-[#D8B66C]/30 bg-white/[0.04] px-5 text-xs font-semibold text-[#FAF6EE] transition-colors hover:border-[#E2C584]/65 hover:bg-white/[0.08]"
              >
                <PhoneCall className="h-4 w-4 text-[#E2C584]" />
                {/* Linked, not spelled out: the footer already prints the line. */}
                <span>{isEn ? "Call the supply desk" : "اتصل بمكتب التوريدات"}</span>
              </a>
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-3 lg:col-span-7 lg:grid-cols-1">
            {WHOLESALE_PILLARS.map((item) => {
              const Icon = item.icon;
              return (
                <div
                  key={item.titleAr}
                  className="flex items-start gap-4 rounded-xl border border-[#D8B66C]/15 bg-white/[0.025] p-4 transition-colors hover:border-[#D8B66C]/35"
                >
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-[#D8B66C]/30 bg-[#D8B66C]/10 text-[#E2C584]">
                    <Icon className="h-5 w-5" />
                  </div>
                  <div>
                    <h3 className="font-serif text-base font-bold text-[#FAF6EE]">
                      {isEn ? item.titleEn : item.titleAr}
                    </h3>
                    <p className="mt-1 text-xs leading-relaxed text-[#B5AAA0]">
                      {isEn ? item.descEn : item.descAr}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
}
