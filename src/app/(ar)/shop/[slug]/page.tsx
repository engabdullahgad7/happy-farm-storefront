import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { SITE_CONFIG } from "@/data/site";
import { resolveMediaSrc } from "@/lib/media";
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
  if (!product) {
    return { title: "الصنف غير موجود" };
  }
  return {
    title: product.nameAr,
    description: product.shortDescAr,
    alternates: {
      canonical: `/shop/${product.slug}`,
      languages: {
        ar: `/shop/${product.slug}`,
        en: `/en/shop/${product.slug}`,
      },
    },
  };
}

export default async function ProductDetailPage({ params }: ProductPageProps) {
  const { slug } = await params;
  const [product, categories, allProducts] = await Promise.all([
    getProductBySlug(slug),
    getCategories(),
    getProducts(),
  ]);

  if (!product) notFound();

  const categoryTitleAr =
    categories.find((c) => c.id === product.category)?.titleAr ?? "المنيو";

  // Pick 3 complementary cross-sell items (preferring dairy / artisan / different category)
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

  const imgSrc = resolveMediaSrc(product.imagePath);
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "Product",
    name: product.nameAr,
    description: product.shortDescAr,
    category: categoryTitleAr,
    brand: {
      "@type": "Brand",
      name: `${SITE_CONFIG.brandNameAr} — ${SITE_CONFIG.brandNameEn}`,
    },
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
        categoryTitleAr={categoryTitleAr}
        relatedProducts={related}
      />
    </>
  );
}
