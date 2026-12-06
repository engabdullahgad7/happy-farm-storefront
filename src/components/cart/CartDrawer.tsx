"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  Check,
  Gift,
  Minus,
  Plus,
  ShoppingBag,
  Sparkles,
  Trash2,
  Truck,
  X,
} from "lucide-react";
import { computeCartSummary, useCartStore } from "@/store/cart";
import { formatEGP } from "@/lib/format";
import { resolveMediaSrc } from "@/lib/media";
import {
  computeRewardLadder,
  getMissingCategories,
  getSmartRecommendations,
} from "@/lib/recommendations";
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

export function CartDrawer() {
  const locale = useLocale();
  const isEn = locale === "en";
  const t = isEn ? D.en : D.ar;
  const [mounted, setMounted] = useState(false);
  const items = useCartStore((s) => s.items);
  const isDrawerOpen = useCartStore((s) => s.isDrawerOpen);
  const lastAddedNameAr = useCartStore((s) => s.lastAddedNameAr);
  const closeDrawer = useCartStore((s) => s.closeDrawer);
  const updateQuantity = useCartStore((s) => s.updateQuantity);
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

  if (!mounted || !isDrawerOpen) return null;

  const summary = computeCartSummary(items);
  const ladder = computeRewardLadder(
    summary.subtotalEgp,
    summary.hasFreeDeliveryBundle
  );
  const smartRecs = getSmartRecommendations(
    items,
    summary.remainingForFreeShippingEgp,
    3
  );
  const missingCategories = getMissingCategories(items, 4);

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
                {summary.itemCount === 0
                  ? t.cartEmpty
                  : isEn
                    ? `${summary.itemCount} fresh item${summary.itemCount === 1 ? "" : "s"} reserved from today's slaughter`
                    : `${summary.itemCount} صنف طازج محجوز من ذبيحة اليوم`}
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

        {/* 3-Tier Gamified VIP Reward Ladder */}
        {items.length > 0 && (
          <div className="border-b border-border-hairline bg-subtle/75 px-5 py-3.5">
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-start gap-2">
                {summary.qualifiesFreeShipping ? (
                  <Gift className="mt-0.5 h-4 w-4 shrink-0 text-accent" />
                ) : (
                  <Truck className="mt-0.5 h-4 w-4 shrink-0 text-accent" />
                )}
                <div>
                  <p className="text-xs font-bold leading-snug text-ink">
                    {ladder.headlineAr}
                  </p>
                  <p className="mt-0.5 text-[11px] leading-relaxed text-ink-secondary">
                    {ladder.sublineAr}
                  </p>
                </div>
              </div>
              <span className="tabular-price shrink-0 rounded-full bg-accent/15 px-2 py-0.5 text-[10.5px] font-bold text-accent">
                {ladder.overallPct}%
              </span>
            </div>

            {/* Progress Track */}
            <div className="mt-2.5 h-2 w-full overflow-hidden rounded-full bg-border-hairline">
              <div
                className="h-full rounded-full bg-gradient-to-l from-accent to-[#d9b86c] transition-all duration-500"
                style={{ width: `${ladder.overallPct}%` }}
              />
            </div>

            {/* 3 Milestone Pills */}
            <div className="mt-2.5 grid grid-cols-3 gap-1.5">
              {ladder.tiers.map((tier) => (
                <div
                  key={tier.thresholdEgp}
                  className={`flex items-center justify-center gap-1 rounded-full border px-2 py-1 text-[10px] font-semibold transition-colors ${
                    tier.unlocked
                      ? "border-accent/50 bg-accent/15 text-ink"
                      : "border-border-hairline bg-surface/70 text-ink-muted"
                  }`}
                >
                  {tier.unlocked && (
                    <Check className="h-3 w-3 shrink-0 text-accent" />
                  )}
                  <span className="truncate">{tier.shortLabelAr}</span>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Body */}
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
                  ? "Start with a curated family box, or build your own order cut by cut from our 38-item catalogue."
                  : "ابدأ بأحد البوكسات المنسّقة للأسرة، أو كوّن طلبك بالقطعية من كتالوجنا الفردي (38 صنفاً طازجاً)."}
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
                  {isEn ? "Individual cuts" : "القطعيات الفردية"}
                </Button>
              </div>
            </div>
          ) : (
            <div className="space-y-4">
              {/* Celebratory Confirmation Cue */}
              {lastAddedNameAr && (
                <div className="flex items-center gap-2 rounded-2xl border border-accent/35 bg-accent/10 px-3.5 py-2.5 text-xs">
                  <Sparkles className="h-4 w-4 shrink-0 text-accent" />
                  <p className="leading-snug text-ink">
                    {isEn ? "Great choice! Added " : "اختيار رائع! تمت إضافة "}
                    <span className="font-bold">{lastAddedNameAr}</span>
                    {isEn
                      ? " — see the smart pairings below to complete your order."
                      : " — شاهد الترشيحات الذكية بالأسفل لإكمال سفرتك."}
                  </p>
                </div>
              )}

              {/* Current Cart Items */}
              {items.map((item) => {
                const thumb = IMAGE_LOOKUP.get(item.refId) ?? null;
                return (
                  <div
                    key={item.uid}
                    className="rounded-[20px] border border-border-hairline bg-surface p-3.5"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-start gap-3">
                        <div className="h-14 w-14 shrink-0 overflow-hidden rounded-xl border border-border-hairline bg-[#181411]">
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
                                className="h-7 w-auto opacity-65"
                              />
                            </div>
                          )}
                        </div>
                        <div>
                          <span className="text-[10.5px] font-semibold text-accent">
                            {item.kind === "bundle" ? (isEn ? "Curated box" : "بوكس منسّق") : isEn ? "Individual cut" : "قطعية فردية"}
                          </span>
                          <Link
                            href={
                              item.kind === "bundle"
                                ? `/bundles/${item.slug}`
                                : `/shop/${item.slug}`
                            }
                            onClick={closeDrawer}
                            className="mt-0.5 block text-sm font-bold text-ink hover:text-accent"
                          >
                            {item.nameAr}
                          </Link>
                          <p className="mt-0.5 text-xs text-ink-muted">
                            {item.variantSummaryAr}
                          </p>
                          {item.butcherNote && (
                            <p className="mt-1 text-[11px] text-ink-secondary">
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

                    <div className="mt-3 flex items-center justify-between border-t border-border-hairline pt-2.5">
                      <div className="inline-flex items-center gap-1 rounded-full border border-border-hairline bg-subtle p-0.5">
                        <button
                          type="button"
                          onClick={() =>
                            updateQuantity(item.uid, item.quantity - 1)
                          }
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
                          onClick={() =>
                            updateQuantity(item.uid, item.quantity + 1)
                          }
                          aria-label={isEn ? "Increase quantity" : "زيادة الكمية"}
                          className="inline-flex h-7 w-7 items-center justify-center rounded-full text-ink hover:bg-surface"
                        >
                          <Plus className="h-3.5 w-3.5" />
                        </button>
                      </div>

                      <p className="tabular-price text-sm font-bold text-ink">
                        {item.unitPriceEgp !== null
                          ? formatEGP(item.unitPriceEgp * item.quantity)
                          : "بسعر اليوم"}
                      </p>
                    </div>
                  </div>
                );
              })}

              {/* Intelligent Dynamic Culinary Pairing Recommendations */}
              {smartRecs.length > 0 && (
                <div className="rounded-[22px] border border-accent/30 bg-subtle/60 p-4">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5">
                      <Sparkles className="h-4 w-4 text-accent" />
                      <p className="text-xs font-bold text-ink">
                        ترشيحات ذكية تكمّل اختيارك الآن
                      </p>
                    </div>
                    <span className="text-[10px] font-semibold text-accent">
                      إضافة بضغطة
                    </span>
                  </div>
                  <p className="mt-1 text-[11px] text-ink-secondary">
                    أكثر من 80% من عملاء المزرعة يضيفون هذه المختارات لتوفير
                    التوصيل وإكمال سفرة الأسبوع:
                  </p>

                  <div className="mt-3 space-y-2.5">
                    {smartRecs.map((rec) => (
                      <div
                        key={rec.uid}
                        className="flex items-center justify-between gap-2.5 rounded-2xl border border-border-hairline bg-surface p-2.5 transition-colors hover:border-accent/50"
                      >
                        <div className="flex min-w-0 items-center gap-2.5">
                          {rec.imageSrc && (
                            <img
                              src={rec.imageSrc}
                              alt={rec.product.nameAr}
                              className="h-14 w-14 shrink-0 rounded-xl object-cover"
                            />
                          )}
                          <div className="min-w-0">
                            <span className="inline-block rounded-full bg-accent/15 px-2 py-0.5 text-[9.5px] font-bold text-accent">
                              {rec.badgeAr}
                            </span>
                            <p className="mt-0.5 truncate text-xs font-bold text-ink">
                              {rec.product.nameAr}
                            </p>
                            <p className="line-clamp-1 text-[10.5px] text-ink-secondary">
                              {rec.reasonAr}
                            </p>
                            <p className="tabular-price mt-0.5 text-[11px] font-bold text-ink">
                              {rec.unitPriceEgp !== null
                                ? formatEGP(rec.unitPriceEgp, locale)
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
                                  rec.product.pricingMode ===
                                  "daily_market_rate",
                              },
                              1
                            )
                          }
                          className="inline-flex h-9 shrink-0 items-center gap-1 rounded-full bg-accent px-3 text-[11px] font-bold text-accent-foreground shadow-sm transition-transform active:scale-95 hover:opacity-95"
                        >
                          <Plus className="h-3.5 w-3.5" />
                          <span>{t.cartAdd}</span>
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Unexplored Departments Discovery Rail */}
              {missingCategories.length > 0 && (
                <div className="rounded-[20px] border border-border-hairline bg-surface/80 p-3.5">
                  <p className="text-[11px] font-bold text-ink">
                    {isEn ? "Haven't explored the rest of the farm yet?" : "لم تتصفّح باقي أقسام المزرعة بعد؟"}
                  </p>
                  <p className="mt-0.5 text-[10.5px] text-ink-muted">
                    {isEn
                      ? "Add everything your kitchen needs in one chilled delivery — no repeat delivery fees:"
                      : "أضف كل احتياج بيتك في توصيلة مبردة واحدة بدون مصاريف شحن متكررة:"}
                  </p>
                  <div className="mt-2.5 grid grid-cols-2 gap-2">
                    {missingCategories.map((cat) => (
                      <Link
                        key={cat.id}
                        href={isEn ? `/en${cat.href}` : cat.href}
                        onClick={closeDrawer}
                        className={`rounded-xl border border-border-hairline bg-subtle/60 px-3 py-2 ${isEn ? "text-left" : "text-right"} transition-colors hover:border-accent/60 hover:bg-subtle`}
                      >
                        <p className="truncate text-[11px] font-bold text-ink">
                          {cat.titleAr}
                        </p>
                        <p className="mt-0.5 truncate text-[10px] text-ink-muted">
                          {cat.pitchAr}
                        </p>
                      </Link>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Footer Totals & Checkout CTA */}
        {items.length > 0 && (
          <div className="border-t border-border-hairline bg-surface px-5 py-4">
            <div className="space-y-1 text-sm">
              <div className="flex items-center justify-between">
                <span className="text-ink-secondary">{t.cartSubtotal}</span>
                <span className="tabular-price font-serif text-xl font-bold text-ink">
                  {formatEGP(summary.subtotalEgp, locale)}
                </span>
              </div>
              <p className="text-[10.5px] text-ink-muted">
                {summary.qualifiesFreeShipping
                  ? isEn
                    ? "✓ Includes free chilled delivery — you saved up to EGP 95"
                    : "✓ يشمل التوصيل المبرد المجاني — وفّرت حتى 95 ج.م"
                  : isEn
                    ? "Today's carcass is packed in booking order · Cash on delivery available"
                    : "ذبيحة اليوم تُجهَّز حسب أولوية الحجز · الدفع عند الاستلام متاح"}
              </p>
              {summary.hasMarketRateItems && (
                <p className="text-[10.5px] text-ink-muted">
                  {isEn
                    ? "* Your order includes poultry at the daily market rate — we confirm the price before packing."
                    : "* يشمل طلبك دواجن بسعر البورصة اليومي — نؤكد سعرها قبل التجهيز."}
                </p>
              )}
            </div>

            <div className="mt-3.5 flex flex-col gap-2">
              <Button
                href={isEn ? "/en/checkout" : "/checkout"}
                size="lg"
                className="w-full"
                onClick={closeDrawer}
              >
                {isEn ? "Checkout & chilled delivery" : "إتمام الطلب والتوصيل المبرد"}
              </Button>
              <button
                type="button"
                onClick={closeDrawer}
                className="py-1 text-center text-xs font-medium text-ink-secondary hover:text-ink"
              >
                متابعة التسوّق وإضافة المزيد ←
              </button>
            </div>
          </div>
        )}
      </aside>
    </div>
  );
}
