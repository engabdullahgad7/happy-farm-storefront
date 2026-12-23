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
const EN_DESCRIPTION =
  "Premium baladi beef, ready-to-cook butchery and farm dairy, cut fresh to order and carried in an unbroken cold chain from farm to door.";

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
  alternates: {
    canonical: "/en",
    languages: { ar: "/", en: "/en" },
  },
  title: {
    default: `Happy Farm | Fresh Meat — Premium Baladi Beef in Egypt`,
    template: `%s | Happy Farm`,
  },
  description: EN_DESCRIPTION,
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
    description: EN_DESCRIPTION,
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

export default function EnglishLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html
      lang="en"
      dir="ltr"
      data-shell="en"
      className={`lang-en ${ibmPlexArabic.variable} ${amiri.variable}`}
      suppressHydrationWarning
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
          <Chrome locale="en">{children}</Chrome>
        </ThemeProvider>
        <ConsentBanner locale="en" />
        <MetaPixel />
      </body>
    </html>
  );
}
