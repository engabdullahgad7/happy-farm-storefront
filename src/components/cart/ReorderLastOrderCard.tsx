"use client";

import { useEffect, useState } from "react";
import { RotateCcw } from "lucide-react";
import type { OrderRecord } from "@/types/store";
import { formatEGP } from "@/lib/format";
import { useCartStore } from "@/store/cart";
import { useIsEnglish } from "@/lib/i18n";
import { lineItemName } from "@/data/i18n/productNames.en";

const LOCAL_ORDERS_KEY = "happy-farm-orders-v1";

/**
 * 1-Tap Reorder banner for returning monthly customers.
 * Reads the user's most recent completed order from localStorage and lets them
 * reload the exact same basket into the cart in a single tap.
 */
export function ReorderLastOrderCard() {
  const [lastOrder, setLastOrder] = useState<OrderRecord | null>(null);
  const isEn = useIsEnglish();
  const addItem = useCartStore((s) => s.addItem);
  const openDrawer = useCartStore((s) => s.openDrawer);

  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(LOCAL_ORDERS_KEY);
      if (!raw) return;
      const parsed = JSON.parse(raw) as OrderRecord[];
      if (Array.isArray(parsed) && parsed.length > 0 && parsed[0]?.items?.length) {
        setLastOrder(parsed[0]);
      }
    } catch {
      // Ignore malformed storage
    }
  }, []);

  if (!lastOrder) return null;

  const handleReorder = () => {
    for (const item of lastOrder.items) {
      addItem(
        {
          uid: item.uid,
          kind: item.kind,
          refId: item.refId,
          slug: item.slug,
          nameAr: isEn ? lineItemName(item.nameAr, isEn ? "en" : "ar") : item.nameAr,
          variantSummaryAr: item.variantSummaryAr,
          unitPriceEgp: item.unitPriceEgp,
          isMarketRate: item.isMarketRate,
          freeDeliveryIncluded: item.freeDeliveryIncluded,
          butcherNote: item.butcherNote,
        },
        item.quantity,
        { openDrawer: false }
      );
    }
    openDrawer();
  };

  return (
    <div
      className={`rounded-2xl border border-accent/40 bg-accent/10 p-3.5 ${
        isEn ? "text-left" : "text-right"
      }`}
    >
      <div className="flex items-center justify-between gap-2">
        <div className="min-w-0">
          <p className="text-[11px] font-bold text-accent">
            {isEn ? "Your previous order" : "طلبك السابق"} ({lastOrder.orderNumber})
          </p>
          <p className="mt-0.5 truncate text-xs font-semibold text-ink">
            {lastOrder.items.length} {isEn ? "items" : "أصناف"} ·{" "}
            <span className="tabular-price">
              {formatEGP(lastOrder.totalEgp, isEn ? "en" : "ar")}
            </span>
          </p>
        </div>

        <button
          type="button"
          onClick={handleReorder}
          className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-full bg-accent px-3.5 text-[11px] font-bold text-accent-foreground transition-transform active:scale-95"
        >
          <RotateCcw className="h-3.5 w-3.5" />
          <span>{isEn ? "Reorder now" : "أعد الطلب الآن"}</span>
        </button>
      </div>
    </div>
  );
}
