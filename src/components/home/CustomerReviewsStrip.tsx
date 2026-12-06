"use client";

import { Star } from "lucide-react";
import { useIsEnglish } from "@/lib/i18n";
import { SECTIONS_EN } from "@/data/i18n/sections.en";

const REVIEWS = [
  {
    nameAr: "م. نهى الشريف",
    areaAr: "التجمع الخامس",
    itemAr: "بوكس الأسرة المتكامل + زبدة جاموسي",
    quoteAr:
      "أول مرة أطلب لحمة أونلاين وتوصلني بالنظافة والتغليف الفاكيوم ده. كل كيس مكتوب عليه الاسم والوزن بالجرام، والبوفتيك والفلتو طراوتهم مش طبيعية.",
  },
  {
    nameAr: "د. طارق المنياوي",
    areaAr: "الشيخ زايد",
    itemAr: "بوكس الشواء والويك إند",
    quoteAr:
      "جربنا الريب أي والسجق والحواوشي في عزومة أصحاب — الكل سأل جايبين اللحمة منين. الالتزام بموعد العربية المبردة فرق معانا جداً.",
  },
  {
    nameAr: "أ. هبة عبد الرحمن",
    areaAr: "المعادي",
    itemAr: "باقة خزين الشهر الفاخرة",
    quoteAr:
      "وفّرت علينا حيرة الجزار كل أسبوع. بنقسم الكيلوهات نصاص ونحطها في الفريزر على طول، والزبدة الفلاحي ريحتها بتملى البيت.",
  },
];

export function CustomerReviewsStrip() {
  const isEn = useIsEnglish();
  const en = SECTIONS_EN.reviews;
  const REVIEWS_LOCAL = isEn
    ? en.items.map((r) => ({
        nameAr: r.name,
        areaAr: r.area,
        itemAr: r.order,
        quoteAr: r.quote,
      }))
    : REVIEWS;
  return (
    <section className="border-y border-border-hairline bg-subtle/45 py-12 sm:py-20">
      <div className="mx-auto max-w-6xl px-4 sm:px-6">
        <div className="mx-auto max-w-2xl text-center">
          <p className="text-xs font-semibold tracking-wider text-accent">
            {isEn ? en.kicker : "آراء عملاء المزرعة السعيدة"}
          </p>
          <h2 className="mt-1.5 font-serif text-2xl font-bold text-ink sm:text-4xl">
            {isEn ? en.title : "ثقة تتجدد كل شهر في بيوت القاهرة والجيزة"}
          </h2>
        </div>

        {/* Horizontal snap swipe on mobile -> 3-col grid on desktop */}
        <div className="no-scrollbar -mx-4 mt-7 flex snap-x snap-mandatory gap-4 overflow-x-auto px-4 pb-2 sm:mx-0 sm:mt-10 sm:grid sm:grid-cols-3 sm:overflow-visible sm:px-0">
          {REVIEWS_LOCAL.map((rev) => (
            <div
              key={rev.nameAr}
              className="flex w-[82vw] max-w-[320px] shrink-0 snap-start flex-col justify-between rounded-[24px] border border-border-hairline bg-surface p-5 sm:w-auto sm:max-w-none sm:p-6"
            >
              <div>
                <div className="flex items-center gap-0.5 text-accent">
                  {Array.from({ length: 5 }).map((_, idx) => (
                    <Star
                      key={idx}
                      className="h-3.5 w-3.5 fill-current"
                      aria-hidden="true"
                    />
                  ))}
                </div>
                <p className="mt-3.5 text-xs leading-relaxed text-ink-secondary sm:text-sm">
                  «{rev.quoteAr}»
                </p>
              </div>

              <div className="mt-5 border-t border-border-hairline pt-3.5">
                <p className="text-xs font-bold text-ink">
                  {rev.nameAr}{" "}
                  <span className="font-normal text-ink-muted">
                    — {rev.areaAr}
                  </span>
                </p>
                <p className="mt-0.5 text-[11px] font-medium text-accent">
                  {isEn ? "Verified order" : "طلب مؤكد"}: {rev.itemAr}
                </p>
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
