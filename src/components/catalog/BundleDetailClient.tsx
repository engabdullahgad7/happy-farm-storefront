"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Check, ShoppingBag, Truck } from "lucide-react";
import type { Bundle, BundleSizeOption } from "@/types/store";
import { formatEGP, formatWeightKg } from "@/lib/format";
import { computeBundleSavings } from "@/lib/savings";
import { useCartStore } from "@/store/cart";
import { useLocale } from "@/lib/i18n";
import { D } from "@/lib/dictionary";
import { localizeBundle } from "@/lib/locale";
import { lineItemName } from "@/data/i18n/productNames.en";
import {
  BUNDLES_EN,
  BUNDLE_SERVINGS_NOTE_EN,
  cutDetailEn,
  sizeLabelEn,
} from "@/data/i18n/bundles.en";
import { Button } from "@/components/ui/Button";
import { MediaPlaceholder } from "@/components/ui/MediaPlaceholder";

interface BundleDetailClientProps {
  bundle: Bundle;
}

export function BundleDetailClient({ bundle: rawBundle }: BundleDetailClientProps) {
  const locale = useLocale();
  const isEn = locale === "en";
  const t = isEn ? D.en : D.ar;
  const base = isEn ? "/en" : "";
  const bundle = localizeBundle(rawBundle, locale);
  const [selectedIndex, setSelectedIndex] = useState(0);
  const [mounted, setMounted] = useState(false);
  const [justAddedKey, setJustAddedKey] = useState<string | null>(null);
  const items = useCartStore((s) => s.items);
  const addItem = useCartStore((s) => s.addItem);
  const activeSize = bundle.sizes[selectedIndex] ?? bundle.sizes[0];

  useEffect(() => {
    setMounted(true);
  }, []);

  const getSizeTotalKg = (size: BundleSizeOption) =>
    size.items.reduce((sum, item) => sum + item.weightKg, 0);

  const getSizeUid = (size: BundleSizeOption) =>
    `bundle:${bundle.id}:${size.sizeLabelAr}`;

  const getSizeQtyInCart = (size: BundleSizeOption) => {
    if (!mounted) return 0;
    const uid = getSizeUid(size);
    return items.find((i) => i.uid === uid)?.quantity ?? 0;
  };

  const actualItemsTotalKg = getSizeTotalKg(activeSize);
  const activeSavings = computeBundleSavings(activeSize);


  const addSpecificSize = (
    size: BundleSizeOption,
    sizeIdx: number,
    openDrawer: boolean
  ) => {
    setSelectedIndex(sizeIdx);
    const totalKg = getSizeTotalKg(size);
    addItem(
      {
        uid: getSizeUid(size),
        kind: "bundle",
        refId: bundle.id,
        slug: bundle.slug,
        nameAr: bundle.nameAr,
        variantSummaryAr: isEn
          ? `Size ${sizeLabelEn(size.sizeLabelAr)} (${formatWeightKg(totalKg, locale)})`
          : `مقاس ${size.sizeLabelAr} (${formatWeightKg(totalKg, locale)})`,
        unitPriceEgp: size.priceEgp,
        isMarketRate: false,
        freeDeliveryIncluded:
          bundle.freeDeliveryIncluded || size.priceEgp >= 2000,
      },
      1,
      { openDrawer }
    );
    setJustAddedKey(size.sizeLabelAr);
    window.setTimeout(() => {
      setJustAddedKey((curr) => (curr === size.sizeLabelAr ? null : curr));
    }, 1800);
  };

  return (
    <div className="mx-auto max-w-5xl px-4 pb-24 pt-7 sm:px-6 sm:pt-10">
      {/* Breadcrumb */}
      <div className="mb-7 flex items-center gap-2 text-xs text-ink-muted">
        <Link href={`${base}/`} className="transition-colors hover:text-ink">
          {t.home}
        </Link>
        <span>/</span>
        <Link href={`${base}/bundles`} className="transition-colors hover:text-ink">
          {t.navBundles}
        </Link>
        <span>/</span>
        <span className="font-medium text-ink">{bundle.nameAr}</span>
      </div>

      {/* Top Two-Column Conversion Flow */}
      <div className="grid gap-9 lg:grid-cols-12 lg:items-start">
        {/* Visual Column (sticky on desktop so photo stays visible while reviewing items) */}
        <div className="space-y-5 lg:sticky lg:top-24 lg:col-span-5">
          <MediaPlaceholder
            aspectClass="aspect-[4/3]"
            labelAr={bundle.photoGuideAr}
            fileHint={bundle.imagePath}
          />
        </div>

        {/* Decision column: price card, then the contents card with the single add button */}
        <div className="lg:col-span-7">
          <p className="text-xs font-semibold tracking-wider text-accent">
            {bundle.kickerAr}
          </p>
          <h1 className="mt-2 font-serif text-3xl font-bold text-ink sm:text-4xl">
            {bundle.nameAr}
          </h1>
          <p className="mt-2.5 text-sm leading-relaxed text-ink-secondary sm:text-base">
            {bundle.summaryAr}
          </p>

          {/* The box page is two cards only: (1) the price, (2) the contents + one add button */}
          <section className="mt-6 rounded-card border border-border-hairline bg-surface p-4 sm:p-5">
            <p className="text-xs font-bold text-ink">
              {isEn ? "1. The price" : "1. السعر"}
            </p>

            <div className={`mt-3 grid gap-3 ${bundle.sizes.length > 1 ? "sm:grid-cols-2" : "grid-cols-1"}`}>
              {bundle.sizes.map((size, idx) => {
                const isSelected = idx === selectedIndex;
                const sizeTotalKg = getSizeTotalKg(size);
                const sizeSavings = computeBundleSavings(size);

                return (
                  <button
                    key={size.sizeLabelAr}
                    type="button"
                    onClick={() => setSelectedIndex(idx)}
                    aria-pressed={isSelected}
                    className={`flex flex-col rounded-2xl border p-4 ${isEn ? "text-left" : "text-right"} transition-all ${
                      isSelected
                        ? "border-accent bg-accent/10 ring-1 ring-accent/40"
                        : "border-border-hairline bg-canvas hover:border-ink/40"
                    }`}
                  >
                    <div className="flex w-full items-center justify-between gap-2">
                      <span className="text-sm font-bold text-ink">
                        {isEn ? sizeLabelEn(size.sizeLabelAr) : size.sizeLabelAr}
                      </span>
                      <span
                        className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full border ${
                          isSelected ? "border-accent bg-accent text-accent-foreground" : "border-border-hairline bg-canvas"
                        }`}
                      >
                        {isSelected && <Check className="h-3 w-3" />}
                      </span>
                    </div>

                    <div className="mt-2 flex w-full flex-wrap items-baseline gap-2">
                      <span className="tabular-price font-serif text-xl font-bold text-ink">
                        {formatEGP(size.priceEgp, locale)}
                      </span>
                      {sizeSavings.hasMeaningfulSavings && (
                        <span className="tabular-price text-xs text-ink-muted line-through">
                          {formatEGP(sizeSavings.retailEstimateEgp, locale)}
                        </span>
                      )}
                    </div>

                    <span className="tabular-price mt-1 text-[11px] font-semibold text-ink-secondary">
                      {formatWeightKg(sizeTotalKg, locale)} · {size.items.length} {isEn ? "items" : "بنود"}
                    </span>
                  </button>
                );
              })}
            </div>

            {activeSavings.hasMeaningfulSavings && (
              <p className="tabular-price mt-3 text-[11.5px] font-bold text-emerald-700 dark:text-emerald-400">
                {isEn ? "You save" : "بتوفّر"} {formatEGP(activeSavings.savingsEgp, locale)}{" "}
                {isEn ? "vs. retail" : "عن القطاعي"}
              </p>
            )}
          </section>

          <section className="mt-4 rounded-card border border-border-hairline bg-surface p-4 sm:p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-xs font-bold text-ink">
                {isEn ? "2. The contents" : "2. المحتويات"} ({isEn ? sizeLabelEn(activeSize.sizeLabelAr) : activeSize.sizeLabelAr})
              </p>
              <span className="tabular-price rounded-full border border-accent/40 bg-accent/15 px-3 py-0.5 text-[11px] font-bold text-ink">
                {isEn ? "Total weight" : "إجمالي الوزن"}: {formatWeightKg(actualItemsTotalKg, locale)}
              </span>
            </div>

            <div className="mt-2 divide-y divide-border-hairline">
              {activeSize.items.map((item) => (
                <div
                  key={`${activeSize.sizeLabelAr}-${item.productNameAr}-${item.weightKg}`}
                  className="flex items-center justify-between gap-3 py-2.5"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-ink">
                      {lineItemName(item.productNameAr, locale)}
                    </p>
                    <p className="mt-0.5 text-xs text-ink-muted">
                      {isEn ? cutDetailEn(item.cutDetailAr) : item.cutDetailAr}
                    </p>
                  </div>
                  <span className="tabular-price shrink-0 rounded-full border border-border-hairline bg-subtle px-3 py-1 text-xs font-bold text-ink">
                    {formatWeightKg(item.weightKg, locale)}
                  </span>
                </div>
              ))}
            </div>

            <div className="mt-4 flex flex-wrap items-baseline justify-between gap-2 border-t border-border-hairline pt-3.5">
              <div>
                <p className="text-xs font-medium text-ink-muted">
                  {isEn ? "Total box price" : "السعر الإجمالي"} ({isEn ? sizeLabelEn(activeSize.sizeLabelAr) : activeSize.sizeLabelAr})
                </p>
                <p className="tabular-price font-serif text-2xl font-bold text-ink">
                  {formatEGP(activeSize.priceEgp, locale)}
                </p>
              </div>
              {activeSize.priceEgp >= 2000 && (
                <span className="inline-flex items-center gap-1.5 rounded-full border border-accent/40 bg-surface px-3 py-1 text-[11px] font-semibold text-ink">
                  <Truck className="h-3.5 w-3.5 text-accent" />
                  {isEn ? "Free chilled delivery" : "شحن مبرد مجاني"}
                </span>
              )}
            </div>

            <Button
              type="button"
              size="lg"
              onClick={() => addSpecificSize(activeSize, selectedIndex, true)}
              className="mt-4 w-full"
            >
              <ShoppingBag className="h-4 w-4" />
              <span>{isEn ? "Add the box to the cart" : "أضف البوكس للسلة"}</span>
            </Button>

            <p className="mt-2 text-center text-[11px] leading-relaxed text-ink-muted">
              {isEn
                ? "Pay on delivery with no prepayment, or by InstaPay / e-wallet."
                : "الدفع عند الاستلام بدون دفع مقدم، أو إنستا باي / محفظة إلكترونية."}
            </p>
          </section>

        </div>
      </div>

      {/* One closing card: who it is for, plus the farm notes — nothing already said above */}
      <section className="mt-12 rounded-card border border-border-hairline bg-surface p-6 sm:p-7">
        <p className="text-xs font-semibold text-accent">{t.bdWhoFor}</p>
        <p className="mt-2 text-sm leading-relaxed text-ink-secondary">
          {bundle.whoIsItForAr}
        </p>
        <ul className="mt-4 grid gap-2 sm:grid-cols-2">
          {bundle.highlightsAr.map((point) => (
            <li
              key={point}
              className="flex items-start gap-2 text-xs leading-relaxed text-ink-muted"
            >
              <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-accent" />
              <span>{point}</span>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
