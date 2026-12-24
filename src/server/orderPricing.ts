import { PRODUCTS } from "@/data/products";
import { BUNDLES } from "@/data/bundles";
import { SITE_CONFIG } from "@/data/site";
import type { CartItem } from "@/types/store";

/**
 * Server-side price authority.
 * The browser sends the order; the server recomputes every line from the
 * catalog and refuses anything that does not match.
 */
const PRODUCT_BY_ID = new Map(PRODUCTS.map((product) => [product.id, product]));
const PER_KG_TOLERANCE_PCT = 0.12;

export interface PricedOrder {
  subtotalEgp: number;
  deliveryFeeEgp: number;
  totalEgp: number;
}

export function priceOrderLines(items: CartItem[]): PricedOrder {
  let subtotal = 0;

  for (const item of items) {
    if (!Number.isInteger(item.quantity) || item.quantity < 1) {
      throw new Error("invalid_item_quantity");
    }

    if (item.kind === "product") {
      const product = PRODUCT_BY_ID.get(item.refId);
      if (!product) throw new Error(`unknown_product:${item.refId}`);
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

    if (item.kind !== "bundle") throw new Error("invalid_item_kind");
    const bundle = BUNDLES.find((candidate) => candidate.id === item.refId);
    if (!bundle) throw new Error(`unknown_bundle:${item.refId}`);

    // Current cart IDs use the selected size's Arabic label. Older persisted
    // carts used a numeric weight as the final UID segment, so keep supporting
    // those IDs while refusing to silently price an unknown size as size one.
    const uidPrefix = `bundle:${bundle.id}:`;
    const selection = item.uid.startsWith(uidPrefix)
      ? item.uid.slice(uidPrefix.length)
      : "";
    const sizeByLabel = bundle.sizes.find(
      (candidate) => candidate.sizeLabelAr === selection
    );
    const legacyWeight = Number(selection);
    const size =
      sizeByLabel ??
      (Number.isFinite(legacyWeight)
        ? bundle.sizes.find((candidate) => candidate.totalWeightKg === legacyWeight)
        : undefined);
    if (!size) throw new Error(`unknown_bundle_size:${bundle.id}:${selection}`);
    subtotal += size.priceEgp * item.quantity;
  }

  const deliveryFee =
    subtotal >= SITE_CONFIG.freeShippingThresholdEgp ? 0 : SITE_CONFIG.deliveryFeeEgp;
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
  if (
    !Number.isFinite(claimed.subtotalEgp) ||
    !Number.isFinite(claimed.totalEgp) ||
    claimed.subtotalEgp < 0 ||
    claimed.totalEgp < 0
  ) {
    return "invalid_totals";
  }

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
