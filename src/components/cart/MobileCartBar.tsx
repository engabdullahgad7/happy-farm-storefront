"use client";

import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { ArrowLeft, ShoppingBag, Truck } from "lucide-react";
import { computeCartSummary, useCartStore } from "@/store/cart";
import { formatEGP } from "@/lib/format";
import { useLocale } from "@/lib/i18n";

/**
 * Mobile & compact-tablet thumb-zone floating cart bar with live Free-Shipping pull.
 */
export function MobileCartBar() {
  const locale = useLocale();
  const isEn = locale === "en";
  const [mounted, setMounted] = useState(false);
  const pathname = usePathname();
  const items = useCartStore((s) => s.items);
  const isDrawerOpen = useCartStore((s) => s.isDrawerOpen);
  const openDrawer = useCartStore((s) => s.openDrawer);

  useEffect(() => {
    setMounted(true);
  }, []);

  if (!mounted || isDrawerOpen) return null;
  const bare = pathname?.replace(/^\/en(?=\/|$)/, "") || "/";
  if (bare.startsWith("/checkout") || bare.startsWith("/admin")) {
    return null;
  }

  const summary = computeCartSummary(items);
  if (summary.itemCount === 0) return null;

  return (
    <div
      className="fixed inset-x-0 bottom-0 z-30 border-t border-border-hairline bg-canvas px-3.5 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-2.5 shadow-[0_-12px_32px_rgba(0,0,0,0.2)] backdrop-blur-md"
      data-cart-bar
    >
      <div className="mx-auto w-full max-w-6xl">
      {/* Mini Live Free-Shipping Progress Cue */}
      <div className="mb-2 flex items-center justify-between gap-2 px-1 text-[10.5px]">
        <span className="inline-flex items-center gap-1 font-semibold text-ink">
          <Truck className="h-3 w-3 text-accent" />
          {summary.qualifiesFreeShipping
            ? isEn
              ? "Free chilled delivery unlocked"
              : "مبروك! التوصيل المبرد مجاني بالكامل"
            : isEn
              ? `${formatEGP(summary.remainingForFreeShippingEgp, locale)} to free chilled delivery`
              : `متبقي ${formatEGP(summary.remainingForFreeShippingEgp, locale)} للتوصيل المبرد المجاني`}
        </span>
        <span className="tabular-price font-bold text-accent">
          {summary.freeShippingProgressPct}%
        </span>
      </div>
      <div className="mb-2.5 h-1 w-full overflow-hidden rounded-full bg-border-hairline">
        <div
          className="h-full rounded-full bg-accent transition-all duration-300"
          style={{ width: `${summary.freeShippingProgressPct}%` }}
        />
      </div>

      <button
        type="button"
        onClick={openDrawer}
        className="flex w-full items-center justify-between gap-3 rounded-full bg-accent px-5 py-3 text-accent-foreground shadow-md transition-transform active:scale-[0.99] sm:px-6"
      >
        <span className="inline-flex items-center gap-2 text-xs font-bold">
          <ShoppingBag className="h-4 w-4" />
          <span>{isEn ? `Cart (${summary.itemCount}) · Checkout` : `سلتك (${summary.itemCount}) · إتمام الطلب`}</span>
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="tabular-price text-sm font-bold">
            {formatEGP(summary.subtotalEgp, locale)}
          </span>
          <ArrowLeft className="h-3.5 w-3.5" />
        </span>
      </button>
      </div>
    </div>
  );
}
