"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  ChevronDown,
  Minus,
  Plus,
  ShoppingBag,
  Trash2,
  Truck,
  X,
} from "lucide-react";
import { computeCartSummary, useCartStore } from "@/store/cart";
import { formatEGP, formatWeightKg } from "@/lib/format";
import { resolveMediaSrc } from "@/lib/media";
import { getSmartRecommendations } from "@/lib/recommendations";
import { PRODUCTS } from "@/data/products";
import { BUNDLES } from "@/data/bundles";
import { Button } from "@/components/ui/Button";
import { ReorderLastOrderCard } from "@/components/cart/ReorderLastOrderCard";
import { useLocale } from "@/lib/i18n";
import { D } from "@/lib/dictionary";

const IMAGE_LOOKUP = new Map<string, string | null>([
  ...PRODUCTS.map((p) => [p.id, resolveMediaSrc(p.imagePath)] as const),
  ...BUNDLES.map((b) => [b.id, resolveMediaSrc(b.imagePath)] as const),
]);

/**
 * One job per surface: the cart lists what the customer put in it and takes
 * them to checkout. Cross-sell lives in a collapsed block at the very bottom
 * so it never sits between the items and the total.
 */
export function CartDrawer() {
  const locale = useLocale();
  const isEn = locale === "en";
  const t = isEn ? D.en : D.ar;
  const [mounted, setMounted] = useState(false);
  const [showSuggestions, setShowSuggestions] = useState(false);
  const items = useCartStore((s) => s.items);
  const isDrawerOpen = useCartStore((s) => s.isDrawerOpen);
  const closeDrawer = useCartStore((s) => s.closeDrawer);
  const updateQuantity = useCartStore((s) => s.updateQuantity);
  const updateWeight = useCartStore((s) => s.updateWeight);
  const removeItem = useCartStore((s) => s.removeItem);
  const addItem = useCartStore((s) => s.addItem);

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    if (!isDrawerOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") closeDrawer();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [isDrawerOpen, closeDrawer]);

  // Suggestions are a collapsed opt-in, so never leave them expanded from a
  // previous session inside the same visit.
  useEffect(() => {
    if (!isDrawerOpen) setShowSuggestions(false);
  }, [isDrawerOpen]);

  if (!mounted || !isDrawerOpen) return null;

  const summary = computeCartSummary(items);
  const suggestionCount = getSmartRecommendations(
    items,
    summary.remainingForFreeShippingEgp,
    3
  ).length;
  const smartRecs = showSuggestions
    ? getSmartRecommendations(items, summary.remainingForFreeShippingEgp, 3)
    : [];

  const itemsLabel = isEn
    ? `${summary.itemCount} item${summary.itemCount === 1 ? "" : "s"} in your cart`
    : `${summary.itemCount} صنف في سلتك`;

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end"
      role="dialog"
      aria-modal="true"
      aria-label={t.cartTitle}
    >
      {/* Backdrop */}
      <button
        type="button"
        aria-label={t.close}
        onClick={closeDrawer}
        className="fixed inset-0 bg-black/55 backdrop-blur-[2px] transition-opacity"
      />

      {/* Drawer Panel */}
      <aside className="relative z-10 flex h-full w-full max-w-md flex-col border-s border-border-hairline bg-canvas shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-border-hairline px-5 py-4">
          <div className="flex items-center gap-2.5">
            <ShoppingBag className="h-5 w-5 text-accent" />
            <div>
              <h2 className="font-serif text-xl font-bold text-ink">
                {t.cartTitle}
              </h2>
              <p className="text-xs text-ink-muted">
                {summary.itemCount === 0 ? t.cartEmpty : itemsLabel}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={closeDrawer}
            aria-label={t.close}
            className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-border-hairline bg-surface text-ink hover:border-ink/40"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Free-delivery progress: one line, one number, no gamification */}
        {items.length > 0 && (
          <div className="border-b border-border-hairline bg-subtle/70 px-5 py-3">
            <div className="flex items-center gap-2 text-[11.5px] font-semibold text-ink">
              <Truck className="h-3.5 w-3.5 shrink-0 text-accent" />
              <span>
                {summary.qualifiesFreeShipping
                  ? isEn
                    ? "Free chilled delivery unlocked"
                    : "شحن مبرد مجاني — تم"
                  : isEn
                    ? `${formatEGP(summary.remainingForFreeShippingEgp, locale)} left for free delivery`
                    : `باقي ${formatEGP(summary.remainingForFreeShippingEgp, locale)} لشحن مبرد مجاني`}
              </span>
            </div>
            <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-border-hairline">
              <div
                className="h-full rounded-full bg-accent transition-all duration-500"
                style={{ width: `${summary.freeShippingProgressPct}%` }}
              />
            </div>
          </div>
        )}

        {/* Body: items only */}
        <div className="flex-1 overflow-y-auto px-5 py-4">
          {items.length === 0 ? (
            <div className="flex h-full flex-col items-center justify-center py-12 text-center">
              <div className="flex h-14 w-14 items-center justify-center rounded-full border border-border-hairline bg-subtle text-ink-muted">
                <ShoppingBag className="h-6 w-6" />
              </div>
              <h3 className="mt-4 font-serif text-xl font-bold text-ink">
                {isEn ? "Your cart is waiting" : "سلتك بانتظار اختياراتك"}
              </h3>
              <p className="mt-2 max-w-xs text-xs leading-relaxed text-ink-secondary">
                {isEn
                  ? "Start with a curated family box, or build your own order cut by cut from our 38-item menu."
                  : "ابدأ بأحد البوكسات المنسّقة للأسرة، أو كوّن طلبك من المنيو الرئيسي (38 صنفاً طازجاً)."}
              </p>
              <div className="mt-5 w-full max-w-xs">
                <ReorderLastOrderCard />
              </div>

              <div className="mt-5 flex flex-wrap justify-center gap-2.5">
                <Button href={isEn ? "/en/bundles" : "/bundles"} size="sm" onClick={closeDrawer}>
                  {isEn ? "Browse the boxes" : "تصفّح البوكسات الموفّرة"}
                </Button>
                <Button
                  href={isEn ? "/en/shop" : "/shop"}
                  variant="outline"
                  size="sm"
                  onClick={closeDrawer}
                >
                  {isEn ? "Main menu" : "المنيو الرئيسي"}
                </Button>
              </div>
            </div>
          ) : (
            <div className="space-y-2.5">
              {items.map((item) => {
                const thumb = IMAGE_LOOKUP.get(item.refId) ?? null;
                return (
                  <div
                    key={item.uid}
                    className="rounded-2xl border border-border-hairline bg-surface p-3"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex min-w-0 items-start gap-3">
                        <div className="h-12 w-12 shrink-0 overflow-hidden rounded-xl border border-border-hairline bg-[#181411]">
                          {thumb ? (
                            <img
                              src={thumb}
                              alt={item.nameAr}
                              className="h-full w-full object-cover"
                            />
                          ) : (
                            <div className="flex h-full w-full items-center justify-center p-2">
                              <img
                                src="/images/brand/happy-farm-logo-dark.png"
                                alt=""
                                aria-hidden="true"
                                className="h-6 w-auto opacity-65"
                              />
                            </div>
                          )}
                        </div>
                        <div className="min-w-0">
                          <Link
                            href={
                              item.kind === "bundle"
                                ? `/bundles/${item.slug}`
                                : `/shop/${item.slug}`
                            }
                            onClick={closeDrawer}
                            className="block truncate text-sm font-bold text-ink hover:text-accent"
                          >
                            {item.nameAr}
                          </Link>
                          <p className="mt-0.5 truncate text-[11px] text-ink-muted">
                            {item.variantSummaryAr}
                          </p>
                          {item.butcherNote && (
                            <p className="mt-0.5 truncate text-[11px] text-ink-secondary">
                              ملاحظة: {item.butcherNote}
                            </p>
                          )}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => removeItem(item.uid)}
                        aria-label={`حذف ${item.nameAr}`}
                        className="rounded-full p-1.5 text-ink-muted transition-colors hover:bg-subtle hover:text-oxblood"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>

                    {/* Per-kg cut: the pack weight is editable right here, and changing
                        it updates this same line instead of adding a second one. */}
                    {typeof item.weightKg === "number" && (
                      <div className="mt-2 flex items-center justify-between gap-2 rounded-xl border border-border-hairline bg-subtle/60 px-2 py-1.5">
                        <span className="text-[10.5px] font-semibold text-ink-muted">
                          {isEn ? "Pack weight" : "وزن العبوة"}
                        </span>
                        <div className="inline-flex items-center gap-0.5" aria-label={isEn ? "Change weight" : "تغيير الوزن"}>
                          <button
                            type="button"
                            onClick={() => {
                              const next = Math.max(0.5, (item.weightKg ?? 1) - 0.5);
                              const cut = item.variantSummaryAr.split(" • ")[1];
                              updateWeight(
                                item.uid,
                                next,
                                isEn ? `${formatWeightKg(next, locale)}` : `${formatWeightKg(next, locale)}${cut ? ` • ${cut}` : ""}`,
                              );
                            }}
                            aria-label={isEn ? "Reduce weight" : "تقليل الوزن"}
                            disabled={(item.weightKg ?? 1) <= 0.5}
                            className="inline-flex h-7 w-7 items-center justify-center rounded-full border border-border-hairline bg-surface text-ink hover:border-accent/60 disabled:opacity-40"
                          >
                            <Minus className="h-3 w-3" />
                          </button>
                          <span className="tabular-price min-w-[42px] text-center text-[11.5px] font-bold text-ink">
                            {formatWeightKg(item.weightKg ?? 1, locale)}
                          </span>
                          <button
                            type="button"
                            onClick={() => {
                              const next = Math.min(5, (item.weightKg ?? 1) + 0.5);
                              const cut = item.variantSummaryAr.split(" • ")[1];
                              updateWeight(
                                item.uid,
                                next,
                                isEn ? `${formatWeightKg(next, locale)}` : `${formatWeightKg(next, locale)}${cut ? ` • ${cut}` : ""}`,
                              );
                            }}
                            aria-label={isEn ? "Increase weight" : "زيادة الوزن"}
                            disabled={(item.weightKg ?? 1) >= 5}
                            className="inline-flex h-7 w-7 items-center justify-center rounded-full border border-border-hairline bg-surface text-ink hover:border-accent/60 disabled:opacity-40"
                          >
                            <Plus className="h-3 w-3" />
                          </button>
                        </div>
                      </div>
                    )}

                    <div className="mt-2.5 flex items-center justify-between">
                      <div className="inline-flex items-center rounded-full border border-border-hairline bg-subtle p-0.5">
                        <button
                          type="button"
                          onClick={() => updateQuantity(item.uid, item.quantity - 1)}
                          aria-label={isEn ? "Decrease quantity" : "تقليل الكمية"}
                          className="inline-flex h-7 w-7 items-center justify-center rounded-full text-ink hover:bg-surface"
                        >
                          <Minus className="h-3.5 w-3.5" />
                        </button>
                        <span className="tabular-price min-w-[24px] text-center text-xs font-bold text-ink">
                          {item.quantity}
                        </span>
                        <button
                          type="button"
                          onClick={() => updateQuantity(item.uid, item.quantity + 1)}
                          aria-label={isEn ? "Increase quantity" : "زيادة الكمية"}
                          className="inline-flex h-7 w-7 items-center justify-center rounded-full text-ink hover:bg-surface"
                        >
                          <Plus className="h-3.5 w-3.5" />
                        </button>
                      </div>

                      <p className="tabular-price text-sm font-bold text-ink">
                        {item.unitPriceEgp !== null
                          ? formatEGP(item.unitPriceEgp * item.quantity, locale)
                          : isEn
                            ? "Today's price"
                            : "بسعر اليوم"}
                      </p>
                    </div>
                  </div>
                );
              })}

              {/* Optional cross-sell: collapsed, at the very bottom, never in the way */}
              {suggestionCount > 0 && (
                <div className="pt-1">
                  <button
                    type="button"
                    onClick={() => setShowSuggestions((prev) => !prev)}
                    aria-expanded={showSuggestions}
                    aria-controls="cart-suggestions"
                    className="flex w-full items-center justify-between gap-2 rounded-xl px-1 py-2 text-[11.5px] font-semibold text-ink-secondary transition-colors hover:text-ink"
                  >
                    <span>
                      {isEn
                        ? `Add something to go with it (${suggestionCount})`
                        : `تحب تضيف حاجة مع الطلب؟ (${suggestionCount})`}
                    </span>
                    <ChevronDown
                      className={`h-4 w-4 shrink-0 transition-transform ${showSuggestions ? "rotate-180" : ""}`}
                    />
                  </button>

                  {showSuggestions && (
                    <div id="cart-suggestions" className="mt-1.5 space-y-2">
                      {smartRecs.map((rec) => (
                        <div
                          key={rec.uid}
                          className="flex items-center justify-between gap-2.5 rounded-xl border border-border-hairline bg-surface p-2.5"
                        >
                          <div className="flex min-w-0 items-center gap-2.5">
                            {rec.imageSrc && (
                              <img
                                src={rec.imageSrc}
                                alt={rec.product.nameAr}
                                className="h-10 w-10 shrink-0 rounded-lg object-cover"
                              />
                            )}
                            <div className="min-w-0">
                              <p className="truncate text-xs font-bold text-ink">
                                {rec.product.nameAr}
                              </p>
                              <p className="tabular-price text-[11px] text-ink-secondary">
                                {rec.unitPriceEgp !== null
                                  ? formatEGP(rec.unitPriceEgp, locale)
                                  : isEn
                                    ? "Today's price"
                                    : "بسعر اليوم"}
                              </p>
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={() =>
                              addItem(
                                {
                                  uid: rec.uid,
                                  kind: "product",
                                  refId: rec.product.id,
                                  slug: rec.product.slug,
                                  nameAr: rec.product.nameAr,
                                  variantSummaryAr: rec.variantSummaryAr,
                                  unitPriceEgp: rec.unitPriceEgp,
                                  isMarketRate:
                                    rec.product.pricingMode === "daily_market_rate",
                                },
                                1
                              )
                            }
                            className="inline-flex h-8 shrink-0 items-center gap-1 rounded-full bg-accent px-3 text-[11px] font-bold text-accent-foreground transition-transform hover:opacity-95 active:scale-95"
                          >
                            <Plus className="h-3.5 w-3.5" />
                            <span>{t.cartAdd}</span>
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Footer Totals & Checkout CTA */}
        {items.length > 0 && (
          <div className="border-t border-border-hairline bg-surface px-5 py-4">
            <div className="flex items-center justify-between">
              <span className="text-sm text-ink-secondary">{t.cartSubtotal}</span>
              <span className="tabular-price font-serif text-xl font-bold text-ink">
                {formatEGP(summary.subtotalEgp, locale)}
              </span>
            </div>
            <p className="mt-0.5 text-[10.5px] text-ink-muted">
              {isEn
                ? "Delivery is calculated on the next step · Cash on delivery available"
                : "الشحن يُحسب في الخطوة التالية · الدفع عند الاستلام متاح"}
            </p>
            {summary.hasMarketRateItems && (
              <p className="mt-0.5 text-[10.5px] text-ink-muted">
                {isEn
                  ? "* Includes poultry at the daily market rate — confirmed before packing."
                  : "* يشمل دواجن بسعر البورصة اليومي — نؤكده قبل التجهيز."}
              </p>
            )}

            <div className="mt-3 flex flex-col gap-1.5">
              <Button
                href={isEn ? "/en/checkout" : "/checkout"}
                size="lg"
                className="w-full"
                onClick={closeDrawer}
              >
                {isEn ? "Checkout" : "إتمام الطلب"}
              </Button>
              <button
                type="button"
                onClick={closeDrawer}
                className="py-1 text-center text-xs font-medium text-ink-secondary hover:text-ink"
              >
                {isEn ? "← Keep shopping" : "متابعة التسوّق ←"}
              </button>
            </div>
          </div>
        )}
      </aside>
    </div>
  );
}
