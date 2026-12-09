import type { BundleSizeOption } from "@/types/store";
import { PRODUCTS } from "@/data/products";

/**
 * Single Source of Truth Retail Value Estimator:
 * Computes every bundle's exact à-la-carte retail value directly from live
 * `PRODUCTS` prices in `src/data/products.ts` — ZERO hardcoded duplicate rates,
 * ZERO drift, and 100% auditable arithmetic.
 */
const PRODUCT_BY_ID = new Map(
  PRODUCTS.filter((p) => p.priceEgp !== null).map((p) => [p.id, p])
);
const PRODUCT_PRICE_MAP = new Map<string, { priceEgp: number; isFixedUnit: boolean }>(
  PRODUCTS.filter((p) => p.priceEgp !== null).map((p) => [
    p.nameAr,
    {
      priceEgp: p.priceEgp as number,
      isFixedUnit: p.pricingMode === "fixed_unit",
    },
  ])
);

function getLineRetailEgp(
  productNameAr: string,
  weightKg: number,
  productId?: string
): number {
  // Id first: display names are copy, ids are the contract.
  const byId = productId ? PRODUCT_BY_ID.get(productId) : undefined;
  if (byId && byId.priceEgp !== null) {
    if (byId.pricingMode === "fixed_unit" && productNameAr.includes("حواوشي")) {
      return byId.priceEgp * Math.round(weightKg / 0.5);
    }
    return Math.round(byId.priceEgp * weightKg);
  }

  const exact = PRODUCT_PRICE_MAP.get(productNameAr);
  if (exact) {
    // Hawawshi 5-loaf pack is 160 EGP per 0.5 kg pack (weightKg=0.5 => 1 pack = 160, weightKg=1 => 2 packs = 320)
    if (exact.isFixedUnit && productNameAr.includes("حواوشي")) {
      const packs = Math.round(weightKg / 0.5);
      return exact.priceEgp * packs;
    }
    return Math.round(exact.priceEgp * weightKg);
  }

  // Safe partial-name lookup fallback against live PRODUCTS
  for (const [name, info] of PRODUCT_PRICE_MAP.entries()) {
    if (productNameAr.includes(name) || name.includes(productNameAr)) {
      return Math.round(info.priceEgp * weightKg);
    }
  }

  // No invented price: an unknown line simply contributes nothing, so a renamed
  // item can never fabricate a discount figure in front of a customer.
  return 0;
}

export interface BundleSavingsInfo {
  retailEstimateEgp: number;
  savingsEgp: number;
  savingsPct: number;
  hasMeaningfulSavings: boolean;
}

export function computeBundleSavings(size: BundleSizeOption): BundleSavingsInfo {
  let rawRetail = 0;

  for (const item of size.items) {
    rawRetail += getLineRetailEgp(item.productNameAr, item.weightKg, item.productId);
  }

  const retailEstimateEgp = Math.round(rawRetail);
  const savingsEgp = Math.max(0, retailEstimateEgp - size.priceEgp);
  const savingsPct =
    retailEstimateEgp > 0
      ? Math.round((savingsEgp / retailEstimateEgp) * 100)
      : 0;

  return {
    retailEstimateEgp,
    savingsEgp,
    savingsPct,
    hasMeaningfulSavings: savingsEgp >= 50,
  };
}
