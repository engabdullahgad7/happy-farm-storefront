import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { SITE_CONFIG } from "@/data/site";
import { resolveMediaSrc } from "@/lib/media";
import { PRODUCTS_EN } from "@/data/i18n/products.en";
import { CATEGORY_TITLES_EN } from "@/lib/locale";
import {
  getCategories,
  getProductBySlug,
  getProducts,
} from "@/services/catalog";
import { ProductDetailClient } from "@/components/catalog/ProductDetailClient";

interface ProductPageProps {
  params: Promise<{ slug: string }>;
}

const SITE_URL =
  process.env.NEXT_PUBLIC_SITE_URL || "https://happy-farm-storefront.vercel.app";

export async function generateStaticParams() {
  const products = await getProducts();
  return products.map((p) => ({ slug: p.slug }));
}

export async function generateMetadata({
  params,
}: ProductPageProps): Promise<Metadata> {
  const { slug } = await params;
  const product = await getProductBySlug(slug);
  if (!product) return { title: "Cut not found" };
  const en = PRODUCTS_EN[product.id];
  return {
    title: en?.nameEn ?? product.slug,
    description: en?.shortDescEn,
    alternates: {
      canonical: `/en/shop/${product.slug}`,
      languages: {
        ar: `/shop/${product.slug}`,
        en: `/en/shop/${product.slug}`,
      },
    },
  };
}

export default async function EnglishProductDetailPage({
  params,
}: ProductPageProps) {
  const { slug } = await params;
  const [product, categories, allProducts] = await Promise.all([
    getProductBySlug(slug),
    getCategories(),
    getProducts(),
  ]);

  if (!product) notFound();

  const categoryTitleEn =
    CATEGORY_TITLES_EN[product.category] ?? "Catalogue";

  const crossSellSlugs = ["buffalo-butter", "baladi-sausage", "natural-honey"];
  const related = crossSellSlugs
    .map((s) => allProducts.find((p) => p.slug === s && p.slug !== product.slug))
    .filter((p): p is NonNullable<typeof p> => Boolean(p));

  if (related.length < 3) {
    for (const candidate of allProducts) {
      if (
        candidate.slug !== product.slug &&
        !related.some((r) => r.id === candidate.id)
      ) {
        related.push(candidate);
      }
      if (related.length === 3) break;
    }
  }

  const en = PRODUCTS_EN[product.id];
  const imgSrc = resolveMediaSrc(product.imagePath);
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "Product",
    name: en?.nameEn ?? product.nameAr,
    description: en?.shortDescEn,
    category: categoryTitleEn,
    brand: { "@type": "Brand", name: "Happy Farm — Fresh Meat" },
    ...(imgSrc ? { image: [`${SITE_URL}${imgSrc}`] } : {}),
    ...(product.priceEgp !== null
      ? {
          offers: {
            "@type": "Offer",
            priceCurrency: "EGP",
            price: product.priceEgp,
            availability: product.inStock
              ? "https://schema.org/InStock"
              : "https://schema.org/OutOfStock",
          },
        }
      : {}),
  };

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />
      <ProductDetailClient
        product={product}
        categoryTitleAr={categoryTitleEn}
        relatedProducts={related}
      />
    </>
  );
}
