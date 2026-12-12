"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Check, Minus, Plus, Scale, ShoppingBag } from "lucide-react";
import type { Product } from "@/types/store";
import { formatEGP, formatWeightKg } from "@/lib/format";
import { resolveMediaSrc } from "@/lib/media";
import { useCartStore } from "@/store/cart";
import { useLocale } from "@/lib/i18n";
import { D } from "@/lib/dictionary";
import { cutLabel, localizeProduct } from "@/lib/locale";
import { useLiveProduct } from "@/hooks/useLiveProducts";
import { Button } from "@/components/ui/Button";
import { MediaPlaceholder } from "@/components/ui/MediaPlaceholder";

interface ProductDetailClientProps {
  product: Product;
  categoryTitleAr: string;
  relatedProducts: Product[];
}

export function ProductDetailClient({
  product: initialProductRaw,
  categoryTitleAr,
  relatedProducts: relatedProductsRaw,
}: ProductDetailClientProps) {
  const locale = useLocale();
  const isEn = locale === "en";
  const t = isEn ? D.en : D.ar;
  const base = isEn ? "/en" : "";
  const initialProduct = localizeProduct(initialProductRaw, locale);
  const relatedProducts = relatedProductsRaw.map((p) => localizeProduct(p, locale));
  const product = useLiveProduct(initialProduct);
  const isPerKg = product.pricingMode === "per_kg";

  // A per-kg cut is ordered in half kilos: the stepper starts at 1 kg and moves
  // in ½ kg steps. The final weight on the butcher's scale can differ slightly,
  // and that is what the customer agrees to at checkout.
  // The weight the shopper last chose for this cut is remembered, so coming back
  // to the page shows the same number instead of resetting to 1 kg.
  const [selectedWeight, setSelectedWeight] = useState<number>(() => {
    if (typeof window !== "undefined") {
      const saved = window.localStorage.getItem(`hf-weight:${product.id}`);
      if (saved) return Number(saved);
    }
    return 1;
  });

  useEffect(() => {
    if (typeof window !== "undefined") {
      window.localStorage.setItem(`hf-weight:${product.id}`, String(selectedWeight));
    }
  }, [product.id, selectedWeight]);

  const stepAmount = isPerKg ? 0.5 : 1;
  const minWeight = isPerKg ? 1 : 1;
  const maxWeight = isPerKg ? 30 : 20;

  const handleStepWeight = (delta: number) => {
    setSelectedWeight((prev) =>
      Math.min(maxWeight, Math.max(minWeight, Math.round((prev + delta) * 2) / 2))
    );
  };
  const [selectedCutId, setSelectedCutId] = useState<string>(
    product.cutOptions[0]?.id ?? "standard"
  );
  const addItem = useCartStore((s) => s.addItem);

  const selectedCutLabel =
    (isEn
      ? product.cutOptions.find((c) => c.id === selectedCutId)?.labelEn
      : product.cutOptions.find((c) => c.id === selectedCutId)?.labelAr) ??
    (isEn
      ? product.cutOptions[0]?.labelEn
      : product.cutOptions[0]?.labelAr) ??
    (isEn ? "Standard cut" : "تقطيع قياسي");

  const calculatedPrice =
    product.priceEgp !== null
      ? Math.round(product.priceEgp * selectedWeight)
      : null;

  const weightLabel = isPerKg
    ? formatWeightKg(selectedWeight, locale)
    : `${selectedWeight} ${product.unitLabelAr}`;

  const handleAddToCart = () => {
    addItem({
      // One cart line per cut — re-adding with a new weight updates that line.
      uid: `product:${product.id}`,
      kind: "product",
      refId: product.id,
      slug: product.slug,
      nameAr: product.nameAr,
      variantSummaryAr: weightLabel,
      unitPriceEgp: calculatedPrice,
      isMarketRate: product.pricingMode === "daily_market_rate",
      weightKg: isPerKg ? selectedWeight : undefined,
      perKgPriceEgp: isPerKg ? product.priceEgp : null,
    });
  };


  return (
    <div className="mx-auto max-w-5xl px-4 pb-24 pt-7 sm:px-6 sm:pt-10">
      {/* Breadcrumb */}
      <div className="mb-7 flex flex-wrap items-center gap-2 text-xs text-ink-muted">
        <Link href={`${base}/`} className="transition-colors hover:text-ink">
          {t.home}
        </Link>
        <span>/</span>
        <Link href={`${base}/shop`} className="transition-colors hover:text-ink">
          {isEn ? "Main menu" : "المنيو الرئيسي"}
        </Link>
        <span>/</span>
        <Link
          href={`${base}/shop?category=${product.category}`}
          className="transition-colors hover:text-ink"
        >
          {categoryTitleAr}
        </Link>
        <span>/</span>
        <span className="font-medium text-ink">{product.nameAr}</span>
      </div>

      {/* Main Two-Column PDP */}
      <div className="grid gap-10 lg:grid-cols-12 lg:items-start">
        <div className="lg:col-span-6">
          <MediaPlaceholder
            aspectClass="aspect-[4/3]"
            labelAr={product.photoGuideAr}
            fileHint={product.imagePath}
          />

          <div className="mt-5 grid grid-cols-3 gap-3 text-center">
            <div className="rounded-xl border border-border-hairline bg-surface p-3">
              <p className="text-[11px] font-semibold text-ink">
                {product.category === "dairy"
                  ? product.pricingMode === "daily_market_rate"
                    ? isEn ? "Today's market" : "سعر بورصة اليوم"
                    : isEn ? "Farm product" : "منتج المزرعة"
                  : isEn ? "Daily slaughter" : "ذبح يومي"}
              </p>
              <p className="mt-0.5 text-[10px] text-ink-muted">
                {product.category === "dairy"
                  ? product.pricingMode === "daily_market_rate"
                    ? isEn ? "Confirmed before dispatch" : "يُؤكَّد قبل التجهيز"
                    : isEn ? "Fresh stock" : "مخزون طازج"
                  : isEn ? "Fresh, never frozen" : "طازج غير مجمد"}
              </p>
            </div>
            <div className="rounded-xl border border-border-hairline bg-surface p-3">
              <p className="text-[11px] font-semibold text-ink">{isEn ? "Tightly packed" : "تغليف محكم"}</p>
              <p className="mt-0.5 text-[10px] text-ink-muted">{isEn ? "Label with the cut name" : "ملصق باسم القطعية"}</p>
            </div>
            <div className="rounded-xl border border-border-hairline bg-surface p-3">
              <p className="text-[11px] font-semibold text-ink">{isEn ? "Chilled delivery" : "توصيل مبرد"}</p>
              <p className="mt-0.5 text-[10px] text-ink-muted">{isEn ? "Cairo & Giza" : "القاهرة والجيزة"}</p>
            </div>
          </div>
        </div>

        <div className="lg:col-span-6">
          <div className="flex items-center gap-2">
            <span className="text-xs font-semibold text-accent">
              {categoryTitleAr}
            </span>
            {product.badgeAr && (
              <span className="rounded-full bg-subtle px-2.5 py-0.5 text-[11px] font-semibold text-oxblood">
                {product.badgeAr}
              </span>
            )}
          </div>

          <h1 className="mt-2 font-serif text-3xl font-bold text-ink sm:text-4xl">
            {product.nameAr}
          </h1>
          <p className="mt-3 text-sm leading-relaxed text-ink-secondary sm:text-base">
            {product.shortDescAr}
          </p>

          {/* Stepper — starts at 1 kg and moves in ½ kg steps */}
          <div className="mt-7">
            <p className="text-xs font-semibold text-ink-muted">
              {isPerKg
                ? t.pdChooseWeight
                : isEn
                  ? `Choose the quantity (${product.unitLabelAr})`
                  : `حدّد العدد (${product.unitLabelAr})`}
            </p>
            <div className="mt-3 flex max-w-xs items-center justify-between gap-3 rounded-xl border border-border-hairline bg-surface p-2 shadow-sm">
              <button
                type="button"
                onClick={() => handleStepWeight(stepAmount)}
                disabled={selectedWeight >= maxWeight}
                aria-label={isPerKg ? t.weightIncrease : isEn ? "Increase quantity" : "زيادة الكمية"}
                className="btn-champagne inline-flex h-11 w-12 items-center justify-center rounded-lg active:scale-95 disabled:opacity-40"
              >
                <Plus className="h-4 w-4" />
              </button>

              <div className="text-center">
                <p className="tabular-price font-serif text-xl font-bold text-ink">
                  {isPerKg
                    ? formatWeightKg(selectedWeight, locale)
                    : `${selectedWeight} ${product.unitLabelAr}`}
                </p>
                {isPerKg && product.priceEgp !== null && (
                  <p className="tabular-price text-[11px] text-ink-muted">
                    {isEn
                      ? `${formatEGP(product.priceEgp, locale)} / kg · ½ kg steps`
                      : `${formatEGP(product.priceEgp, locale)} / الكيلو · بخطوات ½ كجم`}
                  </p>
                )}
              </div>

              <button
                type="button"
                onClick={() => handleStepWeight(-stepAmount)}
                disabled={selectedWeight <= minWeight}
                aria-label={isPerKg ? t.weightDecrease : isEn ? "Decrease quantity" : "تقليل الكمية"}
                className="inline-flex h-11 w-12 items-center justify-center rounded-lg border border-border-hairline bg-subtle text-ink transition-colors hover:border-accent active:scale-95 disabled:opacity-35"
              >
                <Minus className="h-4 w-4" />
              </button>
            </div>
          </div>

          {isPerKg && (
            <p className="mt-3 flex items-start gap-1.5 text-[11px] leading-relaxed text-ink-muted">
              <Scale className="mt-0.5 h-3.5 w-3.5 shrink-0 text-accent" />
              <span>
                {isEn
                  ? "The final price follows the butcher's scale, slightly up or down."
                  : "السعر النهائي بيتبع ميزان الجزار، بزيادة أو نقص بسيط."}
              </span>
            </p>
          )}

          {/* Price Box */}
          <div className="mt-6 rounded-card border border-border-hairline bg-subtle/60 p-5">
            <div className="flex items-baseline justify-between gap-4">
              <div>
                <p className="text-xs text-ink-muted">
                  {t.pdTotal} ({weightLabel})
                </p>
                <p className="tabular-price mt-1 font-serif text-3xl font-bold text-ink">
                  {calculatedPrice !== null
                    ? formatEGP(calculatedPrice, locale)
                    : isEn ? "At today's market rate" : "حسب سعر بورصة اليوم"}
                </p>
              </div>
              {product.priceEgp !== null && (
                <span className="tabular-price text-xs text-ink-muted">
                  {isEn ? `Price per ${product.unitLabelAr}` : `سعر الـ ${product.unitLabelAr}`}: {formatEGP(product.priceEgp, locale)}
                </span>
              )}
            </div>
          </div>

          {/* Primary Actions */}
          <div className="mt-6 flex flex-wrap gap-3">
            <Button
              type="button"
              size="lg"
              onClick={handleAddToCart}
              className="flex-1"
            >
              <ShoppingBag className="h-4 w-4" />
              <span>{t.pdAddToCart}</span>
            </Button>
          </div>
        </div>
      </div>

      {/* Cross-Sell Complementary Products (Boom Meat playbook in calm luxury aesthetic) */}
      {relatedProducts.length > 0 && (
        <section className="mt-16 border-t border-border-hairline pt-12">
          <div className="flex items-end justify-between gap-4">
            <div>
              <p className="text-xs font-semibold tracking-wider text-accent">
                {isEn ? "Complete your order" : "كمّل طلبك"}
              </p>
              <h2 className="mt-1 font-serif text-2xl font-bold text-ink sm:text-3xl">
                {isEn ? "Most customers add these with this cut" : "أكثر ما يُضاف مع هذه القطعية"}
              </h2>
            </div>
            <Link
              href={`${base}/shop`}
              className="text-xs font-semibold text-ink underline decoration-border-hairline underline-offset-4 hover:text-accent"
            >
              {isEn ? "All cuts →" : "كل القطعيات ←"}
            </Link>
          </div>

          {/* Small cards, side by side: one glance, no second hero section */}
          <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-3">
            {relatedProducts.map((rel) => {
              const relSrc = resolveMediaSrc(rel.imagePath);
              return (
                <Link
                  key={rel.id}
                  href={`${base}/shop/${rel.slug}`}
                  className="group flex flex-col overflow-hidden rounded-xl border border-border-hairline bg-surface transition-colors hover:border-accent"
                >
                  <div className="relative aspect-[4/3] w-full overflow-hidden bg-subtle">
                    {relSrc ? (
                      <img
                        src={relSrc}
                        alt={rel.nameAr}
                        loading="lazy"
                        decoding="async"
                        className="h-full w-full object-cover object-center transition-transform duration-500 group-hover:scale-[1.04]"
                      />
                    ) : (
                      <div className="flex h-full w-full items-center justify-center">
                        <img
                          src="/images/brand/happy-farm-logo-dark.png"
                          alt=""
                          aria-hidden="true"
                          className="h-8 w-auto opacity-55"
                        />
                      </div>
                    )}
                  </div>
                  <div className="flex flex-1 flex-col justify-between p-2.5">
                    <h3 className="line-clamp-1 font-serif text-[13px] font-bold leading-snug text-ink">
                      {rel.nameAr}
                    </h3>
                    <p className="tabular-price mt-1 text-[11.5px] font-bold text-accent">
                      {rel.priceEgp !== null
                        ? `${formatEGP(rel.priceEgp, locale)} / ${rel.unitLabelAr}`
                        : t.shopDailyPrice}
                    </p>
                  </div>
                </Link>
              );
            })}
          </div>
        </section>
      )}

      {/* Internal links: funnel link equity to the hub pages that carry the money keywords (SEO) */}
      <section className="mt-12 rounded-card border border-border-hairline bg-surface p-6 sm:p-7">
        <p className="text-xs font-semibold text-accent">
          {isEn ? "Explore more" : "استكشف المزيد"}
        </p>
        <p className="mt-2 text-sm leading-relaxed text-ink-secondary">
          {isEn ? (
            <>
              Keep browsing{" "}
              <Link
                href={`${base}/shop`}
                className="font-semibold text-ink underline decoration-border-hairline underline-offset-4 hover:text-accent"
              >
                every baladi cut
              </Link>{" "}
              in the shop, or save more with the ready{" "}
              <Link
                href={`${base}/bundles`}
                className="font-semibold text-ink underline decoration-border-hairline underline-offset-4 hover:text-accent"
              >
                saving boxes
              </Link>{" "}
              — all straight from{" "}
              <Link
                href={`${base}/our-farm`}
                className="font-semibold text-ink underline decoration-border-hairline underline-offset-4 hover:text-accent"
              >
                our farm
              </Link>
              , cut the way you prefer.
            </>
          ) : (
            <>
              كمّل تسوّق من{" "}
              <Link
                href={`${base}/shop`}
                className="font-semibold text-ink underline decoration-border-hairline underline-offset-4 hover:text-accent"
              >
                كل قطعيات لحوم بلدي
              </Link>{" "}
              في المتجر، أو وفّر أكثر مع{" "}
              <Link
                href={`${base}/bundles`}
                className="font-semibold text-ink underline decoration-border-hairline underline-offset-4 hover:text-accent"
              >
                بوكسات التوفير
              </Link>{" "}
              الجاهزة — وكلها من{" "}
              <Link
                href={`${base}/our-farm`}
                className="font-semibold text-ink underline decoration-border-hairline underline-offset-4 hover:text-accent"
              >
                المزرعة السعيدة
              </Link>{" "}
              بتقطيعك المفضل.
            </>
          )}
        </p>
      </section>
    </div>
  );
}
