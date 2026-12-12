/**
 * Client-safe product-override helpers.
 *
 * These used to live in `services/admin.ts`, which also imports the Postgres
 * layer. Any client component importing the helpers therefore pulled `pg`
 * into the browser bundle — and `pg` needs `tls`, `net` and `crypto`, so the
 * webpack build failed. Splitting the pure functions out keeps the server-only
 * dependency server-only; this file imports nothing but types and data.
 */
import { PRODUCTS } from "@/data/products";
import type { Product, ProductOverride } from "@/types/store";

const LOCAL_OVERRIDES_KEY = "happy-farm-product-overrides-v1";

export type ProductOverrideMap = Record<string, ProductOverride>;

export function readLocalProductOverrides(): ProductOverrideMap {
  if (typeof window === "undefined") return {};
  try {
    const raw = window.localStorage.getItem(LOCAL_OVERRIDES_KEY);
    return raw ? (JSON.parse(raw) as ProductOverrideMap) : {};
  } catch {
    return {};
  }
}

export function writeLocalProductOverrides(map: ProductOverrideMap) {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(LOCAL_OVERRIDES_KEY, JSON.stringify(map));
    window.dispatchEvent(new Event("happy-farm-catalog-updated"));
  } catch {
    // Ignore storage quota errors
  }
}

export function applyProductOverrides(
  products: Product[],
  overrides: ProductOverrideMap
): Product[] {
  return products.map((product) => {
    const ov = overrides[product.id];
    if (!ov) return product;
    const nextPricingMode =
      product.pricingMode === "daily_market_rate" || product.category === "dairy"
        ? ov.priceEgp !== null
          ? "per_kg"
          : "daily_market_rate"
        : product.pricingMode;
    return {
      ...product,
      priceEgp: ov.priceEgp,
      pricingMode: nextPricingMode,
      inStock: ov.inStock,
    };
  });
}

