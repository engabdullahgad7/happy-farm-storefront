"use client";

import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import type { CategoryMeta } from "@/data/products";
import type { Product } from "@/types/store";
import { formatEGP } from "@/lib/format";
import { resolveMediaSrc } from "@/lib/media";
import { useIsEnglish } from "@/lib/i18n";
import { SECTIONS_EN } from "@/data/i18n/sections.en";
import { CATEGORY_TITLES_EN } from "@/lib/locale";

interface CategoryGatewaysProps {
  categories: CategoryMeta[];
  products: Product[];
}

const CATEGORY_PREVIEW_META: Record<
  string,
  { imagePath: string; sampleCutsAr: string }
> = {
  steaks: {
    imagePath: "/images/categories/cat-steaks.jpg",
    sampleCutsAr: "فلتو · ريب آي · كبدة · موزة",
  },
  artisan: {
    imagePath: "/images/categories/cat-artisan.jpg",
    sampleCutsAr: "حواوشي · سجق · كفتة · ممبار",
  },
  dairy: {
    imagePath: "/images/categories/cat-dairy.jpg",
    sampleCutsAr: "زبدة جاموسي · عسل · فراخ بورصة",
  },
};

export function CategoryGateways({
  categories,
  products,
}: CategoryGatewaysProps) {
  const isEn = useIsEnglish();
  const en = SECTIONS_EN.categoryGateways;
  const base = isEn ? "/en" : "";
  return (
    <section
      id="catalog"
      className="border-y border-border-hairline bg-subtle/80 py-16 text-ink dark:border-[#D8B66C]/15 dark:bg-[#0D0A08] dark:text-[#FAF6EE] sm:py-24"
    >
      <div className="mx-auto max-w-6xl px-4 sm:px-6">
        <div className="flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-end">
          <div>
            <p className="inline-flex items-center gap-3 text-[11px] font-semibold tracking-[0.14em] text-accent dark:text-[#E2C584]">
              <span className="h-px w-6 bg-accent/70 dark:bg-[#D8B66C]/70" />
              <span>{isEn ? en.kicker : "أقسام دار المزرعة السعيدة"}</span>
            </p>
            <p className="mt-3 font-serif text-2xl font-black text-ink dark:text-[#FAF6EE] sm:text-4xl">
              {isEn ? "The main menu" : "المنيو الرئيسي"}
            </p>
            <h2 className="mt-1 font-serif text-3xl font-bold text-ink dark:text-[#FAF6EE] sm:text-5xl">
              {isEn ? en.title : "تسوّق حسب القسم"}
            </h2>
            <p className="mt-2.5 max-w-xl text-xs leading-relaxed text-ink-secondary dark:text-[#BFB5A6] sm:text-sm">
              {isEn
                ? "Pick the department you need, then set the weight and the cut right on the card — everything your kitchen needs in one chilled delivery."
                : "اختر القسم الذي تحتاجه وحدّد الوزن وسُمك التقطيع من على البطاقة — كل احتياجات بيتك في توصيلة مبردة واحدة."}
            </p>
          </div>
          <Link
            href={`${base}/shop`}
            className="inline-flex items-center gap-1.5 border-b border-accent/45 pb-1 text-xs font-semibold text-accent transition-colors hover:border-accent hover:text-ink dark:border-[#D8B66C]/45 dark:text-[#E2C584] dark:hover:border-[#F5DFA8] dark:hover:text-[#F5DFA8]"
          >
            <span>{isEn ? en.cta : "تصفّح المنيو الكامل (38 صنفاً)"}</span>
            <ArrowLeft className="h-3.5 w-3.5" />
          </Link>
        </div>

        <div className="mt-10 grid grid-cols-2 gap-3.5 sm:mt-12 sm:gap-5 lg:grid-cols-3">
          {categories.map((cat) => {
            const items = products.filter((p) => p.category === cat.id);
            const pricedItems = items.filter((p) => p.priceEgp !== null);
            const minPrice =
              pricedItems.length > 0
                ? Math.min(...pricedItems.map((p) => p.priceEgp as number))
                : null;
            const meta = CATEGORY_PREVIEW_META[cat.id];
            const src = meta ? resolveMediaSrc(meta.imagePath) : null;

            return (
              <Link
                key={cat.id}
                href={`${base}/shop?category=${cat.id}`}
                className="liquid-card group flex flex-col hover:-translate-y-1.5"
              >
                {/* Exact Native 3:2 Studio Category Photography (0% crop) */}
                <div className="relative aspect-[3/2] w-full overflow-hidden">
                  {src && (
                    <img
                      src={src}
                      alt={isEn ? CATEGORY_TITLES_EN[cat.id] ?? cat.titleAr : cat.titleAr}
                      width={720}
                      height={480}
                      loading="lazy"
                      decoding="async"
                      className="h-full w-full object-cover object-center transition-transform duration-700 ease-out group-hover:scale-[1.06]"
                    />
                  )}
                  <div className="luxury-photo-melt pointer-events-none absolute -bottom-px inset-x-0 top-0" />
                  <span className="glass-pill-gold absolute right-3 top-3 z-10 rounded-lg px-2.5 py-0.5 text-[10px] font-semibold sm:text-[11px]">
                    {items.length} {isEn ? "cuts" : "أصناف"}
                  </span>
                </div>

                {/* Continuous Velvet Obsidian Footer */}
                <div className="relative z-10 flex flex-1 flex-col justify-between px-3.5 pb-4 pt-2 sm:px-5 sm:pb-5">
                  <div>
                    <h3 className="font-serif text-base font-bold leading-snug text-[#FAF6EE] transition-colors group-hover:text-[#E2C584] sm:text-xl">
                      {isEn ? CATEGORY_TITLES_EN[cat.id] ?? cat.titleAr : cat.titleAr}
                    </h3>
                    {meta && (
                      <p className="mt-1 line-clamp-1 text-[10.5px] text-[#ABA092] sm:text-xs">
                        {isEn ? en.tags[cat.id as keyof typeof en.tags] ?? meta.sampleCutsAr : meta.sampleCutsAr}
                      </p>
                    )}
                  </div>

                  <div className="mt-3.5 flex items-center justify-between border-t border-[#D8B66C]/15 pt-2.5 text-[11px] font-semibold sm:text-xs">
                    <span className="tabular-price text-[#E2C584]">
                      {minPrice !== null
                        ? isEn
                          ? `From ${formatEGP(minPrice, "en")}`
                          : `من ${formatEGP(minPrice)}`
                        : isEn
                          ? en.marketRate
                          : "بورصة اليوم"}
                    </span>
                    <span className="inline-flex items-center gap-1 text-[#D8CFC2] transition-colors group-hover:text-[#FAF6EE]">
                      <span>{isEn ? en.explore : "استكشف"}</span>
                      <ArrowLeft className="h-3 w-3 transition-transform group-hover:-translate-x-1 sm:h-3.5 sm:w-3.5" />
                    </span>
                  </div>
                </div>
              </Link>
            );
          })}
        </div>
      </div>
    </section>
  );
}
