"use client";

import { useEffect } from "react";
import { AnnouncementBar } from "@/components/layout/AnnouncementBar";
import { Navbar } from "@/components/layout/Navbar";
import { Footer } from "@/components/layout/Footer";
import { CartDrawer } from "@/components/cart/CartDrawer";
import { CartToast } from "@/components/cart/CartToast";
import { MobileCartBar } from "@/components/cart/MobileCartBar";
import { GlobalSearchOverlay } from "@/components/search/GlobalSearchOverlay";
import { SearchProvider } from "@/components/search/SearchProvider";
import { LocaleContext } from "@/lib/i18n";
import { D } from "@/lib/dictionary";
import { setActiveLocale } from "@/lib/format";
import type { Locale } from "@/lib/locale";

/**
 * Shared storefront chrome (bars, navigation, cart surfaces).
 * `locale` drives every string; `dir` is applied by the locale layout.
 */
export function Chrome({
  locale,
  children,
}: {
  locale: Locale;
  children: React.ReactNode;
}) {
  // Keep the formatter in sync for call sites that only pass a number.
  useEffect(() => {
    setActiveLocale(locale);
  }, [locale]);

  // After a language swap the visitor must stay exactly where they were.
  useEffect(() => {
    let saved: string | null = null;
    try {
      saved = window.sessionStorage.getItem("hf-scroll-y");
    } catch {
      saved = null;
    }
    if (!saved) return;
    try {
      window.sessionStorage.removeItem("hf-scroll-y");
    } catch {
      /* ignore */
    }
    const y = Number(saved);
    if (!Number.isFinite(y) || y <= 0) return;
    const jump = () => window.scrollTo({ top: y, behavior: "instant" as ScrollBehavior });
    // once after hydration, and again after images/fonts settle the layout
    const t1 = window.setTimeout(jump, 60);
    const t2 = window.setTimeout(jump, 320);
    return () => {
      window.clearTimeout(t1);
      window.clearTimeout(t2);
    };
  }, []);

  const t = locale === "en" ? D.en : D.ar;

  return (
    <LocaleContext.Provider value={locale}>
      <SearchProvider>
      <div dir={locale === "en" ? "ltr" : "rtl"} className="flex min-h-screen flex-col pb-cartbar">
        <a
          href="#main-content"
          className="sr-only focus:not-sr-only focus:fixed focus:start-4 focus:top-4 focus:z-[100] focus:rounded-xl focus:bg-accent focus:px-4 focus:py-2.5 focus:text-sm focus:font-bold focus:text-accent-foreground focus:shadow-lg"
        >
          {t.skipToContent}
        </a>
        <AnnouncementBar />
        <Navbar />
        <main id="main-content" className="flex-1">
          {children}
        </main>
        <Footer />
        <CartDrawer />
        <CartToast />
        <MobileCartBar />
        <GlobalSearchOverlay />
      </div>
      </SearchProvider>
    </LocaleContext.Provider>
  );
}
