import type { Metadata, Viewport } from "next";
import { Amiri, IBM_Plex_Sans_Arabic } from "next/font/google";
import { ThemeProvider } from "@/components/providers/ThemeProvider";
import { Suspense } from "react";
import { Tracker } from "@/components/analytics/Tracker";
import { ConsentBanner } from "@/components/analytics/ConsentBanner";
import { MetaPixel } from "@/components/analytics/MetaPixel";
import { SITE_CONFIG } from "@/data/site";
import "@/app/globals.css";

const ibmPlexArabic = IBM_Plex_Sans_Arabic({
  subsets: ["arabic", "latin"],
  // 600/700 were only ever used at font-bold; the browser synthesises the rest,
  // which halves the Arabic font payload without a visible difference.
  weight: ["400", "600", "700"],
  variable: "--font-sans-ar",
  display: "swap",
});

const amiri = Amiri({
  // Display face: only the bold weight is ever used for headings.
  subsets: ["arabic", "latin"],
  weight: ["700"],
  variable: "--font-serif-ar",
  display: "swap",
});

const SITE_URL =
  process.env.NEXT_PUBLIC_SITE_URL || "https://happy-farm-storefront.vercel.app";

// Pre-launch / staging switch: set PREVIEW_NOINDEX=1 to keep the whole store out of
// search engines and social crawler previews until the real domain goes live.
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
  // Search Console / webmaster verification: the tokens arrive as env vars and
  // are baked into the head at build time — flip the vars, redeploy, done.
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
    canonical: "/",
    languages: { ar: "/", en: "/en" },
  },
  title: `${SITE_CONFIG.brandNameAr} | ${SITE_CONFIG.brandNameEn} — لحوم بلدي فاخرة في مصر`,
  description: SITE_CONFIG.descriptionAr,
  keywords: [
    "المزرعة السعيدة",
    "Happy Farm Fresh Meat",
    "لحوم بلدي فاخرة مصر",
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

// Default face is the light theme: dark is only ever applied when the visitor
// picked it themselves (the class is removed, never added, unless saved).
const THEME_INIT_SCRIPT = `
(function() {
  try {
    var saved = localStorage.getItem('happy-farm-theme');
    if (saved === 'dark') {
      document.documentElement.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
    }
  } catch (e) {
    document.documentElement.classList.remove('dark');
  }
})();
`;

const LANG_INIT_SCRIPT = `(function(){try{if(location.pathname==="/en"||location.pathname.indexOf("/en/")===0){var r=document.documentElement;r.setAttribute("lang","en");r.setAttribute("dir","ltr");document.documentElement.classList.add("lang-en");}}catch(e){}})();`;

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="ar"
      dir="rtl"
      suppressHydrationWarning
      data-shell="ar"
      className={`${ibmPlexArabic.variable} ${amiri.variable}`}
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_INIT_SCRIPT }} />
        {/* The root shell is Arabic; English routes correct lang/dir on load. */}
        <script dangerouslySetInnerHTML={{ __html: LANG_INIT_SCRIPT }} />
      </head>
      <body className="min-h-screen bg-canvas font-sans text-ink antialiased">
        <ThemeProvider>
          {/* Suspense: useSearchParams لازم يتحاط بحاجز، وإلا كل صفحة
              بتبقى dynamic وتفقد البناء الثابت. */}
          <Suspense fallback={null}>
            <Tracker />
          </Suspense>
          {children}
        </ThemeProvider>
        <ConsentBanner />
        <MetaPixel />
      </body>
    </html>
  );
}
