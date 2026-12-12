"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Check, ChevronDown, ShoppingBag, Truck } from "lucide-react";
import type { Bundle, BundleSizeOption } from "@/types/store";
import { formatEGP, formatWeightKg } from "@/lib/format";
import { computeBundleSavings } from "@/lib/savings";
import { useCartStore } from "@/store/cart";
import { useLocale } from "@/lib/i18n";
import { D } from "@/lib/dictionary";
import { localizeBundle } from "@/lib/locale";
import { SITE_CONFIG } from "@/data/site";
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
  // Phones: the contents start folded behind a small arrow.
  const [openMobileSize, setOpenMobileSize] = useState<string | null>(null);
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
          bundle.freeDeliveryIncluded ||
          size.priceEgp >= SITE_CONFIG.freeShippingThresholdEgp,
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

          {/* Each size is one card: price, then the contents, then the add button.
              On phones the contents stay folded behind a small arrow until tapped. */}
          <div className={`mt-6 grid gap-3.5 ${bundle.sizes.length > 1 ? "md:grid-cols-2" : "grid-cols-1"}`}>
            {bundle.sizes.map((size, idx) => {
              const isSelected = idx === selectedIndex;
              const sizeTotalKg = getSizeTotalKg(size);
              const sizeSavings = computeBundleSavings(size);
              const qtyInCart = getSizeQtyInCart(size);
              const isJustAdded = justAddedKey === size.sizeLabelAr;
              const isOpen = openMobileSize === size.sizeLabelAr;

              return (
                <div
                  key={size.sizeLabelAr}
                  className={`flex flex-col rounded-card border p-4 transition-colors ${
                    isSelected ? "border-accent/70 bg-surface" : "border-border-hairline bg-surface"
                  }`}
                >
                  {/* 1. Price */}
                  <button
                    type="button"
                    onClick={() => setSelectedIndex(idx)}
                    aria-pressed={isSelected}
                    className={`flex w-full items-start justify-between gap-2 ${isEn ? "text-left" : "text-right"}`}
                  >
                    <div>
                      <p className="text-sm font-bold text-ink">
                        {isEn ? sizeLabelEn(size.sizeLabelAr) : size.sizeLabelAr}
                      </p>
                      <div className="mt-1 flex flex-wrap items-baseline gap-2">
                        <span className="tabular-price font-serif text-2xl font-bold text-ink">
                          {formatEGP(size.priceEgp, locale)}
                        </span>
                        {sizeSavings.hasMeaningfulSavings && (
                          <span className="tabular-price text-xs text-ink-muted line-through">
                            {formatEGP(sizeSavings.retailEstimateEgp, locale)}
                          </span>
                        )}
                      </div>
                      <p className="tabular-price mt-1 text-[11.5px] font-semibold text-ink-secondary">
                        {formatWeightKg(sizeTotalKg, locale)} · {size.items.length} {isEn ? "items" : "بنود"}
                      </p>
                    </div>
                    <span
                      className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full border ${
                        isSelected ? "border-accent bg-accent text-accent-foreground" : "border-border-hairline bg-canvas"
                      }`}
                    >
                      {isSelected && <Check className="h-3 w-3" />}
                    </span>
                  </button>

                  {/* 2. Contents — folded on phones behind the small arrow, always open on desktop */}
                  <button
                    type="button"
                    onClick={() => setOpenMobileSize(isOpen ? null : size.sizeLabelAr)}
                    aria-expanded={isOpen}
                    className="mt-3 flex items-center justify-between gap-2 rounded-lg border border-border-hairline bg-subtle/70 px-3 py-2 text-[11.5px] font-semibold text-ink md:hidden"
                  >
                    <span>
                      {isOpen
                        ? isEn ? "Hide the contents" : "اخفي المحتويات"
                        : isEn ? "Show the full box contents from here" : "اعرض محتويات البوكس كاملة من هنا"}
                    </span>
                    <ChevronDown className={`h-4 w-4 shrink-0 text-accent transition-transform ${isOpen ? "rotate-180" : ""}`} />
                  </button>

                  <div className={`${isOpen ? "block" : "hidden"} mt-2 md:block`}>
                    <div className="divide-y divide-border-hairline">
                      {size.items.map((item) => (
                        <div
                          key={`${size.sizeLabelAr}-${item.productNameAr}-${item.weightKg}`}
                          className="flex items-center justify-between gap-3 py-2"
                        >
                          <div className="min-w-0">
                            <p className="text-[13px] font-semibold text-ink">
                              {lineItemName(item.productNameAr, locale)}
                            </p>
                            <p className="mt-0.5 text-[11px] text-ink-muted">
                              {isEn ? cutDetailEn(item.cutDetailAr) : item.cutDetailAr}
                            </p>
                          </div>
                          <span className="tabular-price shrink-0 rounded-full border border-border-hairline bg-subtle px-2.5 py-0.5 text-[11px] font-bold text-ink">
                            {formatWeightKg(item.weightKg, locale)}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* 3. Add to cart */}
                  <div className="mt-auto pt-3">
                    {size.priceEgp >= SITE_CONFIG.freeShippingThresholdEgp && (
                      <p className="mb-2 inline-flex items-center gap-1.5 text-[11px] font-semibold text-ink-secondary">
                        <Truck className="h-3.5 w-3.5 text-accent" />
                        {isEn ? "Free chilled delivery" : "شحن مبرد مجاني"}
                      </p>
                    )}
                    <Button
                      type="button"
                      size="lg"
                      onClick={() => addSpecificSize(size, idx, true)}
                      className="w-full"
                    >
                      {isJustAdded ? (
                        <>
                          <Check className="h-4 w-4" />
                          <span>{isEn ? "Added to cart ✓" : "تمت الإضافة للسلة ✓"}</span>
                        </>
                      ) : (
                        <>
                          <ShoppingBag className="h-4 w-4" />
                          <span className="tabular-price">
                            {qtyInCart > 0
                              ? isEn ? `In cart (${qtyInCart}) · add another` : `في السلة (${qtyInCart}) · أضف آخر`
                              : isEn ? "Add to cart" : "أضف للسلة"}
                          </span>
                        </>
                      )}
                    </Button>
                  </div>
                </div>
              );
            })}
          </div>

          <p className="mt-3 text-center text-[11px] leading-relaxed text-ink-muted">
            {isEn
              ? "Pay on delivery, or by InstaPay / e-wallet."
              : "الدفع عند الاستلام، أو إنستا باي / محفظة إلكترونية."}
          </p>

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

      {/* Internal links: funnel link equity to the hub pages that carry the money keywords (SEO) */}
      <section className="mt-12 rounded-card border border-border-hairline bg-surface p-6 sm:p-7">
        <p className="text-xs font-semibold text-accent">
          {isEn ? "Keep shopping" : "كمّل تسوّق"}
        </p>
        <p className="mt-2 text-sm leading-relaxed text-ink-secondary">
          {isEn ? (
            <>
              Compare{" "}
              <Link
                href={`${base}/bundles`}
                className="font-semibold text-ink underline decoration-border-hairline underline-offset-4 hover:text-accent"
              >
                every saving box
              </Link>{" "}
              side by side, or pick{" "}
              <Link
                href={`${base}/shop`}
                className="font-semibold text-ink underline decoration-border-hairline underline-offset-4 hover:text-accent"
              >
                individual baladi cuts
              </Link>{" "}
              — and factories and companies can order through{" "}
              <Link
                href={`${base}/wholesale`}
                className="font-semibold text-ink underline decoration-border-hairline underline-offset-4 hover:text-accent"
              >
                wholesale
              </Link>
              .
            </>
          ) : (
            <>
              قارن بين{" "}
              <Link
                href={`${base}/bundles`}
                className="font-semibold text-ink underline decoration-border-hairline underline-offset-4 hover:text-accent"
              >
                كل بوكسات التوفير
              </Link>{" "}
              أو اختر{" "}
              <Link
                href={`${base}/shop`}
                className="font-semibold text-ink underline decoration-border-hairline underline-offset-4 hover:text-accent"
              >
                قطعيات لحوم بلدي بالتفصيل
              </Link>{" "}
              — والمصانع والشركات يقدروا يطلبوا عبر{" "}
              <Link
                href={`${base}/wholesale`}
                className="font-semibold text-ink underline decoration-border-hairline underline-offset-4 hover:text-accent"
              >
                صفحة الجملة
              </Link>
              .
            </>
          )}
        </p>
      </section>
    </div>
  );
}
