import { PRODUCTS } from "@/data/products";
import type { Product, ProductOverride } from "@/types/store";
import { isDatabaseConfigured, saveProductOverride } from "@/lib/db";
import {
  readLocalProductOverrides,
  writeLocalProductOverrides,
} from "@/services/productOverrides";

export {
  readLocalProductOverrides,
  writeLocalProductOverrides,
  applyProductOverrides,
  type ProductOverrideMap,
} from "@/services/productOverrides";

function buildProductRow(
  productId: string,
  priceEgp: number | null,
  inStock: boolean,
  updatedAt: string
) {
  const base = PRODUCTS.find((p) => p.id === productId);
  if (!base) return null;
  const pricingMode =
    base.pricingMode === "daily_market_rate" || base.category === "dairy"
      ? priceEgp !== null
        ? "per_kg"
        : "daily_market_rate"
      : base.pricingMode;

  return {
    id: base.id,
    slug: base.slug,
    name_ar: base.nameAr,
    name_en: base.nameEn ?? null,
    category: base.category,
    pricing_mode: pricingMode,
    price_egp: priceEgp,
    unit_label_ar: base.unitLabelAr,
    short_desc_ar: base.shortDescAr,
    badge_ar: base.badgeAr ?? null,
    cut_options: base.cutOptions,
    allowed_weights_kg: base.allowedWeightsKg ?? [0.5, 1, 2],
    image_path: base.imagePath,
    in_stock: inStock,
    updated_at: updatedAt,
  };
}

/**
 * 10-Second Daily Poultry Board Batch Upsert.
 * Uses `.upsert()` so updates succeed reliably even before manual seeding.
 */
export async function updateDailyPoultryBoard(
  updates: Array<{ id: string; priceEgp: number | null; inStock: boolean }>
): Promise<{ mode: "postgres" | "local"; count: number }> {
  const now = new Date().toISOString();
  const overrides = readLocalProductOverrides();

  for (const item of updates) {
    overrides[item.id] = {
      priceEgp: item.priceEgp,
      inStock: item.inStock,
      updatedAt: now,
    };
  }
  writeLocalProductOverrides(overrides);

  if (isDatabaseConfigured()) {
    try {
      for (const item of updates) {
        await saveProductOverride(item.id, {
          priceEgp: item.priceEgp,
          inStock: item.inStock,
          updatedAt: now,
        });
      }
      return { mode: "postgres", count: updates.length };
    } catch (error) {
      console.error("[admin] poultry board save failed", error);
    }
  }

  return { mode: "local", count: updates.length };
}

/**
 * Single Product Price & Availability Upsert (for any of the 38 catalog items).
 */
export async function updateProductPriceAndStock(
  productId: string,
  priceEgp: number | null,
  inStock: boolean
): Promise<{ mode: "postgres" | "local" }> {
  const now = new Date().toISOString();
  const overrides = readLocalProductOverrides();
  overrides[productId] = { priceEgp, inStock, updatedAt: now };
  writeLocalProductOverrides(overrides);

  if (isDatabaseConfigured()) {
    try {
      await saveProductOverride(productId, { priceEgp, inStock, updatedAt: now });
      return { mode: "postgres" };
    } catch (error) {
      console.error("[admin] price save failed", error);
    }
  }

  return { mode: "local" };
}
