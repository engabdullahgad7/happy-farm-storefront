import type { Metadata } from "next";
import { Chrome } from "@/components/layout/Chrome";
import { SITE_CONFIG } from "@/data/site";

const SITE_URL =
  process.env.NEXT_PUBLIC_SITE_URL || "https://happy-farm-storefront.vercel.app";

// Pre-launch / staging switch: set PREVIEW_NOINDEX=1 to keep the whole store out of
// search engines and social crawler previews until the real domain goes live.
const PREVIEW_NOINDEX = process.env.PREVIEW_NOINDEX === "1";

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  ...(PREVIEW_NOINDEX
    ? {
        robots: {
          index: false,
          follow: false,
          nocache: true,
          googleBot: { index: false, follow: false, noimageindex: true },
        },
      }
    : {}),
  alternates: { canonical: "/", languages: { ar: "/", en: "/en" } },
  title: {
    default: `${SITE_CONFIG.brandNameAr} | ${SITE_CONFIG.brandNameEn} — لحوم بلدي فاخرة — القاهرة والجيزة`,
    template: `%s | ${SITE_CONFIG.brandNameAr}`,
  },
  description: SITE_CONFIG.descriptionAr,
  keywords: [
    "المزرعة السعيدة",
    "Happy Farm Fresh Meat",
    "لحوم بلدي فاخرة القاهرة والجيزة",
    "بوكسات لحوم بلدي القاهرة والجيزة",
    "فلتو بلدي",
    "بوفتيك",
    "توصيل لحوم مبردة",
    "زبدة جاموسي فلاحي",
  ],
  openGraph: {
    type: "website",
    locale: "ar_EG",
    url: SITE_URL,
    siteName: `${SITE_CONFIG.brandNameAr} — ${SITE_CONFIG.brandNameEn}`,
    title: `${SITE_CONFIG.brandNameAr} | ${SITE_CONFIG.sloganAr}`,
    description: SITE_CONFIG.descriptionAr,
    images: [
      {
        url: "/images/brand/og-share.jpg",
        width: 1200,
        height: 630,
        alt: `${SITE_CONFIG.brandNameAr} — ${SITE_CONFIG.brandNameEn}`,
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: `${SITE_CONFIG.brandNameAr} — ${SITE_CONFIG.brandNameEn}`,
    description: SITE_CONFIG.descriptionAr,
    images: ["/images/brand/og-share.jpg"],
  },
};

const STORE_JSON_LD = {
  "@context": "https://schema.org",
  "@type": "Store",
  name: `${SITE_CONFIG.brandNameAr} | ${SITE_CONFIG.brandNameEn}`,
  description: SITE_CONFIG.descriptionAr,
  slogan: SITE_CONFIG.sloganAr,
  url: SITE_URL,
  telephone: [
    `+2${SITE_CONFIG.phones.primaryDisplay}`,
    `+2${SITE_CONFIG.phones.secondaryDisplay}`,
  ],
  priceRange: "EGP 120 - 19,500",
  sameAs: [SITE_CONFIG.social.facebookUrl],
  areaServed: {
    "@type": "Country",
    name: "Egypt",
  },
};

export default function ArabicLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(STORE_JSON_LD) }}
      />
      <Chrome locale="ar">{children}</Chrome>
    </>
  );
}
