"use client";

import { useState } from "react";
import Link from "next/link";
import { Check, Minus, Plus, Scale, ShoppingBag } from "lucide-react";
import type { Product } from "@/types/store";
import { buildWhatsAppUrl, formatEGP, formatWeightKg } from "@/lib/format";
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
  const [selectedWeight, setSelectedWeight] = useState<number>(
    isPerKg ? 1 : 1
  );

  const stepAmount = isPerKg ? 0.5 : 1;
  const minWeight = isPerKg ? 1 : 1;
  const maxWeight = isPerKg ? 25 : 20;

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
      uid: `product:${product.id}:${weightLabel}`,
      kind: "product",
      refId: product.id,
      slug: product.slug,
      nameAr: product.nameAr,
      variantSummaryAr: weightLabel,
      unitPriceEgp: calculatedPrice,
      isMarketRate: product.pricingMode === "daily_market_rate",
    });
  };

  const waMessage = [
    isEn
      ? "Hello Happy Farm team,"
      : "مرحباً فريق المزرعة السعيدة (HAPPY FARM)،",
    isEn ? `I'd like to order: *${product.nameAr}*` : `أرغب في طلب: *${product.nameAr}*`,
    isEn
      ? `Quantity / weight: *${weightLabel}*`
      : `الكمية / الوزن: *${weightLabel}*`,
    isEn ? `Cut: ${selectedCutLabel}` : `التقطيع: ${selectedCutLabel}`,
    calculatedPrice !== null
      ? isEn
        ? `Price: ${formatEGP(calculatedPrice, locale)}`
        : `السعر: ${formatEGP(calculatedPrice, locale)}`
      : `${isEn ? "Price: today's market rate" : "السعر: حسب بورصة اليوم"}`,

  ]
    .filter(Boolean)
    .join("\n");

  const waUrl = buildWhatsAppUrl(waMessage);

  return (
    <div className="mx-auto max-w-5xl px-4 pb-24 pt-7 sm:px-6 sm:pt-10">
      {/* Breadcrumb */}
      <div className="mb-7 flex flex-wrap items-center gap-2 text-xs text-ink-muted">
        <Link href={`${base}/`} className="transition-colors hover:text-ink">
          {t.home}
        </Link>
        <span>/</span>
        <Link href={`${base}/shop`} className="transition-colors hover:text-ink">
          {isEn ? "Individual catalogue" : "الكتالوج الفردي"}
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
              <p className="text-[11px] font-semibold text-ink">{isEn ? "Daily slaughter" : "ذبح يومي"}</p>
              <p className="mt-0.5 text-[10px] text-ink-muted">{isEn ? "Fresh, never frozen" : "طازج غير مجمد"}</p>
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
                  ? "The price on this card is an estimate — the final price follows the butcher's scale, slightly up or down."
                  : "السعر ده تقديري — السعر النهائي بيتبع ميزان الجزار، بزيادة أو نقص بسيط."}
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
            <Button
              href={waUrl}
              target="_blank"
              rel="noopener noreferrer"
              variant="outline"
              size="lg"
            >
              {isEn ? "Order on WhatsApp" : "اطلب عبر واتساب"}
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

          <div className="mt-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {relatedProducts.map((rel) => {
              const relSrc = resolveMediaSrc(rel.imagePath);
              return (
                <Link
                  key={rel.id}
                  href={`${base}/shop/${rel.slug}`}
                  className="liquid-card group flex min-h-[330px] flex-col justify-between"
                >
                  {relSrc ? (
                    <img
                      src={relSrc}
                      alt={rel.nameAr}
                      loading="lazy"
                      decoding="async"
                      className="absolute inset-0 h-full w-full object-cover object-center transition-transform duration-700 will-change-transform group-hover:scale-[1.03]"
                    />
                  ) : (
                    <div className="absolute inset-0 flex items-center justify-center bg-[#191411]">
                      <img
                        src="/images/brand/happy-farm-logo-dark.png"
                        alt=""
                        aria-hidden="true"
                        className="h-10 w-auto opacity-55"
                      />
                    </div>
                  )}
                  <div className="pointer-events-none absolute inset-0 bg-gradient-to-b from-[#0B0806]/45 via-transparent to-transparent" />
                  <div className="relative z-10 p-3">
                    {rel.badgeAr && (
                      <span className="rounded-full bg-[#7A1B17] px-2.5 py-1 text-[10px] font-bold text-[#FFF3E6] ring-1 ring-[#FFD8B0]/30 shadow-[0_2px_10px_rgba(0,0,0,0.6)]">
                        {rel.badgeAr}
                      </span>
                    )}
                  </div>

                  {/* Solid velvet text panel — the words never fight the photo */}
                  <div className="relative z-10 mt-auto border-t border-[#D8B66C]/45 bg-[#100C08] px-4 pb-3.5 pt-3">
                    <h3 className="font-serif text-xl font-bold leading-tight text-[#FFFFFF] [text-shadow:0_1px_10px_rgba(0,0,0,0.9)] transition-colors group-hover:text-[#FFE2A8]">
                      {rel.nameAr}
                    </h3>
                    <p className="mt-1 line-clamp-2 text-[11.5px] leading-relaxed font-medium text-[#DED4C4]">
                      {rel.shortDescAr}
                    </p>
                    <div className="mt-2.5 flex items-center justify-between gap-2">
                      <span className="tabular-price text-[15px] font-bold text-[#FFDC9E] [text-shadow:0_1px_10px_rgba(0,0,0,0.85)]">
                        {rel.priceEgp !== null
                          ? `${formatEGP(rel.priceEgp, locale)} / ${rel.unitLabelAr}`
                          : t.shopDailyPrice}
                      </span>
                      <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-[#D8B66C]/20 px-2.5 py-1 text-[11px] font-bold text-[#FFE2A8] ring-1 ring-[#D8B66C]/55 transition-colors group-hover:bg-[#D8B66C] group-hover:text-[#14100C]">
                        {isEn ? "Select →" : "اختر ←"}
                      </span>
                    </div>
                  </div>
                </Link>
              );
            })}
          </div>
        </section>
      )}
    </div>
  );
}
