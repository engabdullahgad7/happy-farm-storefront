import { PRODUCTS } from "@/data/products";
import type { Product, ProductOverride } from "@/types/store";
import { getSupabaseClient } from "@/lib/supabase";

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

function writeLocalProductOverrides(map: ProductOverrideMap) {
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

function buildSupabaseProductRow(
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
): Promise<{ mode: "supabase" | "local"; count: number }> {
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

  const supabase = getSupabaseClient();
  if (supabase) {
    try {
      const rows = updates
        .map((u) => buildSupabaseProductRow(u.id, u.priceEgp, u.inStock, now))
        .filter((r): r is NonNullable<typeof r> => Boolean(r));
      if (rows.length > 0) {
        await supabase.from("products").upsert(rows, { onConflict: "id" });
      }
      return { mode: "supabase", count: updates.length };
    } catch {
      // Keep local update active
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
): Promise<{ mode: "supabase" | "local" }> {
  const now = new Date().toISOString();
  const overrides = readLocalProductOverrides();
  overrides[productId] = { priceEgp, inStock, updatedAt: now };
  writeLocalProductOverrides(overrides);

  const supabase = getSupabaseClient();
  if (supabase) {
    try {
      const row = buildSupabaseProductRow(productId, priceEgp, inStock, now);
      if (row) {
        await supabase.from("products").upsert(row, { onConflict: "id" });
      }
      return { mode: "supabase" };
    } catch {
      // Keep local update active
    }
  }

  return { mode: "local" };
}
