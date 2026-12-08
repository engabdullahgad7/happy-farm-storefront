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
                {isEn ? "1. Pick a size to see its exact contents" : "1. اختر المقاس تشوف مكوناته بالظبط"}
              </p>
            </div>

            <div
              className={`mt-3 grid gap-3.5 ${
                bundle.sizes.length > 1 ? "sm:grid-cols-2" : "grid-cols-1"
              }`}
            >
              {bundle.sizes.map((size, idx) => {
                const isSelected = idx === selectedIndex;
                const sizeTotalKg = getSizeTotalKg(size);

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

                      <p className="mt-1.5 line-clamp-2 text-[11.5px] leading-relaxed text-ink-muted">
                        {isEn
                          ? BUNDLE_SERVINGS_NOTE_EN[size.servingsNoteAr] ??
                            size.servingsNoteAr
                          : size.servingsNoteAr}
                      </p>
                    </div>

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
                  {isEn ? "2. Contents of" : "2. محتويات"} ({activeSize.sizeLabelAr})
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
            <p className="mt-1.5 text-xs text-ink-muted">
              {isEn
                ? "Pay on delivery — no prepayment — or via InstaPay / e-wallet."
                : "الدفع متاح عند الاستلام بدون دفع مسبق، أو عبر إنستا باي / المحفظة الإلكترونية."}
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
