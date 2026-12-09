"use client";

import { create } from "zustand";
import { persist } from "zustand/middleware";
import type { CartItem } from "@/types/store";
import { SITE_CONFIG } from "@/data/site";
import { trackEvent } from "@/lib/analytics";

export interface LastAddedEvent {
  id: number;
  uid: string;
  nameAr: string;
  variantSummaryAr: string;
  priceEgp: number | null;
}

interface CartState {
  items: CartItem[];
  isDrawerOpen: boolean;
  lastAddedNameAr: string | null;
  lastAdded: LastAddedEvent | null;
  addItem: (
    item: Omit<CartItem, "quantity">,
    quantity?: number,
    options?: { openDrawer?: boolean }
  ) => void;
  removeItem: (uid: string) => void;
  updateQuantity: (uid: string, quantity: number) => void;
  /** Re-cut an existing cart line to a new weight (per-kg products only). */
  updateWeight: (uid: string, weightKg: number, variantSummaryAr: string) => void;
  clearCart: () => void;
  openDrawer: () => void;
  closeDrawer: () => void;
  toggleDrawer: () => void;
  dismissToast: () => void;
}

export const useCartStore = create<CartState>()(
  persist(
    (set) => ({
      items: [],
      isDrawerOpen: false,
      lastAddedNameAr: null,
      lastAdded: null,

      addItem: (item, quantity = 1, options) => {
        const shouldOpen = options?.openDrawer ?? true;
        trackEvent("AddToCart", {
          content_name: item.nameAr,
          content_ids: [item.refId],
          content_type: item.kind === "bundle" ? "product_group" : "product",
          value: (item.unitPriceEgp ?? 0) * quantity,
        });
        const addedEvent: LastAddedEvent = {
          id: Date.now() + Math.random(),
          uid: item.uid,
          nameAr: item.nameAr,
          variantSummaryAr: item.variantSummaryAr,
          priceEgp: item.unitPriceEgp,
        };
        set((state) => {
          // A cut is one cart line, whichever page it was added from.
          // Bundle sizes stay separate lines (they are different products).
          const mergeKey = (line: { kind: "product" | "bundle"; refId: string; uid: string }) =>
            line.kind === "bundle" ? `bundle:${line.refId}:${line.uid}` : `product:${line.refId}`;
          const incomingKey = mergeKey(item);
          const existing = state.items.find((i) => mergeKey(i) === incomingKey);
          if (existing) {
            // A cut is one line and the latest weight wins: adding 3 kg then 1 kg
            // leaves a single 1 kg line, never two lines of the same cut.
            const isPerKgLine = item.kind === "product" && typeof item.weightKg === "number";
            const sameWeight = !isPerKgLine || existing.weightKg === item.weightKg;
            return {
              items: state.items.map((i) =>
                mergeKey(i) === incomingKey
                  ? {
                      ...i,
                      ...(isPerKgLine
                        ? {
                            weightKg: item.weightKg,
                            perKgPriceEgp: item.perKgPriceEgp,
                            unitPriceEgp: item.unitPriceEgp,
                            variantSummaryAr: item.variantSummaryAr,
                          }
                        : {}),
                      quantity: sameWeight ? i.quantity + quantity : quantity,
                    }
                  : i
              ),
              isDrawerOpen: shouldOpen ? true : state.isDrawerOpen,
              lastAddedNameAr: item.nameAr,
              lastAdded: addedEvent,
            };
          }
          return {
            items: [...state.items, { ...item, quantity }],
            isDrawerOpen: shouldOpen ? true : state.isDrawerOpen,
            lastAddedNameAr: item.nameAr,
            lastAdded: addedEvent,
          };
        });
      },

      removeItem: (uid) =>
        set((state) => ({
          items: state.items.filter((i) => i.uid !== uid),
        })),

      updateQuantity: (uid, quantity) =>
        set((state) => {
          if (quantity <= 0) {
            return { items: state.items.filter((i) => i.uid !== uid) };
          }
          return {
            items: state.items.map((i) =>
              i.uid === uid ? { ...i, quantity } : i
            ),
          };
        }),

      updateWeight: (uid, weightKg, variantSummaryAr) =>
        set((state) => ({
          items: state.items.map((i) =>
            i.uid === uid
              ? {
                  ...i,
                  weightKg,
                  unitPriceEgp:
                    typeof i.perKgPriceEgp === "number"
                      ? Math.round(i.perKgPriceEgp * weightKg)
                      : i.unitPriceEgp,
                  variantSummaryAr,
                }
              : i
          ),
        })),

      clearCart: () => set({ items: [], lastAdded: null }),
      openDrawer: () => set({ isDrawerOpen: true, lastAdded: null }),
      closeDrawer: () => set({ isDrawerOpen: false }),
      toggleDrawer: () => set((s) => ({ isDrawerOpen: !s.isDrawerOpen })),
      dismissToast: () => set({ lastAdded: null }),
    }),
    {
      name: "happy-farm-cart-v1",
      partialize: (state) => ({ items: state.items }),
    }
  )
);

/** Pure calculation helpers — safe for SSR and components */
export function computeCartSummary(items: CartItem[]) {
  // One number everywhere: the header badge and the menu cards both count
  // packs plus kilos, so the badge must not stay at «1» while the card reads
  // «في السلة 3 كجم».
  const itemCount = Math.round(
    items.reduce(
      (sum, item) =>
        sum + item.quantity * (typeof item.weightKg === "number" ? item.weightKg : 1),
      0
    ) * 10
  ) / 10;
  const subtotalEgp = items.reduce((sum, item) => {
    if (item.unitPriceEgp === null) return sum;
    return sum + item.unitPriceEgp * item.quantity;
  }, 0);
  const hasMarketRateItems = items.some((i) => i.isMarketRate);
  const hasFreeDeliveryBundle = items.some((i) => i.freeDeliveryIncluded);
  const qualifiesFreeShipping =
    hasFreeDeliveryBundle || subtotalEgp >= SITE_CONFIG.freeShippingThresholdEgp;
  const remainingForFreeShippingEgp = qualifiesFreeShipping
    ? 0
    : Math.max(0, SITE_CONFIG.freeShippingThresholdEgp - subtotalEgp);
  const freeShippingProgressPct = qualifiesFreeShipping
    ? 100
    : Math.min(
        100,
        Math.round((subtotalEgp / SITE_CONFIG.freeShippingThresholdEgp) * 100)
      );
  const requiresVipDeposit = subtotalEgp >= SITE_CONFIG.vipDepositThresholdEgp;

  return {
    itemCount,
    subtotalEgp,
    hasMarketRateItems,
    hasFreeDeliveryBundle,
    qualifiesFreeShipping,
    remainingForFreeShippingEgp,
    freeShippingProgressPct,
    requiresVipDeposit,
  };
}
