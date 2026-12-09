"use client";

import { Fragment, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  ArrowLeft,
  Check,
  ChevronDown,
  LayoutGrid,
  List,
  Minus,
  Plus,
  RefreshCw,
  Scale,
  Search,
  SlidersHorizontal,
} from "lucide-react";
import type { CategoryMeta } from "@/data/products";
import type { Product, ProductCategoryId } from "@/types/store";
import { formatEGP, formatWeightKg } from "@/lib/format";
import { resolveCardSrc } from "@/lib/media";
import { useCartStore } from "@/store/cart";
import { useLiveProducts } from "@/hooks/useLiveProducts";
import { useLocale } from "@/lib/i18n";
import { D } from "@/lib/dictionary";
import {
  CATEGORY_TITLES_EN,
  localizeProduct,
} from "@/lib/locale";

interface ShopCatalogClientProps {
  categories: CategoryMeta[];
  products: Product[];
}

const VALID_CATEGORIES = new Set<string>(["steaks", "artisan", "dairy"]);

/** Short chip labels — the full department name would wrap over the photo. */
const SHORT_CATEGORY_AR: Record<string, string> = {
  steaks: "طـــــازة",
  artisan: "مصنعات",
  dairy: "ألبان ودواجن",
};
const SHORT_CATEGORY_EN: Record<string, string> = {
  steaks: "Fresh",
  artisan: "Ready to cook",
  dairy: "Dairy & poultry",
};
const shortCategoryAr = (c: string) => SHORT_CATEGORY_AR[c] ?? c;
const shortCategoryEn = (c: string) => SHORT_CATEGORY_EN[c] ?? c;

const DEFAULT_PER_KG_WEIGHT = 1;
const MIN_PER_KG_WEIGHT = 1;
const MAX_PER_KG_WEIGHT = 30;
const WEIGHT_STEP_KG = 0.5;

export function ShopCatalogClient({
  categories,
  products,
}: ShopCatalogClientProps) {
  const locale = useLocale();
  const isEn = locale === "en";
  const t = isEn ? D.en : D.ar;
  const searchParams = useSearchParams();
  const urlCategory = searchParams.get("category");
  const defaultCat: "all" | ProductCategoryId =
    urlCategory && VALID_CATEGORIES.has(urlCategory)
      ? (urlCategory as ProductCategoryId)
      : "all";

  const [activeCategory, setActiveCategory] = useState<
    "all" | ProductCategoryId
  >(defaultCat);
  // A site-wide search can deep-link straight into a filtered menu (?q=…).
  const urlQuery = searchParams.get("q") ?? "";
  const [query, setQuery] = useState(urlQuery);
  const [selectedWeights, setSelectedWeights] = useState<Record<string, number>>(
    {}
  );
  // The chosen weight sticks to the cut for the whole visit: after adding, or
  // after coming back from a product page, the stepper must still read 30 kg —
  // not fall back to 1 kg while the badge says «في السلة 30 كجم».
  const weightMemory = useRef<Record<string, number>>({});
  const [mounted, setMounted] = useState(false);
  const [justAddedId, setJustAddedId] = useState<string | null>(null);
  const [weightUpdatedId, setWeightUpdatedId] = useState<string | null>(null);
  const [layout, setLayout] = useState<"grid" | "list">("grid");
  const [layoutReady, setLayoutReady] = useState(false);
  const [collapsedDepartments, setCollapsedDepartments] = useState<string[]>([]);

  // Keep the field in sync when the visitor arrives from another search box.
  useEffect(() => {
    setQuery(urlQuery);
  }, [urlQuery]);

  // Default density: compact list on phones (5+ products per screen, no heavy
  // scrolling) and grid on tablets/desktops. An explicit user choice wins via
  // localStorage — seeded from a cookie set by the header toggle.
  useEffect(() => {
    const saved = window.localStorage.getItem("hf.shop.layout");
    const initial =
      saved === "grid" || saved === "list"
        ? saved
        : window.matchMedia("(max-width: 639px)").matches
          ? "list"
          : "grid";
    setLayout(initial);
    setLayoutReady(true);
  }, []);

  const changeLayout = (next: "grid" | "list") => {
    setLayout(next);
    window.localStorage.setItem("hf.shop.layout", next);
  };

  const liveProductsRaw = useLiveProducts(products);
  const liveProducts = useMemo(
    () => liveProductsRaw.map((p) => localizeProduct(p, locale)),
    [liveProductsRaw, locale]
  );
  const cartItems = useCartStore((s) => s.items);
  const addItem = useCartStore((s) => s.addItem);
  const updateWeight = useCartStore((s) => s.updateWeight);

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    if (urlCategory && VALID_CATEGORIES.has(urlCategory)) {
      setActiveCategory(urlCategory as ProductCategoryId);
    }
  }, [urlCategory]);

  const categoryTitleMap = useMemo(
    () =>
      new Map(
        categories.map((c) => [
          c.id,
          isEn ? CATEGORY_TITLES_EN[c.id] ?? c.titleAr : c.titleAr,
        ])
      ),
    [categories, isEn]
  );

  // Department order everywhere: Fresh (طـــــازة) → Ready to cook (مصنعات) → Dairy.
  const DEPARTMENT_ORDER: Record<string, number> = { steaks: 0, artisan: 1, dairy: 2 };
  const byDepartment = (a: Product, b: Product) =>
    (DEPARTMENT_ORDER[a.category] ?? 9) - (DEPARTMENT_ORDER[b.category] ?? 9);

  const filteredProducts = useMemo(() => {
    const q = query.trim().toLowerCase();
    return liveProducts.filter((p) => {
      const matchesCat =
        activeCategory === "all" || p.category === activeCategory;
      if (!matchesCat) return false;
      if (!q) return true;
      return (
        p.nameAr.toLowerCase().includes(q) ||
        (p.nameEn && p.nameEn.toLowerCase().includes(q)) ||
        p.shortDescAr.toLowerCase().includes(q)
      );
    })
    .sort(byDepartment);
  }, [liveProducts, activeCategory, query]);

  // The cart line already in the basket (one line per cut).
  const cartLineFor = (productId: string) =>
    cartItems.find((ci) => ci.refId === productId);

  /**
   * "Change weight" state: the shopper moved the card stepper to a weight that
   * differs from what is already in the cart. Nothing is written to the cart
   * until they confirm with the button.
   */
  const isWeightChanged = (productId: string, chosenWeight: number) => {
    const line = cartLineFor(productId);
    if (!line) return false;
    if (typeof line.weightKg !== "number") return false;
    return line.weightKg !== chosenWeight;
  };

  const handleChangeWeight = (product: Product) => {
    const line = cartLineFor(product.id);
    if (!line) return;
    const parseCut = (summary: string) => summary.split(" • ").slice(1).join(" • ");
    const chosenWeight =
      selectedWeights[product.id] ?? line.weightKg ?? DEFAULT_PER_KG_WEIGHT;
    const unitText = formatWeightKg(chosenWeight, locale);
    const cut = parseCut(line.variantSummaryAr);
    updateWeight(
      line.uid,
      chosenWeight,
      `${unitText}${cut ? ` • ${cut}` : ""}`
    );
    setWeightUpdatedId(product.id);
    window.setTimeout(() => {
      setWeightUpdatedId((curr) => (curr === product.id ? null : curr));
    }, 1600);
  };

  const handleQuickAdd = (product: Product) => {
    const defaultCut =
      (isEn ? product.cutOptions[0]?.labelEn : product.cutOptions[0]?.labelAr) ||
      (isEn ? "Standard cut" : "تقطيع قياسي");
    const isPerKg = product.pricingMode === "per_kg";
    const chosenWeight = isPerKg
      ? selectedWeights[product.id] ?? DEFAULT_PER_KG_WEIGHT
      : 1;
    const unitText = isPerKg
      ? formatWeightKg(chosenWeight, locale)
      : `1 ${product.unitLabelAr}`;
    const calculatedUnitPrice =
      product.priceEgp !== null
        ? Math.round(product.priceEgp * chosenWeight)
        : null;

    addItem(
      {
        // One cart line per cut: the weight lives in the line and the latest
        // weight always wins (see addItem in the cart store).
        uid: `product:${product.id}`,
        kind: "product",
        refId: product.id,
        slug: product.slug,
        nameAr: product.nameAr,
        variantSummaryAr: `${unitText} • ${defaultCut}`,
        unitPriceEgp: calculatedUnitPrice,
        isMarketRate: product.pricingMode === "daily_market_rate",
        weightKg: isPerKg ? chosenWeight : undefined,
        perKgPriceEgp: isPerKg ? product.priceEgp : null,
      },
      1,
      { openDrawer: false }
    );
    setJustAddedId(product.id);
    window.setTimeout(() => {
      setJustAddedId((curr) => (curr === product.id ? null : curr));
    }, 1500);
  };

  const adjustWeight = (productId: string, delta: number) => {
    setSelectedWeights((prev) => {
      const current = prev[productId] ?? DEFAULT_PER_KG_WEIGHT;
      const next = Math.min(
        MAX_PER_KG_WEIGHT,
        Math.max(MIN_PER_KG_WEIGHT, Math.round((current + delta) * 2) / 2)
      );
      weightMemory.current[productId] = next;
      return { ...prev, [productId]: next };
    });
  };

  // The stepper follows the cart: a cut already in the basket reopens at the
  // weight the shopper actually ordered, and a chosen weight survives paging.
  useEffect(() => {
    if (!mounted) return;
    setSelectedWeights((prev) => {
      const next = { ...prev };
      let changed = false;
      for (const item of cartItems) {
        if (typeof item.weightKg !== "number") continue;
        if (next[item.refId] !== undefined) continue;
        next[item.refId] = weightMemory.current[item.refId] ?? item.weightKg;
        changed = true;
      }
      return changed ? next : prev;
    });
  }, [mounted, cartItems]);


  const renderListRow = (product: Product) => {
    const src = resolveCardSrc(product.imagePath);
    const isPerKg = product.pricingMode === "per_kg";
    const chosenWeight = isPerKg
      ? selectedWeights[product.id] ?? DEFAULT_PER_KG_WEIGHT
      : 1;
    const livePrice =
      product.priceEgp !== null
        ? Math.round(product.priceEgp * chosenWeight)
        : null;
    // The card badge speaks the same language as the cart line: total kilos
    // for per-kg cuts (½ kg steps), plain packs for fixed items.
    const inCartCount = mounted
      ? cartItems
          .filter((ci) => ci.refId === product.id)
          .reduce(
            (sum, ci) =>
              sum + ci.quantity * (typeof ci.weightKg === "number" ? ci.weightKg : 1),
            0
          )
      : 0;
    const isJustAdded = justAddedId === product.id;

    return (
      <article
        key={product.id}
        className="liquid-card group flex flex-row items-stretch hover:-translate-y-0.5"
      >
        <div className="relative aspect-square w-[86px] shrink-0 overflow-hidden sm:w-[104px]">
          <Link href={`/shop/${product.slug}`} className="block h-full w-full">
            {src ? (
              <img
                src={src}
                alt={product.nameAr}
                loading="lazy"
                decoding="async"
                className="h-full w-full object-cover object-center transition-transform duration-700 group-hover:scale-105"
              />
            ) : (
              <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-[#27201B] to-[#120F0D]">
                <img
                  src="/images/brand/happy-farm-logo-dark.png"
                  alt=""
                  aria-hidden="true"
                  className="h-8 w-auto opacity-60"
                />
              </div>
            )}
          </Link>
        </div>

        <div className="relative z-10 flex min-w-0 flex-1 flex-col justify-center gap-1 px-2.5 py-2 sm:px-3.5">
          <div className="flex items-center gap-1.5">
            <Link href={`/shop/${product.slug}`} className="min-w-0 flex-1">
              <p className="line-clamp-1 font-serif text-[13px] font-bold leading-tight text-[#FAF6EE] transition-colors group-hover:text-[#E2C584] sm:text-[15px]">
                {product.nameAr}
              </p>
            </Link>
            {product.badgeAr && (
              <span className="shrink-0 rounded bg-oxblood/85 px-1 py-px text-[8px] font-semibold text-[#FFF8F2]">
                {product.badgeAr}
              </span>
            )}
          </div>

          <div className="flex items-end justify-between gap-1.5">
            <div className="min-w-0">
              <p className="tabular-price font-serif text-[14px] font-bold leading-none text-[#FAF6EE] sm:text-[16px]">
                {livePrice !== null ? formatEGP(livePrice, locale) : t.shopDailyPrice}
              </p>
              <p className="mt-0.5 truncate text-[8.5px] leading-tight text-[#A89D8E]">
                {livePrice !== null
                  ? isPerKg
                    ? `${t.shopWeightFor} ${formatWeightKg(chosenWeight, locale)} · ${t.shopPerKg} ${formatEGP(product.priceEgp!, locale)}`
                    : `${t.shopEach} ${product.unitLabelAr}`
                  : t.shopPriceByPhone}
              </p>
            </div>

            <div className="flex shrink-0 items-center gap-1">
              {isPerKg && product.priceEgp !== null && (
                <div
                  className="flex shrink-0 items-center gap-0.5 rounded-md border border-[#D8B66C]/25 bg-white/[0.04] px-0.5 py-0.5"
                  aria-label={`${t.weightLabel}: ${product.nameAr}`}
                >
                  <button
                    type="button"
                    onClick={() => adjustWeight(product.id, WEIGHT_STEP_KG)}
                    disabled={chosenWeight >= MAX_PER_KG_WEIGHT}
                    aria-label={`${t.weightIncrease}: ${product.nameAr}`}
                    className="grid h-6 w-6 place-items-center rounded border border-[#D8B66C]/35 bg-[#D8B66C]/15 text-[#F5DFA8] active:scale-95 disabled:opacity-30"
                  >
                    <Plus className="h-2.5 w-2.5" />
                  </button>
                  <span className="tabular-price min-w-[30px] text-center text-[9.5px] font-bold text-[#FAF6EE]">
                    {formatWeightKg(chosenWeight, locale)}
                  </span>
                  <button
                    type="button"
                    onClick={() => adjustWeight(product.id, -WEIGHT_STEP_KG)}
                    disabled={chosenWeight <= MIN_PER_KG_WEIGHT}
                    aria-label={`${t.weightDecrease}: ${product.nameAr}`}
                    className="grid h-6 w-6 place-items-center rounded border border-white/15 bg-white/[0.05] text-[#E5DDD0] active:scale-95 disabled:opacity-25"
                  >
                    <Minus className="h-2.5 w-2.5" />
                  </button>
                </div>
              )}

              {product.inStock ? (
                <button
                  type="button"
                  onClick={() =>
                    isPerKg && isWeightChanged(product.id, chosenWeight)
                      ? handleChangeWeight(product)
                      : handleQuickAdd(product)
                  }
                  aria-label={`${t.shopAddToCart}: ${product.nameAr}`}
                  className={`inline-flex h-7 shrink-0 items-center gap-1 rounded-lg px-2 text-[10px] font-bold transition-all active:scale-95 ${
                    isJustAdded
                      ? "bg-emerald-600 text-white"
                      : inCartCount > 0
                        ? "border border-[#D8B66C]/60 bg-[#D8B66C]/18 text-[#F5DFA8]"
                        : "btn-champagne"
                  }`}
                >
                  {isJustAdded ? (
                    <Check className="h-3 w-3" />
                  ) : (
                    <Plus className="h-3 w-3" />
                  )}
                  <span>
                    {/* Same rule as the grid: a different weight on the stepper
                        waits for a tap on «تغيير الوزن» before touching the cart. */}
                    {isPerKg && isWeightChanged(product.id, chosenWeight)
                      ? `${t.shopChangeWeight} ${formatWeightKg(chosenWeight, locale)}`
                      : inCartCount > 0
                        ? `${isEn ? "In cart " : "في السلة "}${
                            isPerKg ? formatWeightKg(inCartCount, locale) : inCartCount
                          }`
                        : isEn
                          ? "Add"
                          : "أضف"}
                  </span>
                </button>
              ) : (
                <span className="shrink-0 rounded-lg border border-white/15 px-1.5 py-1 text-[9px] text-white/55">
                  {isEn ? "Sold out" : "نفذت"}
                </span>
              )}
            </div>
          </div>
        </div>
      </article>
    );
  };

  /**
   * Department band shown before the first card of each department when the
   * full menu is on screen, so «طـــــازة» always leads and «مصنعات» follows.
   */
  /**
   * Cards drawn right now. A collapsed department keeps exactly one card — the
   * first one — because that card carries the department band the visitor taps
   * to reopen it; every other card in that department is skipped.
   */
  const visibleProducts = useMemo(() => {
    const firstOfDepartment = new Map<string, string>();
    for (const product of filteredProducts) {
      if (!firstOfDepartment.has(product.category)) {
        firstOfDepartment.set(product.category, product.id);
      }
    }
    return filteredProducts.filter(
      (p) =>
        !collapsedDepartments.includes(p.category) ||
        firstOfDepartment.get(p.category) === p.id
    );
  }, [filteredProducts, collapsedDepartments]);

  const toggleDepartment = (category: string) =>
    setCollapsedDepartments((prev) =>
      prev.includes(category) ? prev.filter((c) => c !== category) : [...prev, category]
    );

  const DepartmentHeading = ({
    product,
    previous,
    showAll,
    count,
  }: {
    product: Product;
    previous?: Product;
    showAll: boolean;
    count: number;
  }) => {
    if (!showAll || previous?.category === product.category) return null;
    const labels: Record<string, { ar: string; en: string }> = {
      steaks: { ar: "طـــــازة", en: "Fresh" },
      artisan: { ar: "مصنعات", en: "Ready to cook" },
      dairy: { ar: "ألبان وعسل ودواجن طازة", en: "Dairy, honey & fresh poultry" },
    };
    const label = labels[product.category];
    if (!label) return null;
    const collapsed = collapsedDepartments.includes(product.category);
    return (
      <button
        type="button"
        onClick={() => toggleDepartment(product.category)}
        aria-expanded={!collapsed}
        aria-controls={`department-${product.category}`}
        className="col-span-full mb-0.5 mt-3 flex items-center justify-between gap-3 rounded-xl border border-border-hairline bg-subtle/60 px-3 py-2.5 text-start transition-colors hover:border-accent/50 first:mt-0"
      >
        <span className="inline-flex items-center gap-2">
          <span className="font-serif text-[15px] font-bold text-ink sm:text-lg">
            {isEn ? label.en : label.ar}
          </span>
          <span className="tabular-price text-[10.5px] font-semibold text-ink-muted">
            {count} {isEn ? "items" : "صنف"}
          </span>
        </span>
        <ChevronDown
          className={`h-4 w-4 shrink-0 text-accent transition-transform ${collapsed ? "rotate-180" : ""}`}
        />
      </button>
    );
  };

  return (
    <div className="mx-auto max-w-7xl px-3 pb-28 pt-4 sm:px-6 sm:pt-6 lg:px-8">
      {/* Header — compact on mobile so the catalog starts above the fold */}
      <div className="mx-auto max-w-2xl text-center">
        <p className="text-[11px] font-semibold tracking-wider text-accent sm:text-xs">
          {isEn ? "Happy Farm departments" : "أقسام دار المزرعة السعيدة"}
        </p>
        {/* The page-level <h1> is server-rendered in app/shop/page.tsx. */}
        <h2 className="mt-1 font-serif text-[22px] font-bold leading-tight text-ink sm:mt-1.5 sm:text-2xl lg:text-3xl">
          {t.shopTitle}
        </h2>
        {/* The scale rule: half-kilo steps, final price on the butcher's scale */}
        <p className="mx-auto mt-2 flex max-w-xl items-start justify-center gap-1.5 rounded-lg bg-subtle/70 px-3 py-1.5 text-[10.5px] leading-relaxed text-ink-secondary sm:text-[11px]">
          <Scale className="mt-0.5 h-3 w-3 shrink-0 text-accent" />
          <span>
            {isEn
              ? "Sold by the kilo in ½ kg steps — final price follows the butcher's scale."
              : "البيع بالكيلو بخطوات ½ كجم — والسعر النهائي على ميزان الجزار."}
          </span>
        </p>
      </div>

      {/* Search + Category Pills */}
      <div className="mt-4 space-y-3 sm:mt-5 sm:space-y-3">
        <div className="mx-auto max-w-xl">
          <label htmlFor="catalog-search" className="sr-only">
            {t.shopSearchLabel}
          </label>
          <div className="relative">
            <Search className="pointer-events-none absolute right-4 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-muted" />
            <input
              id="catalog-search"
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={t.shopSearchPlaceholder}
              className="h-11 w-full rounded-full border border-border-hairline bg-surface pr-11 pl-4 text-[13px] text-ink placeholder:text-ink-muted focus:border-accent focus:outline-none sm:h-10 sm:text-[13px]"
            />
          </div>
        </div>

        {/* Horizontally scrollable single-row strip on mobile / centered wrap on tablet+ */}
        <div
          role="tablist"
          aria-label={isEn ? "Menu categories" : "أقسام المنيو"}
          className="no-scrollbar -mx-3 flex flex-nowrap items-center gap-2 overflow-x-auto px-3 pb-1 sm:mx-0 sm:flex-wrap sm:justify-center sm:overflow-visible sm:px-0"
        >
          <button
            type="button"
            role="tab"
            aria-selected={activeCategory === "all"}
            onClick={() => setActiveCategory("all")}
            className={`min-h-[34px] shrink-0 whitespace-nowrap rounded-full border px-3 text-[11.5px] font-semibold transition-all sm:min-h-[32px] sm:px-3.5 sm:text-[12px] ${
              activeCategory === "all"
                ? "border-accent bg-accent text-accent-foreground"
                : "border-border-hairline bg-surface text-ink-secondary hover:border-ink/40 hover:text-ink"
            }`}
          >
            {t.shopAll} ({liveProducts.length})
          </button>
          {categories.map((cat) => {
            const count = liveProducts.filter(
              (p) => p.category === cat.id
            ).length;
            const isSelected = activeCategory === cat.id;
            return (
              <button
                key={cat.id}
                type="button"
                role="tab"
                aria-selected={isSelected}
                onClick={() => setActiveCategory(cat.id)}
                className={`min-h-[34px] shrink-0 whitespace-nowrap rounded-full border px-3 text-[11.5px] font-semibold transition-all sm:min-h-[32px] sm:px-3.5 sm:text-[12px] ${
                  isSelected
                    ? "border-accent bg-accent text-accent-foreground"
                    : "border-border-hairline bg-surface text-ink-secondary hover:border-ink/40 hover:text-ink"
                }`}
              >
                {isEn ? CATEGORY_TITLES_EN[cat.id] ?? cat.titleAr : cat.titleAr} ({count})
              </button>
            );
          })}
        </div>
      </div>

      {/* Results Count */}
      <div className="mt-4 flex flex-wrap items-center justify-between gap-2 text-[11px] text-ink-muted sm:mt-4 sm:text-xs">
        <span className="inline-flex items-center gap-1.5">
          <SlidersHorizontal className="h-3.5 w-3.5" />
          <span>
            {t.shopShowing} {filteredProducts.length} {t.shopItems}
          </span>
        </span>
        <div className="flex items-center gap-3">
          <Link
            href="/bundles"
            className="font-semibold text-ink underline decoration-border-hairline underline-offset-4 hover:text-accent"
          >
            {t.shopSaveMore}
          </Link>
          <div
            role="group"
            aria-label={t.shopLayout}
            className="flex items-center gap-0.5 rounded-full border border-border-hairline bg-surface p-0.5"
          >
            <button
              type="button"
              onClick={() => changeLayout("grid")}
              aria-pressed={layout === "grid"}
              aria-label={t.shopGrid}
              className={`grid h-6 w-6 place-items-center rounded-full transition-colors ${
                layout === "grid"
                  ? "bg-accent text-accent-foreground"
                  : "text-ink-muted hover:text-ink"
              }`}
            >
              <LayoutGrid className="h-3 w-3" />
            </button>
            <button
              type="button"
              onClick={() => changeLayout("list")}
              aria-pressed={layout === "list"}
              aria-label={t.shopList}
              className={`grid h-6 w-6 place-items-center rounded-full transition-colors ${
                layout === "list"
                  ? "bg-accent text-accent-foreground"
                  : "text-ink-muted hover:text-ink"
              }`}
            >
              <List className="h-3 w-3" />
            </button>
          </div>
        </div>
      </div>

      {/* Product Grid — Seamless Liquid Glass + Silk Melt Cards */}
      {filteredProducts.length === 0 ? (
        <div className="mt-8 rounded-[26px] border border-border-hairline bg-surface px-6 py-14 text-center">
          <p className="font-serif text-xl font-bold text-ink">
            {t.shopNoResults}
          </p>
          <p className="mt-2 text-sm text-ink-secondary">
            {t.shopNoResultsBody}
          </p>
          <button
            type="button"
            onClick={() => {
              setQuery("");
              setActiveCategory("all");
              setCollapsedDepartments([]);
            }}
            className="mt-5 rounded-full border border-border-hairline bg-subtle px-5 py-2.5 text-xs font-semibold text-ink hover:border-ink/40"
          >
            {t.shopShowAll}
          </button>
        </div>
      ) : (
        <div
          className={
            layout === "list"
              ? "mt-3 flex flex-col gap-1.5 sm:mt-4 sm:gap-2"
              : "mt-4 grid grid-cols-2 gap-2.5 sm:mt-4 sm:grid-cols-3 sm:gap-3.5 lg:grid-cols-4 xl:grid-cols-5"
          }
        >
          {layout === "list"
            ? filteredProducts.map((product, index) => {
                const isFirstOfDepartment =
                  filteredProducts[index - 1]?.category !== product.category;
                if (collapsedDepartments.includes(product.category) && !isFirstOfDepartment) {
                  return null;
                }
                return (
                <Fragment key={product.id}>
                  <DepartmentHeading
                    product={product}
                    previous={filteredProducts[index - 1]}
                    showAll={activeCategory === "all" && !query.trim()}
                    count={filteredProducts.filter((p) => p.category === product.category).length}
                  />
                  {isFirstOfDepartment && collapsedDepartments.includes(product.category)
                    ? null
                    : renderListRow(product)}
                </Fragment>
                );
              })
            : filteredProducts.map((product, index) => {
            const src = resolveCardSrc(product.imagePath);
            const belowCollapsed = collapsedDepartments.includes(product.category);
            const isPerKg = product.pricingMode === "per_kg";
            const chosenWeight = isPerKg
              ? selectedWeights[product.id] ?? DEFAULT_PER_KG_WEIGHT
              : 1;
            const livePrice =
              product.priceEgp !== null
                ? Math.round(product.priceEgp * chosenWeight)
                : null;

            if (belowCollapsed) {
              // Collapsed department: its band stays (so it can be reopened) and
              // every card underneath it is skipped.
              const isFirstOfDepartment =
                filteredProducts[index - 1]?.category !== product.category;
              if (!isFirstOfDepartment) return null;
              return (
                <div key={`head-${product.category}`} className="col-span-full">
                  <DepartmentHeading
                    product={product}
                    previous={filteredProducts[index - 1]}
                    showAll={activeCategory === "all" && !query.trim()}
                    count={filteredProducts.filter((p) => p.category === product.category).length}
                  />
                </div>
              );
            }
            return (
              <Fragment key={product.id}>
              <DepartmentHeading
                product={product}
                previous={filteredProducts[index - 1]}
                showAll={activeCategory === "all" && !query.trim()}
                count={filteredProducts.filter((p) => p.category === product.category).length}
              />
              <article
                className="liquid-card group flex flex-col hover:-translate-y-1"
              >
                {/* Photo Frame — native 3:2 (crop-free) */}
                <div className="relative aspect-[3/2] w-full overflow-hidden sm:aspect-[16/10]">
                  {src ? (
                    <Link
                      href={`/shop/${product.slug}`}
                      className="block h-full w-full"
                    >
                      <img
                        src={src}
                        alt={product.nameAr}
                        loading="lazy"
                        decoding="async"
                        className="h-full w-full object-cover object-center transition-transform duration-700 will-change-transform group-hover:scale-[1.05]"
                      />
                    </Link>
                  ) : (
                    <div className="flex h-full w-full flex-col items-center justify-center bg-gradient-to-br from-[#27201B] via-[#1B1613] to-[#120F0D] text-center">
                      <img
                        src="/images/brand/happy-farm-logo-dark.png"
                        alt=""
                        aria-hidden="true"
                        className="h-12 w-auto opacity-60"
                      />
                    </div>
                  )}

                  <div className="luxury-photo-melt pointer-events-none absolute -bottom-px inset-x-0 top-0" />

                  {/* Quiet Luxury Top Corner Pills — grid view only */}
                  <div className="absolute inset-x-0 top-0 z-10 flex items-center justify-between gap-1 p-2 sm:gap-2 sm:p-3.5">
                    <span
                      className={`max-w-[58%] truncate rounded-md px-2 py-[3px] text-[9.5px] font-semibold leading-tight shadow-[0_2px_10px_rgba(0,0,0,0.6)] backdrop-blur-[2px] sm:max-w-[unset] sm:rounded-lg sm:px-2.5 sm:py-1 sm:text-[10.5px] ${
                        product.badgeAr
                          ? "bg-[#5E1512]/95 text-[#FFE9D8] ring-1 ring-white/10"
                          : "bg-[#1C1713]/95 text-[#E7D6AE] ring-1 ring-[#D8B66C]/30"
                      }`}
                    >
                      {product.badgeAr ||
                        (isEn
                          ? shortCategoryEn(product.category)
                          : shortCategoryAr(product.category))}
                    </span>

                    <Link
                      href={`/shop/${product.slug}`}
                      aria-label={`${t.shopCut}: ${product.nameAr}`}
                      className="glass-pill hidden items-center gap-1 rounded-lg px-3 py-1 text-[10.5px] font-medium transition-colors hover:border-[#D8B66C]/50 hover:text-[#F5DFA8] sm:inline-flex"
                    >
                      <span>{t.shopCut}</span>
                      <ArrowLeft className="h-3 w-3" />
                    </Link>
                  </div>
                </div>

                {/* Borderless Continuous Velvet Body (Zero Nested Inner Box) */}
                <div className="relative z-10 flex flex-1 flex-col justify-between px-2.5 pb-2.5 pt-1 sm:px-3.5 sm:pb-3 sm:pt-1.5">
                  <div>
                    <Link href={`/shop/${product.slug}`} className="block">
                      <h3 className="line-clamp-1 font-serif text-[13px] font-bold leading-snug text-[#FFFDF8] [text-shadow:0_1px_10px_rgba(0,0,0,0.65)] transition-colors group-hover:text-[#E2C584] sm:text-[15px] lg:text-base">
                        {product.nameAr}
                      </h3>
                    </Link>
                    <p className="mt-0.5 hidden line-clamp-2 text-[11px] leading-snug text-[#CFC5B6] sm:block">
                      {product.shortDescAr}
                    </p>

                    {/* Royal 0.5 kg Stepper (Auto-Starts at 2 kg with 40px − / + Touch Targets) */}
                    {isPerKg && product.priceEgp !== null && (
                      <div
                        className="mt-1 flex items-center justify-between gap-0.5 rounded-lg border border-[#D8B66C]/25 bg-white/[0.04] p-0.5 sm:mt-2 sm:gap-1 sm:rounded-lg sm:p-1"
                        aria-label={`${t.weightLabel}: ${product.nameAr}`}
                      >
                        <button
                          type="button"
                          onClick={() => adjustWeight(product.id, WEIGHT_STEP_KG)}
                          disabled={chosenWeight >= MAX_PER_KG_WEIGHT}
                          aria-label={`${t.weightIncrease}: ${product.nameAr}`}
                          className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-md border border-[#D8B66C]/35 bg-[#D8B66C]/15 text-[#F5DFA8] transition-all hover:bg-[#D8B66C] hover:text-[#14100C] active:scale-95 disabled:opacity-35 sm:h-8 sm:w-8 sm:rounded-md"
                        >
                          <Plus className="h-3 w-3" />
                        </button>

                        <div className="min-w-0 text-center">
                          <span className="tabular-price block text-[10.5px] font-bold leading-tight text-[#FFFDF8] sm:text-xs">
                            {formatWeightKg(chosenWeight, locale)}
                          </span>
                          <span className="tabular-price hidden text-[10px] text-[#C4BAAB] sm:block">
                            {t.shopPerKg} {formatEGP(product.priceEgp, locale)} · {isEn ? "½ kg steps" : "½ كجم"}
                          </span>
                        </div>

                        <button
                          type="button"
                          onClick={() =>
                            adjustWeight(product.id, -WEIGHT_STEP_KG)
                          }
                          disabled={chosenWeight <= MIN_PER_KG_WEIGHT}
                          aria-label={`${t.weightDecrease}: ${product.nameAr}`}
                          className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-md border border-white/15 bg-white/[0.05] text-[#E5DDD0] transition-all hover:border-[#D8B66C]/50 hover:text-[#F5DFA8] active:scale-95 disabled:opacity-30 sm:h-8 sm:w-8 sm:rounded-md"
                        >
                          <Minus className="h-3 w-3" />
                        </button>
                      </div>
                    )}
                  </div>

                  {/*
                    Price + CTA must never collide: the row wraps, the price box
                    may shrink, and the long badge («في السلة 30 كجم») sits on its
                    own line instead of squeezing the number.
                  */}
                  <div className="mt-1.5 flex flex-wrap items-center justify-between gap-x-1.5 gap-y-1.5 border-t border-[#D8B66C]/15 pt-1.5 sm:mt-2.5 sm:gap-x-2 sm:pt-2.5">
                    {/* The price keeps its own width; if both do not fit, the
                        badge wraps to the next line instead of clipping the number. */}
                    <div className="min-w-0 shrink-0">
                      <p className="tabular-price truncate font-serif text-[15px] font-bold leading-none text-[#FAF6EE] sm:text-lg lg:text-xl">
                        {livePrice !== null
                          ? formatEGP(livePrice, locale)
                          : t.shopDailyPrice}
                      </p>
                      <p className="mt-0.5 hidden truncate text-[8.5px] text-[#A89D8E] sm:mt-1 sm:block sm:text-[10.5px]">
                        {livePrice !== null
                          ? isPerKg
                            ? `${t.shopWeightFor} ${formatWeightKg(chosenWeight, locale)}`
                            : `${t.shopEach} ${product.unitLabelAr}`
                          : t.shopPriceByPhone}
                      </p>
                    </div>

                    {product.inStock ? (() => {
                      // Badge = how much of this cut is in the cart right now:
                      // kilos for per-kg cuts, unit count for fixed packs.
                      const inCartCount = mounted
                        ? cartItems
                            .filter((ci) => ci.refId === product.id)
                            .reduce(
                              (s, ci) =>
                                s + ci.quantity * (typeof ci.weightKg === "number" ? ci.weightKg : 1),
                              0
                            )
                        : 0;
                      const isJustAdded = justAddedId === product.id;
                      const weightChanged = isPerKg && isWeightChanged(product.id, chosenWeight);
                      const weightUpdated = weightUpdatedId === product.id;
                      return (
                        <button
                          type="button"
                          onClick={() =>
                            weightChanged ? handleChangeWeight(product) : handleQuickAdd(product)
                          }
                          aria-label={
                            weightChanged
                              ? `${t.shopChangeWeight}: ${product.nameAr} → ${formatWeightKg(chosenWeight, locale)}`
                              : `${t.shopAddToCart}: ${product.nameAr}`
                          }
                          className={`inline-flex h-8 shrink-0 items-center justify-center gap-1 whitespace-nowrap rounded-lg px-2.5 text-[10.5px] font-bold transition-all active:scale-95 sm:h-8 sm:gap-1 sm:px-3 sm:text-[11px] ${
                            weightChanged
                              ? "border border-[#E2C584] bg-[#E2C584] text-[#14100C] shadow-[0_0_0_3px_rgba(216,182,108,0.18)]"
                              : weightUpdated || isJustAdded
                                ? "bg-emerald-600 text-white"
                                : inCartCount > 0
                                  ? "border border-[#D8B66C]/60 bg-[#D8B66C]/18 text-[#F5DFA8] hover:bg-[#D8B66C] hover:text-[#14100C]"
                                  : "btn-champagne"
                          }`}
                        >
                          {weightChanged ? (
                            <>
                              <RefreshCw className="h-3 w-3 sm:h-3.5 sm:w-3.5" />
                              <span>{t.shopChangeWeight}</span>
                              <span className="tabular-price opacity-80">
                                {formatWeightKg(chosenWeight, locale)}
                              </span>
                            </>
                          ) : weightUpdated || isJustAdded ? (
                            <>
                              <Check className="h-3 w-3 sm:h-3.5 sm:w-3.5" />
                              <span>{t.shopAdded}</span>
                            </>
                          ) : inCartCount > 0 ? (
                            <>
                              <Check className="h-3 w-3 text-[#D8B66C] sm:h-3.5 sm:w-3.5" />
                              {/* No parentheses: in an RTL line they mirror and read
                                  backwards («كجم)30»), so label it in words. */}
                              <span className="tabular-price">
                                {isEn ? "In cart " : "في السلة "}
                                {isPerKg ? formatWeightKg(inCartCount, locale) : inCartCount}
                              </span>
                            </>
                          ) : (
                            <>
                              <Plus className="h-3 w-3 sm:h-3.5 sm:w-3.5" />
                              <span>{t.shopAddToCart}</span>
                            </>
                          )}
                        </button>
                      );
                    })() : (
                      <span className="inline-flex h-8 items-center justify-center rounded-lg border border-white/15 bg-white/[0.04] px-2 text-[10px] font-medium text-white/55 sm:h-10 sm:rounded-xl sm:px-3.5 sm:text-[11px]">
                        {t.shopOutOfStock}
                      </span>
                    )}
                  </div>
                </div>
              </article>
              </Fragment>
              );
            })}
        </div>
      )}
    </div>
  );
}
