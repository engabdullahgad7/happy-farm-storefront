import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { SITE_CONFIG } from "@/data/site";
import { resolveMediaSrc } from "@/lib/media";
import { getBundleBySlug, getBundles } from "@/services/catalog";
import { BundleDetailClient } from "@/components/catalog/BundleDetailClient";

interface PageProps {
  params: Promise<{ slug: string }>;
}

const SITE_URL =
  process.env.NEXT_PUBLIC_SITE_URL || "https://happy-farm-storefront.vercel.app";

export async function generateStaticParams() {
  const bundles = await getBundles();
  return bundles.map((b) => ({ slug: b.slug }));
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { slug } = await params;
  const bundle = await getBundleBySlug(slug);
  if (!bundle) return { title: "الباقة غير موجودة" };
  return {
    title: bundle.nameAr,
    description: bundle.summaryAr,
    alternates: {
      canonical: `/bundles/${bundle.slug}`,
      languages: {
        ar: `/bundles/${bundle.slug}`,
        en: `/en/bundles/${bundle.slug}`,
      },
    },
  };
}

export default async function BundleDetailPage({ params }: PageProps) {
  const { slug } = await params;
  const bundle = await getBundleBySlug(slug);
  if (!bundle) notFound();

  const imgSrc = resolveMediaSrc(bundle.imagePath);
  const prices = bundle.sizes.map((s) => s.priceEgp);
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "Product",
    name: bundle.nameAr,
    description: bundle.summaryAr,
    brand: {
      "@type": "Brand",
      name: `${SITE_CONFIG.brandNameAr} — ${SITE_CONFIG.brandNameEn}`,
    },
    ...(imgSrc ? { image: [`${SITE_URL}${imgSrc}`] } : {}),
    offers:
      prices.length > 1
        ? {
            "@type": "AggregateOffer",
            priceCurrency: "EGP",
            lowPrice: Math.min(...prices),
            highPrice: Math.max(...prices),
            offerCount: prices.length,
            availability: "https://schema.org/InStock",
          }
        : {
            "@type": "Offer",
            priceCurrency: "EGP",
            price: prices[0],
            availability: "https://schema.org/InStock",
          },
  };

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />
      <BundleDetailClient bundle={bundle} />
    </>
  );
}
