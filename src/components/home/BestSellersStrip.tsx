"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowLeft, Check, Plus } from "lucide-react";
import type { Product } from "@/types/store";
import { formatEGP, formatWeightKg } from "@/lib/format";
import { resolveCardSrc } from "@/lib/media";
import { useCartStore } from "@/store/cart";
import { useLiveProducts } from "@/hooks/useLiveProducts";
import { useIsEnglish } from "@/lib/i18n";
import { SECTIONS_EN } from "@/data/i18n/sections.en";
import { localizeProduct } from "@/lib/locale";

interface BestSellersStripProps {
  products: Product[];
}

const HERO_PICK_IDS = [
  "prod-fillet-solo",
  "prod-sogok",
  "prod-hawawshi",
  "prod-butter-buffalo",
];

const PICK_HOOKS: Record<string, string> = {
  "prod-fillet-solo": "الأكثر طلباً",
  "prod-sogok": "تتبيلة المزرعة",
  "prod-hawawshi": "5 أرغفة جاهزة",
  "prod-butter-buffalo": "طبيعي 100%",
};

/**
 * Luminous Alabaster Butcher Counter (Editorial Rhythm Contrast):
 * - Deliberately bright, serene alabaster architectural cards between the dark
 *   Obsidian Category Exhibition above and the Dark VIP Concierge below!
 * - Native 4:3 uncovered studio cuts (0% horizontal crop)
 */
export function BestSellersStrip({ products }: BestSellersStripProps) {
  const isEn = useIsEnglish();
  const locale = isEn ? "en" : "ar";
  const en = SECTIONS_EN.bestSellers;
  const base = isEn ? "/en" : "";
  const [mounted, setMounted] = useState(false);
  const [justAddedId, setJustAddedId] = useState<string | null>(null);
  const liveProducts = useLiveProducts(products).map((p) =>
    localizeProduct(p, locale)
  );
  const items = useCartStore((s) => s.items);
  const addItem = useCartStore((s) => s.addItem);

  useEffect(() => {
    setMounted(true);
  }, []);

  const picks = HERO_PICK_IDS.map((id) =>
    liveProducts.find((p) => p.id === id)
  ).filter((p): p is Product => Boolean(p));

  if (picks.length === 0) return null;

  /** One cart line per cut — must match the catalog, detail page and cart store. */
  const getProductUid = (product: Product) => `product:${product.id}`;

  const handleQuickAdd = (product: Product) => {
    const defaultCut =
      (isEn ? product.cutOptions[0]?.labelEn : product.cutOptions[0]?.labelAr) ||
      en.defaultCut;
    const unitText =
      product.pricingMode === "per_kg" ? en.unit : `1 ${product.unitLabelAr}`;
    addItem(
      {
        uid: getProductUid(product),
        kind: "product",
        refId: product.id,
        slug: product.slug,
        nameAr: product.nameAr,
        variantSummaryAr: `${unitText} • ${defaultCut}`,
        unitPriceEgp: product.priceEgp,
        isMarketRate: product.pricingMode === "daily_market_rate",
        weightKg: product.pricingMode === "per_kg" ? 1 : undefined,
        perKgPriceEgp: product.pricingMode === "per_kg" ? product.priceEgp : null,
      },
      1,
      { openDrawer: false }
    );
    setJustAddedId(product.id);
    window.setTimeout(() => {
      setJustAddedId((curr) => (curr === product.id ? null : curr));
    }, 1500);
  };

  return (
    <section className="mx-auto max-w-6xl px-4 py-16 sm:px-6 sm:py-22">
      <div className="flex flex-col items-start justify-between gap-3 sm:flex-row sm:items-end">
        <div>
          <p className="inline-flex items-center gap-3 text-[11px] font-semibold tracking-[0.14em] text-oxblood">
            <span className="h-px w-6 bg-oxblood/60" />
            <span>{isEn ? en.kicker : "مختارات الجزار هذا الأسبوع — إضافة فورية"}</span>
          </p>
          <h2 className="mt-2 font-serif text-3xl font-bold text-ink sm:text-4xl">
            {isEn ? en.title : "مختارات يبدأ بها عملاؤنا دائماً"}
          </h2>
        </div>
        <Link
          href={`${base}/shop`}
          className="inline-flex items-center gap-1.5 border-b border-border-hairline pb-1 text-xs font-semibold text-ink transition-colors hover:border-accent hover:text-accent"
        >
          <span>{isEn ? en.cta : "عرض كل الـ 38 صنفاً"}</span>
          <ArrowLeft className="h-3.5 w-3.5" />
        </Link>
      </div>

      <div className="no-scrollbar -mx-4 mt-8 flex snap-x snap-mandatory gap-4 overflow-x-auto px-4 pb-2 sm:mx-0 sm:mt-11 sm:grid sm:grid-cols-2 sm:overflow-visible sm:px-0 lg:grid-cols-4">
        {picks.map((product) => {
          const src = resolveCardSrc(product.imagePath);
          const qtyInCart = mounted
            ? (items
                .filter((i) => i.refId === product.id)
                .reduce(
                  (sum, i) =>
                    sum + i.quantity * (typeof i.weightKg === "number" ? i.weightKg : 1),
                  0,
                ) as number)
            : 0;
          const isJustAdded = justAddedId === product.id;

          return (
            <article
              key={product.id}
              className="group flex w-[76vw] max-w-[290px] shrink-0 snap-start flex-col overflow-hidden rounded-2xl border border-border-hairline bg-surface shadow-[0_10px_30px_-14px_rgba(23,18,14,0.12)] transition-all duration-300 hover:-translate-y-1 hover:border-accent/50 sm:w-auto sm:max-w-none"
            >
              {/* Pure Uncovered Native 4:3 Cut Photography */}
              <Link
                href={`${base}/shop/${product.slug}`}
                className="relative aspect-[4/3] w-full overflow-hidden bg-subtle"
              >
                {src && (
                  <img
                    src={src}
                    alt={product.nameAr}
                    loading="lazy"
                    decoding="async"
                    className="h-full w-full object-cover object-center transition-transform duration-700 group-hover:scale-[1.05]"
                  />
                )}
                <span className="glass-pill-gold absolute right-3 top-3 rounded-lg px-2.5 py-0.5 text-[10px] font-semibold">
                  {isEn
                    ? (
                        {
                          "prod-fillet-solo": "Most ordered",
                          "prod-sogok": "Farm spice blend",
                          "prod-hawawshi": "5 loaves ready",
                          "prod-butter-buffalo": "100% natural",
                        } as Record<string, string>
                      )[product.id] ?? product.badgeAr ?? "Best seller"
                    : PICK_HOOKS[product.id] || product.badgeAr || "الأكثر مبيعاً"}
                </span>
              </Link>

              {/* Serene Alabaster Editorial Info Base */}
              <div className="flex flex-1 flex-col justify-between p-4 sm:p-5">
                <div>
                  <Link href={`${base}/shop/${product.slug}`} className="block">
                    <h3 className="font-serif text-xl font-bold leading-snug text-ink transition-colors group-hover:text-accent">
                      {product.nameAr}
                    </h3>
                  </Link>
                  <p className="mt-1 line-clamp-1 text-xs text-ink-muted">
                    {product.shortDescAr}
                  </p>
                </div>

                {/* Wrapping row: a long «في السلة 30 كجم» badge drops to its own line
                    instead of overlapping the price. */}
                <div className="mt-4 flex flex-wrap items-center justify-between gap-x-2 gap-y-2 border-t border-border-hairline pt-3.5">
                  <div>
                    <p className="tabular-price font-serif text-xl font-bold leading-none text-ink">
                      {product.priceEgp !== null
                        ? formatEGP(product.priceEgp, isEn ? "en" : "ar")
                        : isEn
                          ? "Daily market price"
                          : "بورصة اليوم"}
                    </p>
                    <p className="mt-0.5 text-[10.5px] text-ink-muted">
                      {isEn ? "per" : "لكل"} {product.unitLabelAr}
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={() => handleQuickAdd(product)}
                    aria-label={`${isEn ? "Quick add" : "إضافة سريعة"}: ${product.nameAr}`}
                    className={`inline-flex h-9 max-w-full shrink-0 items-center gap-1 whitespace-nowrap rounded-xl px-3.5 text-xs font-bold transition-all active:scale-95 ${
                      isJustAdded
                        ? "bg-emerald-600 text-white"
                        : qtyInCart > 0
                          ? "border border-accent bg-accent/15 text-ink hover:bg-accent hover:text-accent-foreground"
                          : "bg-[#15110E] text-[#F5DFA8] hover:bg-[#241D18] dark:bg-[#D8B66C] dark:text-[#14100C]"
                    }`}
                  >
                    {isJustAdded ? (
                      <>
                        <Check className="h-3.5 w-3.5" />
                        <span>{isEn ? en.added : "تمت"}</span>
                      </>
                    ) : qtyInCart > 0 ? (
                      <>
                        <Check className="h-3.5 w-3.5 text-accent" />
                        <span className="tabular-price">
                          ({product.pricingMode === "per_kg" ? formatWeightKg(qtyInCart, locale) : qtyInCart}){" "}
                          {isEn ? "in cart" : "في السلة"} +
                        </span>
                      </>
                    ) : (
                      <>
                        <Plus className="h-3.5 w-3.5" />
                        <span>{isEn ? en.add : "أضف"}</span>
                      </>
                    )}
                  </button>
                </div>
              </div>
            </article>
          );
        })}
      </div>
    </section>
  );
}
