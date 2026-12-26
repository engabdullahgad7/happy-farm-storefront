import { PRODUCTS } from "@/data/products";
import { isDatabaseConfigured, saveProductOverride, saveProductOverrides } from "@/lib/db";
import type { ProductOverride } from "@/types/store";

export {
  readLocalProductOverrides,
  writeLocalProductOverrides,
  applyProductOverrides,
  type ProductOverrideMap,
} from "@/services/productOverrides";

function requirePersistentCatalog() {
  if (!isDatabaseConfigured()) {
    throw new Error("database_not_configured");
  }
}

function validateOverride(productId: string, priceEgp: number | null, inStock: boolean) {
  if (!PRODUCTS.some((product) => product.id === productId)) {
    throw new Error("unknown_product");
  }
  if (priceEgp !== null && (!Number.isFinite(priceEgp) || priceEgp < 0)) {
    throw new Error("invalid_price");
  }
  if (typeof inStock !== "boolean") {
    throw new Error("invalid_stock");
  }
}

/** Saves the daily poultry board to persistent storage only. */
export async function updateDailyPoultryBoard(
  updates: Array<{ id: string; priceEgp: number | null; inStock: boolean }>
): Promise<{ mode: "postgres"; count: number }> {
  requirePersistentCatalog();
  if (updates.length === 0) throw new Error("no_updates");

  const now = new Date().toISOString();
  const batch = updates.map((item) => {
    validateOverride(item.id, item.priceEgp, item.inStock);
    return {
      productId: item.id,
      override: { priceEgp: item.priceEgp, inStock: item.inStock, updatedAt: now },
    };
  });
  await saveProductOverrides(batch);

  return { mode: "postgres", count: updates.length };
}

/** Saves one catalog item's price and availability to persistent storage. */
export async function updateProductPriceAndStock(
  productId: string,
  priceEgp: number | null,
  inStock: boolean
): Promise<{ mode: "postgres"; updatedAt: string }> {
  requirePersistentCatalog();
  validateOverride(productId, priceEgp, inStock);

  const updatedAt = new Date().toISOString();
  const override: ProductOverride = { priceEgp, inStock, updatedAt };
  await saveProductOverride(productId, override);
  return { mode: "postgres", updatedAt };
}
