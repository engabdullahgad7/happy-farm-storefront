import { BUNDLES } from "@/data/bundles";
import { PRODUCT_CATEGORIES, PRODUCTS, type CategoryMeta } from "@/data/products";
import { isDatabaseConfigured, listProductOverrides } from "@/lib/db";
import type { Bundle, Product, ProductCategoryId } from "@/types/store";

/**
 * Full-Stack Data Access Layer (DAL)
 * - When Supabase env vars are configured: reads live `products` price/stock/pricing_mode
 *   from PostgreSQL and merges cleanly with full domain metadata.
 * - When running locally / preview mode without env vars: falls back seamlessly to static catalog.
 */

export async function getBundles(): Promise<Bundle[]> {
  return BUNDLES;
}

/**
 * All four curated boxes, always shown together, always in the same order.
 * The owner keeps the collection in one set everywhere (home, /bundles), so no
 * page should split it into separate sections again.
 */
export async function getFeaturedBundles(): Promise<Bundle[]> {
  return BUNDLES;
}

/** Grand hosting tier only — the monthly box now sits in the featured rail. */
export async function getVipBundles(): Promise<Bundle[]> {
  return BUNDLES.filter((b) => b.tier === "vip" && b.id !== "bundle-monthly-estate");
}

export async function getBundleBySlug(
  slug: string
): Promise<Bundle | undefined> {
  return BUNDLES.find((b) => b.slug === slug);
}

export async function getCategories(): Promise<CategoryMeta[]> {
  return PRODUCT_CATEGORIES;
}

export async function getProducts(
  category?: ProductCategoryId
): Promise<Product[]> {
  let list = PRODUCTS;

  if (isDatabaseConfigured()) {
    try {
      const overrides = await listProductOverrides();
      list = PRODUCTS.map((item) => {
        const row = overrides[item.id];
        if (!row) return item;
        return {
          ...item,
          priceEgp: row.priceEgp ?? null,
          inStock: typeof row.inStock === "boolean" ? row.inStock : item.inStock,
        };
      });
    } catch {
      // Fall back safely to static PRODUCTS
    }
  }

  if (!category) return list;
  return list.filter((p) => p.category === category);
}

export async function getProductBySlug(
  slug: string
): Promise<Product | undefined> {
  const all = await getProducts();
  return all.find((p) => p.slug === slug);
}
