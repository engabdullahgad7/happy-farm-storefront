"use client";

import { useEffect } from "react";
import { CheckCircle2, ShoppingBag, Truck, X } from "lucide-react";
import { computeCartSummary, useCartStore } from "@/store/cart";
import { formatEGP } from "@/lib/format";
import { useLocale } from "@/lib/i18n";
import { D } from "@/lib/dictionary";

/**
 * Interactive floating cart confirmation toast.
 * Triggers whenever the customer adds an item without opening the full drawer,
 * reinforcing immediate feedback, free-shipping progress, and 1-tap cart access.
 */
export function CartToast() {
  const locale = useLocale();
  const isEn = locale === "en";
  const t = isEn ? D.en : D.ar;
  const lastAdded = useCartStore((s) => s.lastAdded);
  const isDrawerOpen = useCartStore((s) => s.isDrawerOpen);
  const items = useCartStore((s) => s.items);
  const openDrawer = useCartStore((s) => s.openDrawer);
  const dismissToast = useCartStore((s) => s.dismissToast);

  useEffect(() => {
    if (!lastAdded) return;
    const timer = window.setTimeout(() => {
      dismissToast();
    }, 4500);
    return () => window.clearTimeout(timer);
  }, [lastAdded, dismissToast]);

  if (!lastAdded || isDrawerOpen) return null;

  const { itemCount, qualifiesFreeShipping, remainingForFreeShippingEgp } =
    computeCartSummary(items);

  return (
    <div
      role="status"
      aria-live="polite"
      className="animate-toast-in fixed left-3 right-3 top-[82px] z-50 mx-auto max-w-md sm:left-5 sm:right-auto sm:mx-0 sm:w-[375px]"
    >
      <div className="overflow-hidden rounded-2xl border border-accent/55 bg-canvas shadow-[0_18px_45px_rgba(0,0,0,0.22)] ring-1 ring-accent/20">
        <div className="flex items-start gap-3 p-3.5">
          <div className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-accent/15 text-accent">
            <CheckCircle2 className="h-5 w-5" />
          </div>

          <div className="min-w-0 flex-1">
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs font-bold text-accent">
                {isEn ? "Added to cart ✓" : "تمت الإضافة إلى السلة ✓"}
              </p>
              <button
                type="button"
                onClick={dismissToast}
                aria-label={isEn ? "Dismiss notification" : "إغلاق الإشعار"}
                className="inline-flex h-6 w-6 items-center justify-center rounded-full text-ink-muted transition-colors hover:bg-subtle hover:text-ink"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>

            <p className="mt-0.5 truncate text-sm font-bold text-ink">
              {lastAdded.nameAr}
            </p>
            <p className="truncate text-[11.5px] text-ink-muted">
              {lastAdded.variantSummaryAr}
              {lastAdded.priceEgp !== null && (
                <> · {formatEGP(lastAdded.priceEgp, locale)}</>
              )}
            </p>

            {/* Live Shipping Incentive + 1-Tap Open Cart */}
            <div className="mt-2.5 flex items-center justify-between gap-2 border-t border-border-hairline pt-2.5">
              <span className="inline-flex items-center gap-1 text-[11px] font-medium text-ink-secondary">
                <Truck className="h-3.5 w-3.5 shrink-0 text-accent" />
                {qualifiesFreeShipping ? (
                  <strong className="text-accent">{isEn ? "Free chilled delivery unlocked!" : "شحن مبرد مجاني مفعّل!"}</strong>
                ) : (
                  <span className="tabular-price">
                    {isEn ? "EGP " : "تبقّى "}{formatEGP(remainingForFreeShippingEgp, locale)}{isEn ? " to free delivery" : " للمجاني"}
                  </span>
                )}
              </span>

              <button
                type="button"
                onClick={openDrawer}
                className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-accent px-3 py-1.5 text-[11px] font-bold text-accent-foreground transition-transform active:scale-95"
              >
                <ShoppingBag className="h-3 w-3" />
                <span>{isEn ? `View cart (${itemCount})` : `عرض السلة (${itemCount})`}</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
