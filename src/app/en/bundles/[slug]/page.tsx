import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { SITE_CONFIG } from "@/data/site";
import { resolveMediaSrc } from "@/lib/media";
import { BUNDLES_EN } from "@/data/i18n/bundles.en";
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
  if (!bundle) return { title: "Box not found" };
  const en = BUNDLES_EN[bundle.id];
  return {
    title: en?.nameEn ?? bundle.slug,
    description: en?.summaryEn,
    alternates: {
      canonical: `/en/bundles/${bundle.slug}`,
      languages: {
        ar: `/bundles/${bundle.slug}`,
        en: `/en/bundles/${bundle.slug}`,
      },
    },
  };
}

export default async function EnglishBundleDetailPage({ params }: PageProps) {
  const { slug } = await params;
  const bundle = await getBundleBySlug(slug);
  if (!bundle) notFound();

  const en = BUNDLES_EN[bundle.id];
  const imgSrc = resolveMediaSrc(bundle.imagePath);
  const prices = bundle.sizes.map((s) => s.priceEgp);
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "Product",
    name: en?.nameEn ?? bundle.nameAr,
    description: en?.summaryEn ?? bundle.summaryAr,
    brand: { "@type": "Brand", name: "Happy Farm — Fresh Meat" },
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
      <p className="mx-auto max-w-6xl px-4 pb-10 text-center text-[11px] text-ink-muted">
        {SITE_CONFIG.brandNameEn} · EGP pricing · An unbroken cold chain from the
        farm to your door
      </p>
    </>
  );
}
