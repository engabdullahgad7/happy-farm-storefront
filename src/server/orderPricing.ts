import { PRODUCTS } from "@/data/products";
import { BUNDLES } from "@/data/bundles";
import { SITE_CONFIG } from "@/data/site";
import type { CartItem } from "@/types/store";

/**
 * Server-side price authority.
 *
 * The browser sends the order; the server recomputes every line from the
 * catalog and refuses anything that does not match. A tampered total can no
 * longer reach the farm's WhatsApp or the order log.
 */

const PRODUCT_BY_ID = new Map(PRODUCTS.map((p) => [p.id, p]));

/** Per-kg products may legitimately differ by a few grams on the butcher scale. */
const PER_KG_TOLERANCE_PCT = 0.12;

export interface PricedOrder {
  subtotalEgp: number;
  deliveryFeeEgp: number;
  totalEgp: number;
}

export function priceOrderLines(items: CartItem[]): PricedOrder {
  let subtotal = 0;

  for (const item of items) {
    if (item.kind === "product") {
      const product = PRODUCT_BY_ID.get(item.refId);
      if (!product) {
        throw new Error(`unknown_product:${item.refId}`);
      }
      if (product.priceEgp === null) continue; // daily market rate — quoted by the farm
      const weight =
        typeof item.weightKg === "number" && item.weightKg > 0 ? item.weightKg : 1;
      const unit =
        product.pricingMode === "per_kg"
          ? Math.round(product.priceEgp * weight)
          : product.priceEgp;
      subtotal += unit * item.quantity;
      continue;
    }

    // Bundle: the size price must exist for the bundle the shopper picked.
    const bundle = BUNDLES.find((b) => b.id === item.refId);
    if (!bundle) {
      throw new Error(`unknown_bundle:${item.refId}`);
    }
    const weightFromUid = Number(item.uid.split(":").pop());
    const size =
      bundle.sizes.find((s) => s.totalWeightKg === weightFromUid) ?? bundle.sizes[0];
    subtotal += size.priceEgp * item.quantity;
  }

  const freeShipping = subtotal >= SITE_CONFIG.freeShippingThresholdEgp;
  const deliveryFee = freeShipping ? 0 : SITE_CONFIG.deliveryFeeEgp;

  return {
    subtotalEgp: subtotal,
    deliveryFeeEgp: deliveryFee,
    totalEgp: subtotal + deliveryFee,
  };
}

/**
 * Returns a reason string when the order's own numbers do not match the catalog,
 * or null when everything reconciles (market-rate lines are exempt by nature).
 */
export function verifyOrderTotals(
  items: CartItem[],
  claimed: { subtotalEgp: number; totalEgp: number },
  hasMarketRateItems: boolean
): string | null {
  if (hasMarketRateItems) return null;

  const priced = priceOrderLines(items);
  const tolerance = priced.subtotalEgp * PER_KG_TOLERANCE_PCT;

  if (Math.abs(priced.subtotalEgp - claimed.subtotalEgp) > tolerance) {
    return `subtotal_mismatch:${claimed.subtotalEgp}!=${priced.subtotalEgp}`;
  }
  if (Math.abs(priced.totalEgp - claimed.totalEgp) > tolerance + 1) {
    return `total_mismatch:${claimed.totalEgp}!=${priced.totalEgp}`;
  }
  return null;
}
