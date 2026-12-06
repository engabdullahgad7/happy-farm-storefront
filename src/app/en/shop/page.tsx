import { Suspense } from "react";
import type { Metadata } from "next";
import { getCategories, getProducts } from "@/services/catalog";
import { ShopCatalogClient } from "@/components/catalog/ShopCatalogClient";

export const metadata: Metadata = {
  title: "Individual Catalogue — 38 Fresh Cuts",
  description:
    "Shop every premium baladi cut, our ready-to-cook butchery, heritage offal, farm butter and honey, and fresh poultry — cut exactly how you want it.",
  alternates: { canonical: "/en/shop", languages: { ar: "/shop", en: "/en/shop" } },
};

export default async function EnglishShopPage() {
  const [categories, products] = await Promise.all([
    getCategories(),
    getProducts(),
  ]);

  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-6xl px-4 py-20 text-center text-sm text-ink-muted">
          Loading the catalogue…
        </div>
      }
    >
      <ShopCatalogClient categories={categories} products={products} />
    </Suspense>
  );
}
