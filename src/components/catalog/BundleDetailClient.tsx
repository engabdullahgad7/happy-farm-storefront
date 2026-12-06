"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Check, PackageCheck, Plus, ShoppingBag, Truck } from "lucide-react";
import type { Bundle, BundleSizeOption } from "@/types/store";
import { buildWhatsAppUrl, formatEGP, formatWeightKg } from "@/lib/format";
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
import { CairoCutoffBadge } from "@/components/ui/CairoCutoffBadge";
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

  const orderMessage = [
    isEn
      ? "Hello Happy Farm team,"
      : "مرحباً فريق المزرعة السعيدة (HAPPY FARM)،",
    isEn ? `I'd like to order: *${bundle.nameAr}*` : `أرغب في طلب: *${bundle.nameAr}*`,
    isEn
      ? `Selected size: *${sizeLabelEn(activeSize.sizeLabelAr)}* (${formatEGP(activeSize.priceEgp, locale)})`
      : `المقاس المختار: *${activeSize.sizeLabelAr}* (${formatEGP(activeSize.priceEgp, locale)})`,
    isEn
      ? "Please confirm the chilled delivery window and cutting details."
      : "برجاء تأكيد العنوان وتفاصيل التقطيع.",
  ].join("\n");

  const waUrl = buildWhatsAppUrl(orderMessage);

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

          <div className="hidden rounded-card border border-border-hairline bg-surface p-5 lg:block">
            <p className="text-xs font-semibold text-accent">
              {isEn ? "Why customers choose it" : "لماذا يختاره عملاؤنا؟"}
            </p>
            <ul className="mt-3 space-y-2.5">
              {bundle.highlightsAr.map((point) => (
                <li
                  key={point}
                  className="flex items-start gap-2.5 text-xs leading-relaxed text-ink-secondary"
                >
                  <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-accent" />
                  <span>{point}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>

        {/* Decision Column: Step 1 Tier Cards (with inline Add-to-Cart!) -> Step 2 Exact Contents -> Step 3 Final Price Card */}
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

          {/* STEP 1: Interactive Tier Choice Cards — EACH with its own direct Add-to-Cart button */}
          <div className="mt-6">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-xs font-bold text-ink">
                {isEn ? "1. Pick a size to preview its contents, or add it straight to the cart" : "1. اختر مقاس الباقة لمعاينة مكوناتها أو أضفه مباشرة للسلة"}
              </p>
              {bundle.sizes.length > 1 && (
                <span className="text-[11px] text-ink-muted">
                  {isEn ? "Tap a size to preview its contents below" : "اضغط على المقاس لعرض محتوياته أدناه"}
                </span>
              )}
            </div>

            <div
              className={`mt-3 grid gap-3.5 ${
                bundle.sizes.length > 1 ? "sm:grid-cols-2" : "grid-cols-1"
              }`}
            >
              {bundle.sizes.map((size, idx) => {
                const isSelected = idx === selectedIndex;
                const sizeTotalKg = getSizeTotalKg(size);
                const qtyInCart = getSizeQtyInCart(size);
                const isJustAdded = justAddedKey === size.sizeLabelAr;

                return (
                  <div
                    key={size.sizeLabelAr}
                    role="button"
                    tabIndex={0}
                    onClick={() => setSelectedIndex(idx)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" || e.key === " ") {
                        e.preventDefault();
                        setSelectedIndex(idx);
                      }
                    }}
                    aria-pressed={isSelected}
                    className={`relative flex cursor-pointer flex-col justify-between rounded-2xl border p-4 ${isEn ? "text-left" : "text-right"} transition-all ${
                      isSelected
                        ? "border-accent bg-accent/10 shadow-sm ring-1 ring-accent/40"
                        : "border-border-hairline bg-surface hover:border-ink/40"
                    }`}
                  >
                    <div>
                      <div className="flex w-full items-center justify-between gap-2">
                        <span className="text-sm font-bold text-ink">
                          {isEn ? sizeLabelEn(size.sizeLabelAr) : size.sizeLabelAr}
                        </span>
                        <span
                          className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full border ${
                            isSelected
                              ? "border-accent bg-accent text-accent-foreground"
                              : "border-border-hairline bg-canvas"
                          }`}
                        >
                          {isSelected && <Check className="h-3 w-3" />}
                        </span>
                      </div>

                      <div className="mt-2 flex w-full flex-wrap items-baseline justify-between gap-2">
                        <div className="flex items-baseline gap-2">
                          <span className="tabular-price font-serif text-xl font-bold text-ink">
                            {formatEGP(size.priceEgp, locale)}
                          </span>
                          {computeBundleSavings(size).hasMeaningfulSavings && (
                            <span className="tabular-price text-xs text-ink-muted line-through">
                              {formatEGP(
                                computeBundleSavings(size).retailEstimateEgp,
                                locale
                              )}
                            </span>
                          )}
                        </div>
                        <span className="tabular-price rounded-full bg-subtle px-2.5 py-0.5 text-[11px] font-semibold text-ink-secondary">
                          {isEn ? "Total" : "إجمالي"} {formatWeightKg(sizeTotalKg, locale)} ·{" "}
                          {size.items.length} {isEn ? "items" : "بنود"}
                        </span>
                      </div>

                      {computeBundleSavings(size).hasMeaningfulSavings && (
                        <p className="mt-1.5 inline-flex items-center rounded-full bg-emerald-600/10 px-2.5 py-0.5 text-[11px] font-bold text-emerald-700 dark:text-emerald-400">
                          {isEn ? "Save" : "وفّر"}{" "}
                          {formatEGP(computeBundleSavings(size).savingsEgp, locale)}{" "}
                          {isEn ? "vs. retail" : "عن القطاعي"}
                        </p>
                      )}

                      <p className="mt-1.5 line-clamp-2 text-[11.5px] leading-relaxed text-ink-muted">
                        {isEn
                          ? BUNDLE_SERVINGS_NOTE_EN[size.servingsNoteAr] ??
                            size.servingsNoteAr
                          : size.servingsNoteAr}
                      </p>
                    </div>

                    {/* Direct Inline Add-to-Cart Button on EVERY Choice Card */}
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        addSpecificSize(size, idx, false);
                      }}
                      className={`mt-3.5 inline-flex min-h-[40px] w-full items-center justify-center gap-1.5 rounded-full px-3.5 text-xs font-bold transition-all active:scale-[0.98] ${
                        isJustAdded
                          ? "bg-emerald-600 text-white shadow-sm"
                          : qtyInCart > 0
                            ? "border border-accent bg-accent/20 text-ink hover:bg-accent hover:text-accent-foreground"
                            : "bg-accent text-accent-foreground shadow-sm hover:brightness-95"
                      }`}
                    >
                      {isJustAdded ? (
                        <>
                          <Check className="h-3.5 w-3.5" />
                          <span>{isEn ? "Added to cart ✓" : "تمت الإضافة للسلة ✓"}</span>
                        </>
                      ) : qtyInCart > 0 ? (
                        <>
                          <Check className="h-3.5 w-3.5 text-accent" />
                          <span className="tabular-price">
                            {isEn ? `In cart (${qtyInCart}) · add another +` : `في السلة (${qtyInCart}) · أضف آخر +`}
                          </span>
                        </>
                      ) : (
                        <>
                          <Plus className="h-3.5 w-3.5" />
                          <span>{isEn ? "Add this size to cart" : "أضف هذا المقاس للسلة"}</span>
                        </>
                      )}
                    </button>
                  </div>
                );
              })}
            </div>
          </div>

          {/* STEP 2: Full Itemized Contents Breakdown IMMEDIATELY BEFORE the Final Price Card */}
          <div className="mt-6 overflow-hidden rounded-card border border-border-hairline bg-surface">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border-hairline bg-subtle/70 px-4 py-3.5 sm:px-5">
              <div className="flex items-center gap-2">
                <PackageCheck className="h-4 w-4 text-accent" />
                <h2 className="text-sm font-bold text-ink">
                  {isEn ? "2. Full contents of the" : "2. تفاصيل محتويات مقاس"} ({activeSize.sizeLabelAr})
                </h2>
              </div>
              <span className="tabular-price rounded-full border border-accent/40 bg-accent/15 px-3 py-0.5 text-xs font-bold text-ink">
                {isEn ? "Total weight" : "إجمالي الوزن"}: {formatWeightKg(actualItemsTotalKg, locale)}
              </span>
            </div>

            <div className="divide-y divide-border-hairline">
              {activeSize.items.map((item) => (
                <div
                  key={`${activeSize.sizeLabelAr}-${item.productNameAr}-${item.weightKg}`}
                  className="flex items-center justify-between gap-3 px-4 py-3 sm:px-5"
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
          </div>

          {/* STEP 3: Final Total Price Summary & Payment Assurance Card */}
          <div className="mt-6 rounded-card border border-accent/35 bg-subtle/60 p-5">
            <div className="flex flex-wrap items-baseline justify-between gap-3">
              <div>
                <p className="text-xs font-medium text-ink-muted">
                  {isEn ? "Total box price" : "السعر الإجمالي للباقة"} ({activeSize.sizeLabelAr})
                </p>
                <div className="mt-1 flex flex-wrap items-baseline gap-2.5">
                  <p className="tabular-price font-serif text-3xl font-bold text-ink">
                    {formatEGP(activeSize.priceEgp, locale)}
                  </p>
                  {activeSavings.hasMeaningfulSavings && (
                    <>
                      <span className="tabular-price text-sm text-ink-muted line-through">
                        {formatEGP(activeSavings.retailEstimateEgp, locale)}
                      </span>
                      <span className="tabular-price rounded-full bg-emerald-600/15 px-2.5 py-0.5 text-xs font-bold text-emerald-700 dark:text-emerald-400">
                        {isEn ? "You saved" : "وفّرت"}{" "}
                        {formatEGP(activeSavings.savingsEgp, locale)}{" "}
                        {isEn ? "vs. retail" : "عن القطاعي"}
                      </span>
                    </>
                  )}
                </div>
              </div>
              {activeSize.priceEgp >= 2000 && (
                <span className="inline-flex items-center gap-1.5 rounded-full border border-accent/40 bg-surface px-3 py-1 text-xs font-semibold text-ink">
                  <Truck className="h-3.5 w-3.5 text-accent" />
                  {isEn ? "Free chilled delivery" : "شحن مبرد مجاني"}
                </span>
              )}
            </div>
            <p className="mt-2 text-xs font-medium text-ink-secondary">
              {isEn
                ? BUNDLE_SERVINGS_NOTE_EN[activeSize.servingsNoteAr] ??
                  activeSize.servingsNoteAr
                : activeSize.servingsNoteAr}
            </p>
            <p className="mt-1.5 text-xs text-ink-muted">
              {isEn
                ? "Pay on delivery after inspecting your order — no prepayment — or via InstaPay / e-wallet."
                : "الدفع متاح عند الاستلام بعد المعاينة بدون دفع مسبق، أو عبر إنستا باي / المحفظة الإلكترونية."}
            </p>

            <div className="mt-3.5">
              <CairoCutoffBadge className="w-full" />
            </div>

            <div className="mt-5 flex flex-col gap-2.5 sm:flex-row">
              <Button
                type="button"
                size="lg"
                onClick={() => addSpecificSize(activeSize, selectedIndex, true)}
                className="flex-1"
              >
                <ShoppingBag className="h-4 w-4" />
                <span>{isEn ? "Add the box and view your order" : "أضف البوكس إلى السلة واعرض الطلب"}</span>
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
      </div>

      {/* Side-by-Side All-Tiers Comparison — ALSO with direct Add-to-Cart per tier */}
      {bundle.sizes.length > 1 && (
        <section className="mt-14 border-t border-border-hairline pt-12">
          <div className="mb-6">
            <p className="text-xs font-semibold tracking-wider text-accent">
              {isEn ? "Quick size comparison" : "مقارنة سريعة بين المقاسات"}
            </p>
            <h2 className="mt-1 font-serif text-2xl font-bold text-ink sm:text-3xl">
              {isEn ? `Every size of ${bundle.nameAr}, side by side` : `قارن تفاصيل جميع أسعار ${bundle.nameAr}`}
            </h2>
          </div>

          <div className="grid gap-5 md:grid-cols-2">
            {bundle.sizes.map((size, idx) => {
              const isSelected = idx === selectedIndex;
              const sizeTotalKg = getSizeTotalKg(size);
              const qtyInCart = getSizeQtyInCart(size);
              const isJustAdded = justAddedKey === size.sizeLabelAr;

              return (
                <div
                  key={`compare-${size.sizeLabelAr}`}
                  className={`flex flex-col rounded-card border p-6 transition-colors ${
                    isSelected
                      ? "border-accent bg-surface ring-1 ring-accent/30"
                      : "border-border-hairline bg-surface"
                  }`}
                >
                  <div className="flex items-start justify-between gap-3 border-b border-border-hairline pb-4">
                    <div>
                      <p className="text-base font-bold text-ink">
                        {isEn ? sizeLabelEn(size.sizeLabelAr) : size.sizeLabelAr}
                      </p>
                      <p className="mt-1 text-xs text-ink-muted">
                        {isEn ? "Total" : "إجمالي"} {formatWeightKg(sizeTotalKg, locale)} ·{" "}
                        {isEn
                          ? BUNDLE_SERVINGS_NOTE_EN[size.servingsNoteAr] ??
                            size.servingsNoteAr
                          : size.servingsNoteAr}
                      </p>
                    </div>
                    <p className="tabular-price shrink-0 font-serif text-2xl font-bold text-ink">
                      {formatEGP(size.priceEgp, locale)}
                    </p>
                  </div>

                  <ul className="mt-4 flex-1 space-y-2.5">
                    {size.items.map((item) => (
                      <li
                        key={`cmp-${size.sizeLabelAr}-${item.productNameAr}`}
                        className="flex items-center justify-between gap-2 text-xs sm:text-sm"
                      >
                        <span className="text-ink-secondary">
                          <strong className="font-semibold text-ink">
                            {lineItemName(item.productNameAr, locale)}
                          </strong>{" "}
                          <span className="text-ink-muted">
                            ({isEn ? cutDetailEn(item.cutDetailAr) : item.cutDetailAr})
                          </span>
                        </span>
                        <span className="tabular-price shrink-0 font-semibold text-ink">
                          {formatWeightKg(item.weightKg, locale)}
                        </span>
                      </li>
                    ))}
                  </ul>

                  <div className="mt-5 flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => addSpecificSize(size, idx, false)}
                      className={`inline-flex min-h-[42px] flex-1 items-center justify-center gap-1.5 rounded-full px-4 text-xs font-bold transition-all active:scale-[0.98] ${
                        isJustAdded
                          ? "bg-emerald-600 text-white"
                          : "bg-accent text-accent-foreground hover:brightness-95"
                      }`}
                    >
                      {isJustAdded ? (
                        <>
                          <Check className="h-3.5 w-3.5" />
                          <span>{isEn ? "Added ✓" : "تمت الإضافة ✓"}</span>
                        </>
                      ) : qtyInCart > 0 ? (
                        <>
                          <Check className="h-3.5 w-3.5" />
                          <span className="tabular-price">
                            {isEn ? `In cart (${qtyInCart}) · + add another` : `في السلة (${qtyInCart}) · + أضف آخر`}
                          </span>
                        </>
                      ) : (
                        <>
                          <ShoppingBag className="h-3.5 w-3.5" />
                          <span>{t.shopAddToCart} ({formatEGP(size.priceEgp, locale)})</span>
                        </>
                      )}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* Who It's For + Highlights */}
      <section className="mt-12 grid gap-6 md:grid-cols-2">
        <div className="rounded-card border border-border-hairline bg-surface p-6 sm:p-7">
          <p className="text-xs font-semibold text-accent">{t.bdWhoFor}</p>
          <p className="mt-3 text-sm leading-relaxed text-ink-secondary">
            {bundle.whoIsItForAr}
          </p>
        </div>

        <div className="rounded-card border border-border-hairline bg-surface p-6 sm:p-7">
          <p className="text-xs font-semibold text-accent">
            {isEn ? "Preparation & packaging" : "مميزات التجهيز والتغليف"}
          </p>
          <ul className="mt-3 space-y-2.5">
            {bundle.highlightsAr.map((point) => (
              <li
                key={point}
                className="flex items-start gap-2.5 text-sm text-ink-secondary"
              >
                <Check className="mt-1 h-4 w-4 shrink-0 text-accent" />
                <span>{point}</span>
              </li>
            ))}
          </ul>
        </div>
      </section>
    </div>
  );
}
