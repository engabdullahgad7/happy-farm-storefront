"use client";

import Link from "next/link";
import { ArrowLeft, Building2, PhoneCall } from "lucide-react";
import { SITE_CONFIG } from "@/data/site";
import { buildWhatsAppUrl } from "@/lib/format";
import { useIsEnglish } from "@/lib/i18n";

/**
 * Wholesale strip on the home page — desktop only (the small screens already
 * carry the «جملة وقطاعي» trust tile in the hero, so nothing is lost there).
 * It sits after the main menu cards, exactly where the owner asked for it.
 */
export function B2bHomeTeaser() {
  const isEn = useIsEnglish();
  const waUrl = buildWhatsAppUrl(
    isEn
      ? ["Wholesale price list request (HAPPY FARM).", "Business / activity: ", "Monthly volume: "].join("\n")
      : ["مرحباً — طلب قائمة أسعار الجملة (HAPPY FARM).", "اسم الجهة / النشاط: ", "متوسط الكمية الشهرية: "].join("\n")
  );

  return (
    <section className="hidden md:block">
      <div className="royal-frame relative overflow-hidden rounded-2xl border border-[#D8B66C]/28 bg-gradient-to-br from-[#16110D] via-[#110D0A] to-[#0B0907] px-6 py-6 text-[#FAF6EE] shadow-[0_24px_60px_-24px_rgba(12,9,7,0.5)] sm:px-8">
        <div className="relative z-10 flex flex-wrap items-center justify-between gap-5">
          <div className="flex min-w-0 items-center gap-4">
            <span className="grid h-11 w-11 shrink-0 place-items-center rounded-full border border-[#D8B66C]/35 bg-white/[0.05]">
              <Building2 className="h-5 w-5 text-[#E2C584]" />
            </span>
            <div className="min-w-0">
              <p className="text-[10.5px] font-semibold tracking-[0.14em] text-[#E2C584]">
                {isEn ? "B2B & HORECA SUPPLY" : "توريدات الجملة والضيافة · B2B & HORECA"}
              </p>
              <h2 className="mt-1 font-serif text-xl font-bold leading-snug text-[#FAF6EE] lg:text-2xl">
                {isEn
                  ? "Wholesale prices for hotels, restaurants and factories"
                  : "جملة وفنادق ومطاعم ومصانع — بأسعار مباشرة من المزرعة"}
              </h2>
              <p className="mt-1 text-[12px] leading-relaxed text-[#C7BDB0]">
                {isEn
                  ? "Monthly and annual contracts, chef specifications and chilled supply across Cairo and Giza."
                  : "عقود شهرية وسنوية، مواصفات الشيف وتغليف حسب الطلب، وتوريد مبرد في القاهرة والجيزة."}
              </p>
            </div>
          </div>

          <div className="flex shrink-0 flex-wrap items-center gap-2.5">
            <a
              href={waUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="btn-champagne inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl px-5 text-xs font-bold"
            >
              <span>{isEn ? "Request the price list" : "اطلب قائمة الأسعار"}</span>
              <ArrowLeft className="h-3.5 w-3.5" />
            </a>
            <a
              href={`tel:${SITE_CONFIG.phones.primaryDisplay}`}
              className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl border border-[#D8B66C]/30 bg-white/[0.04] px-4 text-xs font-semibold text-[#FAF6EE] transition-colors hover:border-[#E2C584]/65 hover:bg-white/[0.08]"
            >
              <PhoneCall className="h-3.5 w-3.5 text-[#E2C584]" />
              <span dir="ltr" className="tabular-price">{SITE_CONFIG.phones.primaryDisplay}</span>
            </a>
            <Link
              href={isEn ? "/en/wholesale" : "/wholesale"}
              className="inline-flex min-h-[44px] items-center gap-1.5 px-1 text-xs font-semibold text-[#E2C584] underline decoration-[#D8B66C]/40 underline-offset-4 hover:text-[#F0D9A8]"
            >
              {isEn ? "All wholesale details" : "كل تفاصيل الجملة"}
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
}
