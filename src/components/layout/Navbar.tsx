"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Check, Menu, Search, ShoppingBag, X } from "lucide-react";
import { SITE_CONFIG } from "@/data/site";
import { computeCartSummary, useCartStore } from "@/store/cart";
import { SearchButton } from "@/components/search/SearchButton";
import { useSearch } from "@/components/search/SearchProvider";
import { BackButton } from "@/components/ui/BackButton";
import { Button } from "@/components/ui/Button";
import { ThemeToggle } from "@/components/ui/ThemeToggle";
import { useIsEnglish } from "@/lib/i18n";
import { D } from "@/lib/dictionary";

/** Mobile-panel search field: opens the same site-wide search overlay. */
function MobileSearchRow({ onNavigate }: { onNavigate: () => void }) {
  const { open } = useSearch();
  const isEn = useIsEnglish();
  return (
    <button
      type="button"
      onClick={() => {
        onNavigate();
        open();
      }}
      className="flex w-full items-center gap-2 rounded-xl border border-border-hairline bg-surface px-3 py-3 text-start text-sm font-medium text-ink-secondary transition-colors hover:border-accent/60 hover:text-ink"
    >
      <Search className="h-4 w-4 text-accent" />
      <span>{isEn ? "Search the whole site" : "ابحث في الموقع كله"}</span>
    </button>
  );
}

export function Navbar() {
  const pathname = usePathname();
  const isEn = useIsEnglish();
  const t = isEn ? D.en : D.ar;
  const [mobileOpen, setMobileOpen] = useState(false);
  const barRef = useRef<HTMLDivElement>(null);
  // The mobile panel is rendered outside <header> (a sticky + backdrop-blurred
  // ancestor would trap a fixed overlay), so its top edge is measured from the
  // navigation bar itself and kept in sync while the page moves.
  const [panelTop, setPanelTop] = useState(72);
  const [mounted, setMounted] = useState(false);
  const [cartPulse, setCartPulse] = useState(false);
  const items = useCartStore((s) => s.items);
  const lastAdded = useCartStore((s) => s.lastAdded);
  const openDrawer = useCartStore((s) => s.openDrawer);

  // Strip the /en prefix so the same component works in both storefronts.
  const bare = pathname?.replace(/^\/en(?=\/|$)/, "") || "/";
  const link = (href: string) => (isEn ? `/en${href === "/" ? "" : href}` : href);

  const isHome = bare === "/" || bare === "";
  const fallbackBackHref = bare.startsWith("/shop/")
    ? link("/shop")
    : bare.startsWith("/bundles/")
      ? link("/bundles")
      : link("/");

  const sectionLabels = isEn
    ? {
        shopDetail: "Menu / Cut details",
        shop: "Main menu",
        bundleDetail: "Boxes / Box details",
        bundles: "Curated boxes",
        checkout: "Checkout",
        ourFarm: "Our farm & quality promise",
        admin: "Admin",
        default: "Browse the store",
      }
    : {
        shopDetail: "المنيو الرئيسي / تفاصيل الصنف",
        shop: "المنيو الرئيسي",
        bundleDetail: "البوكسات والباقات / تفاصيل البوكس",
        bundles: "البوكسات والباقات",
        checkout: "إتمام الطلب",
        ourFarm: "تابع المزرعة والأسئلة الشائعة",
        admin: "لوحة الإدارة",
        default: "تصفّح المتجر",
      };

  const currentSectionLabel = bare.startsWith("/shop/")
    ? sectionLabels.shopDetail
    : bare === "/shop"
      ? sectionLabels.shop
      : bare.startsWith("/bundles/")
        ? sectionLabels.bundleDetail
        : bare === "/bundles"
          ? sectionLabels.bundles
          : bare === "/checkout"
            ? sectionLabels.checkout
            : bare === "/our-farm"
              ? sectionLabels.ourFarm
            : bare === "/admin"
              ? sectionLabels.admin
              : sectionLabels.default;

  const navLinks = isEn
    ? [
        { href: "/", label: "Home" },
        { href: "/bundles", label: "Boxes" },
        { href: "/shop", label: "Main Menu" },
        { href: "/wholesale", label: "Factories & companies" },
        { href: "/our-farm", label: "Follow the Farm" },
      ]
    : [
        { href: "/", label: "الرئيسية" },
        { href: "/bundles", label: "البوكسات" },
        { href: "/shop", label: "المنيو الرئيسي" },
        { href: "/wholesale", label: "المصانع والشركات" },
        { href: "/our-farm", label: "تابع المزرعة" },
      ];

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    setMobileOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (!mobileOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prevOverflow;
    };
  }, [mobileOpen]);

  useEffect(() => {
    if (!mobileOpen) return;
    const measure = () => {
      const rect = barRef.current?.getBoundingClientRect();
      if (rect) setPanelTop(Math.max(0, Math.round(rect.bottom)));
    };
    measure();
    window.addEventListener("scroll", measure, { passive: true });
    window.addEventListener("resize", measure);
    return () => {
      window.removeEventListener("scroll", measure);
      window.removeEventListener("resize", measure);
    };
  }, [mobileOpen]);

  useEffect(() => {
    if (!mobileOpen) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setMobileOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [mobileOpen]);

  useEffect(() => {
    if (!mobileOpen) return;
    const firstLink = document.querySelector<HTMLElement>(
      "#mobile-nav-panel a, #mobile-nav-panel button",
    );
    firstLink?.focus({ preventScroll: true });
  }, [mobileOpen]);

  const toggleMobileMenu = () => {
    if (!mobileOpen) {
      const rect = barRef.current?.getBoundingClientRect();
      if (rect) setPanelTop(Math.max(0, Math.round(rect.bottom)));
    }
    setMobileOpen((prev) => !prev);
  };

  useEffect(() => {
    if (!lastAdded) return;
    setCartPulse(true);
    const timer = window.setTimeout(() => setCartPulse(false), 1600);
    return () => window.clearTimeout(timer);
  }, [lastAdded?.id]);

  const { itemCount } = computeCartSummary(mounted ? items : []);

  /* ── شريط علوي بيختفي مع النزول ويرجع مع الطلوع ──
   * الفكرة: القرار على اتجاه الحركة مش على الموضع، عشان البانر يختفي
   * بعد ~٥٥px نزول ويرجع فورًا مع أول طلوع. البداية دايمًا ظاهر (وضع
   * ‎0), والدالة بتعدّل كلاس على <header> — مفيش إعادة رسم لـ React
   * مع كل بكسل، لأن الـlistener بيشتغل على العشرات من البكسلات.
   *
   * لمسات:
   *  - الحافة السفلية بتختفي مع الشريط؛ اللي بيفضل لما ينزل هو طبقة
   *    تعتيم خفيفة بتخبي المحتوى تحت الساعة (بدون خط قاطع).
   *  - البانر المفتوح شغّال؟ الشريط يفضل ثابت. نفس الحكاية لو الزائر
   *    في الحقل — إخفاء الهيدر في النص مش لطيف.
   *  - نافذة منبثقة (سلة/بحث) شغّالة؟ يعتمد على `mobileOpen` هنا؛
   *    السلة والبحث عندهم طبقة خاصة بيهم فمش بيتأثر.
   *  - `prefers-reduced-motion`: يفضل ظاهر من غير حركة.
   */
  const headerRef = useRef<HTMLElement>(null);
  const [hidden, setHidden] = useState(false);

  useEffect(() => {
    const el = headerRef.current;
    if (!el) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    let lastY = window.scrollY;
    let ticking = false;

    const decide = () => {
      ticking = false;
      const y = window.scrollY;
      const dy = y - lastY;
      // أقل من ٦px = اهتزاز/إيماءة صغيرة، مش قرار اتجاه.
      if (Math.abs(dy) < 6) return;
      lastY = y;

      // لو فيه بانر أو menu مفتوح، أو الحقل مركز، خلّي الشريط مكانه.
      const menuOpen = document.getElementById("mobile-nav-panel") !== null;
      const fieldFocused =
        document.activeElement instanceof HTMLElement &&
        /^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement.tagName);

      if (dy > 0 && y > 56 && !menuOpen && !fieldFocused) setHidden(true);
      else if (dy < 0) setHidden(false);
    };

    const onScroll = () => {
      if (ticking) return;
      ticking = true;
      window.requestAnimationFrame(decide);
    };

    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  // القائمة مفتوحة؟ الشريط يفضل ظاهر — القائمة متثبتة على حافته.
  useEffect(() => {
    if (mobileOpen) setHidden(false);
  }, [mobileOpen]);

  /**
   * Language swap keeps the visitor on the same page (and the same scroll
   * position): /shop → /en/shop, /bundles/family-table → /en/bundles/…
   * Checkout is left alone because it holds a live cart session.
   */
  const localeHref = (() => {
    if (bare.startsWith("/checkout") || bare.startsWith("/admin")) return isEn ? "/" : "/en";
    const target = isEn ? bare : `/en${bare === "/" ? "" : bare}`;
    return target === "" ? "/" : target;
  })();
  const samePageInOtherLanguage = !bare.startsWith("/checkout") && !bare.startsWith("/admin");
  const switchLanguage = () => {
    const y = Math.round(window.scrollY);
    try {
      window.sessionStorage.setItem("hf-scroll-y", String(y));
    } catch {
      /* private mode — the swap still works, only the scroll is lost */
    }
  };

  const LanguageSwitch = ({ full }: { full?: boolean }) => (
    <Link
      href={localeHref}
      onClick={switchLanguage}
      data-keep-scroll={samePageInOtherLanguage ? "1" : undefined}
      aria-label={t.languageAria}
      className={
        full
          ? "inline-flex w-full items-center justify-center gap-2 rounded-xl border border-border-hairline bg-surface px-3 py-3 text-sm font-semibold text-ink transition-colors hover:border-accent/60"
          : "inline-flex h-10 items-center gap-1.5 rounded-xl border border-border-hairline bg-surface px-2.5 text-[11px] font-bold text-ink transition-colors hover:border-accent/60 hover:text-accent"
      }
    >
      <span>{t.language}</span>
    </Link>
  );

  return (
    <>
      <header
        ref={headerRef}
        data-hidden={hidden ? "true" : "false"}
        className="hf-header sticky top-0 z-40 border-b border-border-hairline bg-canvas/85 backdrop-blur-xl"
      >
      <div
        ref={barRef}
        className="mx-auto flex h-[72px] max-w-6xl items-center justify-between gap-2 px-4 sm:px-6"
      >
        <Link
          href={link("/")}
          className="flex shrink-0 items-center gap-2 focus:outline-none"
          aria-label={isEn ? SITE_CONFIG.brandNameEn : SITE_CONFIG.brandNameAr}
        >
          <img
            src="/images/brand/happy-farm-logo.png"
            alt={SITE_CONFIG.brandNameEn}
            width={112}
            height={86}
            decoding="async"
            fetchPriority="high"
            className="h-10 w-auto dark:hidden sm:h-11"
          />
          <img
            src="/images/brand/happy-farm-logo-dark.png"
            alt={SITE_CONFIG.brandNameEn}
            width={112}
            height={86}
            decoding="async"
            fetchPriority="high"
            className="hidden h-10 w-auto dark:block sm:h-11"
          />
        </Link>

        <nav aria-label={isEn ? "Main navigation" : "التنقل الرئيسي"} className="hidden items-center gap-5 lg:flex xl:gap-7">
          {navLinks.map((item) => {
            const isActive =
              item.href === "/"
                ? bare === "/"
                : !item.href.includes("#") && bare.startsWith(item.href);
            return (
              <Link
                key={item.href}
                href={link(item.href)}
                aria-current={isActive ? "page" : undefined}
                className={`whitespace-nowrap text-sm font-medium transition-colors ${
                  isActive
                    ? "font-semibold text-accent"
                    : "text-ink-secondary hover:text-ink"
                }`}
              >
                {item.label}
              </Link>
            );
          })}
        </nav>

        <div className="hidden shrink-0 items-center gap-2 lg:flex">
          <SearchButton />
          <ThemeToggle hideLabel />
          <LanguageSwitch />
          <button
            type="button"
            onClick={openDrawer}
            aria-label={isEn ? "Open shopping cart" : "فتح سلة التسوق"}
            className={`relative inline-flex h-10 shrink-0 items-center gap-2 whitespace-nowrap rounded-xl border px-4 text-xs font-semibold transition-all duration-300 ${
              cartPulse
                ? "scale-105 border-accent bg-accent/15 text-ink shadow-md ring-2 ring-accent/40"
                : "border-border-hairline bg-surface text-ink hover:border-accent/60"
            }`}
          >
            {cartPulse ? (
              <Check className="h-4 w-4 text-accent" />
            ) : (
              <ShoppingBag className="h-4 w-4 text-accent" />
            )}
            <span>{cartPulse ? (isEn ? "Added" : "تمت الإضافة") : t.cartShort}</span>
            {itemCount > 0 && (
              <span
                className={`tabular-price inline-flex h-5 min-w-[20px] items-center justify-center rounded-full bg-accent px-1.5 text-[11px] font-bold text-accent-foreground transition-transform duration-300 ${
                  cartPulse ? "scale-125" : "scale-100"
                }`}
              >
                {itemCount}
              </span>
            )}
          </button>
          <Button href={link("/bundles")} size="sm" className="whitespace-nowrap">
            {t.orderNow}
          </Button>
        </div>

        {/* Phone chrome: search, theme and language are back by the owner's
            request (light + Arabic remains the default). */}
        <div className="flex shrink-0 items-center gap-1.5 lg:hidden">
          <SearchButton compact />
          <div>
            <ThemeToggle hideLabel />
          </div>
          <Link
            href={localeHref}
            onClick={switchLanguage}
            data-keep-scroll={samePageInOtherLanguage ? "1" : undefined}
            aria-label={t.languageAria}
            className="inline-flex h-10 items-center gap-1.5 rounded-full border border-border-hairline bg-surface px-3 text-[11px] font-bold text-ink transition-colors hover:border-accent/60"
          >
            <span className="tracking-wide">{isEn ? "AR" : "EN"}</span>
          </Link>
          <button
            type="button"
            onClick={openDrawer}
            aria-label={isEn ? "Open shopping cart" : "فتح سلة التسوق"}
            className={`relative inline-flex h-10 w-10 items-center justify-center rounded-full border transition-all duration-300 ${
              cartPulse
                ? "scale-110 border-accent bg-accent/15 text-ink ring-2 ring-accent/45"
                : "border-border-hairline bg-surface text-ink"
            }`}
          >
            {cartPulse ? (
              <Check className="h-4 w-4 text-accent" />
            ) : (
              <ShoppingBag className="h-4 w-4 text-accent" />
            )}
            {itemCount > 0 && (
              <span
                className={`tabular-price absolute -left-1 -top-1 inline-flex h-5 min-w-[20px] items-center justify-center rounded-full bg-accent px-1 text-[10px] font-bold text-accent-foreground transition-transform duration-300 ${
                  cartPulse ? "scale-125" : "scale-100"
                }`}
              >
                {itemCount}
              </span>
            )}
          </button>
          <button
            type="button"
            onClick={toggleMobileMenu}
            aria-expanded={mobileOpen}
            aria-controls={mobileOpen ? "mobile-nav-panel" : undefined}
            aria-label={
              mobileOpen
                ? isEn ? "Close menu" : "إغلاق القائمة"
                : isEn ? "Open menu" : "فتح القائمة"
            }
            className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-border-hairline bg-surface text-ink"
          >
            {mobileOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
          </button>
        </div>
      </div>

      {!isHome && !mobileOpen && (
        <div className="border-t border-border-hairline/70 bg-subtle/50">
          <div className="mx-auto flex h-11 max-w-6xl items-center justify-between gap-3 px-4 sm:px-6">
            <BackButton compact fallbackHref={fallbackBackHref} labelAr={t.back} />
            <p className="truncate text-[11px] font-medium text-ink-muted sm:text-xs">
              <Link href={link("/")} className="transition-colors hover:text-accent">
                {t.home}
              </Link>
              <span className="mx-1.5 opacity-60">/</span>
              <span className="text-ink-secondary">{currentSectionLabel}</span>
            </p>
          </div>
        </div>
      )}

      </header>

      {mobileOpen && (
        <>
          <div
            className="fixed inset-x-0 bottom-0 z-40 bg-black/45 lg:hidden"
            style={{ top: panelTop }}
            aria-hidden="true"
            onClick={() => setMobileOpen(false)}
          />
          <div
            className="fixed inset-x-0 z-[45] lg:hidden"
            style={{ top: panelTop }}
            id="mobile-nav-panel"
            role="dialog"
            aria-modal="true"
            aria-label={isEn ? "Mobile navigation" : "التنقل على الهاتف"}
          >
            <div
              className="overflow-y-auto border-t border-border-hairline bg-canvas px-4 pb-6 pt-4 shadow-[0_18px_40px_-12px_rgba(0,0,0,0.45)]"
              style={{ maxHeight: `calc(100dvh - ${panelTop}px)` }}
            >
          <nav
            className="flex flex-col gap-1"
            aria-label={isEn ? "Mobile navigation" : "التنقل على الهاتف"}
          >
            {navLinks.map((item) => {
              const isActive =
                item.href === "/"
                  ? bare === "/"
                  : !item.href.includes("#") && bare.startsWith(item.href);
              return (
                <Link
                  key={item.href}
                  href={link(item.href)}
                  aria-current={isActive ? "page" : undefined}
                  onClick={() => setMobileOpen(false)}
                  className={`rounded-xl px-3 py-3 text-sm font-medium transition-colors ${
                    isActive
                      ? "bg-accent/12 font-bold text-accent"
                      : "text-ink hover:bg-subtle"
                  }`}
                >
                  {item.label}
                </Link>
              );
            })}
          </nav>
          {/* Menu drawer: theme + language restored, and the site search kept
              as the very last item of the list (owner's layout choice). */}
          <div className="mt-4 flex flex-col gap-2 border-t border-border-hairline pt-4">
            <div className="flex items-center justify-between rounded-xl border border-border-hairline bg-surface px-3 py-2.5">
              <span className="text-sm font-medium text-ink-secondary">
                {isEn ? "Theme" : "المظهر"}
              </span>
              <ThemeToggle />
            </div>
            <Button href={link("/bundles")} className="w-full" onClick={() => setMobileOpen(false)}>
              {isEn ? "Browse curated boxes" : "تصفّح البوكسات المنسّقة"}
            </Button>
            <Button
              href={link("/shop")}
              variant="outline"
              className="w-full"
              onClick={() => setMobileOpen(false)}
            >
              {isEn ? "Main menu (38 cuts)" : "المنيو الرئيسي (38 صنفاً)"}
            </Button>
            <LanguageSwitch full />
            <MobileSearchRow onNavigate={() => setMobileOpen(false)} />
          </div>
            </div>
          </div>
        </>
      )}
    </>
  );
}
