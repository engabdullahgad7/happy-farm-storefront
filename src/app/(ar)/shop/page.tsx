import { Suspense } from "react";
import type { Metadata } from "next";
import { getCategories, getProducts } from "@/services/catalog";
import { ShopCatalogClient } from "@/components/catalog/ShopCatalogClient";

export const metadata: Metadata = {
  title: "الكتالوج الفردي (38 صنفاً)",
  description:
    "تسوّق جميع قطعيات اللحوم البلدي الفاخرة، المصنّعات اليدوية، أكلات الزمن الجميل، الزبدة والعسل، والدواجن الطازجة بالتقطيع الذي تفضله.",
  alternates: { canonical: "/shop" },
};

export default async function ShopPage() {
  const [categories, products] = await Promise.all([
    getCategories(),
    getProducts(),
  ]);

  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-6xl px-4 py-20 text-center text-sm text-ink-muted">
          جارٍ تحميل الكتالوج...
        </div>
      }
    >
      <ShopCatalogClient categories={categories} products={products} />
    </Suspense>
  );
}
