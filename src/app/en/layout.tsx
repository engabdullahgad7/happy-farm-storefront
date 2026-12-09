import type { Metadata } from "next";
import { Chrome } from "@/components/layout/Chrome";
import { SITE_CONFIG } from "@/data/site";

const SITE_URL =
  process.env.NEXT_PUBLIC_SITE_URL || "https://happy-farm-storefront.vercel.app";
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
  alternates: {
    canonical: "/en",
    languages: { ar: "/", en: "/en" },
  },
  title: {
    default: `Happy Farm | Fresh Meat — Premium Baladi Beef in Egypt`,
    template: `%s | Happy Farm`,
  },
  description:
    "Premium baladi beef, ready-to-cook butchery and farm dairy, cut fresh to order and carried in an unbroken cold chain from farm to door.",
  keywords: [
    "Happy Farm Fresh Meat",
    "premium baladi beef Egypt",
    "fresh meat delivery Cairo",
    "beef boxes Egypt",
    "grass fed beef Cairo",
    "tightly packed meat delivery",
  ],
  openGraph: {
    type: "website",
    locale: "en_EG",
    url: `${SITE_URL}/en`,
    siteName: "Happy Farm — Fresh Meat",
    title: "Happy Farm | Premium Baladi Beef, Cut Fresh to Order",
    description:
      "Premium baladi beef, ready-to-cook butchery and farm dairy, cut fresh to order and carried in an unbroken cold chain from farm to door.",
    images: [
      {
        url: "/images/brand/og-share.jpg",
        width: 1200,
        height: 630,
        alt: "Happy Farm — Fresh Meat",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "Happy Farm — Fresh Meat",
    description:
      "Premium baladi beef, cut fresh to order and carried in an unbroken cold chain from farm to door.",
    images: ["/images/brand/og-share.jpg"],
  },
};

const STORE_JSON_LD = {
  "@context": "https://schema.org",
  "@type": "Store",
  name: "Happy Farm | Fresh Meat",
  description:
    "Premium baladi beef, ready-to-cook butchery and farm dairy, carried in an unbroken cold chain from farm to door.",
  slogan: "Quality you trust, flavour that does you proud.",
  url: `${SITE_URL}/en`,
  telephone: [
    `+2${SITE_CONFIG.phones.primaryDisplay}`,
    `+2${SITE_CONFIG.phones.secondaryDisplay}`,
  ],
  priceRange: "EGP 120 - 19,500",
  sameAs: [SITE_CONFIG.social.facebookUrl],
  areaServed: { "@type": "Country", name: "Egypt" },
};

export default function EnglishLayout({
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
      <Chrome locale="en">{children}</Chrome>
    </>
  );
}
