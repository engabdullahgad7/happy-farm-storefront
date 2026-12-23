import type { Metadata, Viewport } from "next";
import { Amiri, IBM_Plex_Sans_Arabic } from "next/font/google";
import { Suspense } from "react";
import { Chrome } from "@/components/layout/Chrome";
import { ThemeProvider } from "@/components/providers/ThemeProvider";
import { ConsentBanner } from "@/components/analytics/ConsentBanner";
import { MetaPixel } from "@/components/analytics/MetaPixel";
import { Tracker } from "@/components/analytics/Tracker";
import { SITE_CONFIG } from "@/data/site";
import "@/app/globals.css";

const ibmPlexArabic = IBM_Plex_Sans_Arabic({
  subsets: ["arabic", "latin"],
  weight: ["400", "600", "700"],
  variable: "--font-sans-ar",
  display: "swap",
});

const amiri = Amiri({
  subsets: ["arabic", "latin"],
  weight: ["700"],
  variable: "--font-serif-ar",
  display: "swap",
});

const SITE_URL =
  process.env.NEXT_PUBLIC_SITE_URL || "https://happy-farm-storefront.vercel.app";
const PREVIEW_NOINDEX = process.env.PREVIEW_NOINDEX === "1";

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 5,
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#F7F1E7" },
    { media: "(prefers-color-scheme: dark)", color: "#14100c" },
  ],
};

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  ...(process.env.NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION ||
  process.env.NEXT_PUBLIC_BING_SITE_VERIFICATION
    ? {
        verification: {
          ...(process.env.NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION
            ? { google: process.env.NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION }
            : {}),
          ...(process.env.NEXT_PUBLIC_BING_SITE_VERIFICATION
            ? {
                other: {
                  "msvalidate.01": process.env.NEXT_PUBLIC_BING_SITE_VERIFICATION,
                },
              }
            : {}),
        },
      }
    : {}),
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

const THEME_INIT_SCRIPT = `
(function() {
  try {
    var saved = localStorage.getItem('happy-farm-theme');
    if (saved === 'dark') document.documentElement.classList.add('dark');
    else document.documentElement.classList.remove('dark');
  } catch (e) {
    document.documentElement.classList.remove('dark');
  }
})();
`;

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
  areaServed: { "@type": "Country", name: "Egypt" },
};

export default function ArabicLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html
      lang="ar"
      dir="rtl"
      data-shell="ar"
      suppressHydrationWarning
      className={`${ibmPlexArabic.variable} ${amiri.variable}`}
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_INIT_SCRIPT }} />
      </head>
      <body className="min-h-screen bg-canvas font-sans text-ink antialiased">
        <ThemeProvider>
          <Suspense fallback={null}>
            <Tracker />
          </Suspense>
          <script
            type="application/ld+json"
            dangerouslySetInnerHTML={{ __html: JSON.stringify(STORE_JSON_LD) }}
          />
          <Chrome locale="ar">{children}</Chrome>
        </ThemeProvider>
        <ConsentBanner locale="ar" />
        <MetaPixel />
      </body>
    </html>
  );
}
