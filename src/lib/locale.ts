import type { Bundle, Product, ProductCategoryId } from "@/types/store";
import { PRODUCTS_EN } from "@/data/i18n/products.en";
import { BUNDLES_EN } from "@/data/i18n/bundles.en";
import { cutLabelEn } from "@/data/i18n/cutLabels.en";

export type Locale = "ar" | "en";

export const CATEGORY_TITLES_EN: Record<ProductCategoryId, string> = {
  steaks: "Steaks, Grills, Roasts & Everyday Baladi Beef",
  artisan: "Ready-to-Cook Butchery, Offal & Heritage Cuts",
  dairy: "Dairy & Pure Honey, plus Fresh Poultry (Daily Market)",
};

export const CATEGORY_SUBTITLES_EN: Record<ProductCategoryId, string> = {
  steaks:
    "Tenderloin, ribeye and escalope for the grill and oven, plus shank, stew beef and daily mince",
  artisan:
    "Hawawshi, sausage, kofta and mombar with our farm blend, plus liver, trotters and tagines",
  dairy:
    "Pure farm butter and honey, plus baladi chicken and escalope at today's market price",
};

/** Tell other components which language dictionary to use. */
export function isEnglish(locale: Locale) {
  return locale === "en";
}

/**
 * Localised product view. Prices / stock / pricing mode are untouched — only
 * the display strings change, so cart maths stays identical in both languages.
 */
export function localizeProduct(product: Product, locale: Locale): Product {
  if (locale === "ar") return product;
  const en = PRODUCTS_EN[product.id];
  if (!en) {
    return {
      ...product,
      nameAr: product.nameEn ?? product.nameAr,
      shortDescAr: "",
      badgeAr: undefined,
      unitLabelAr: "kg",
    };
  }
  return {
    ...product,
    nameAr: en.nameEn,
    shortDescAr: en.shortDescEn,
    badgeAr: en.badgeEn,
    unitLabelAr: en.unitEn,
  };
}

/** Localised bundle view — same prices, same savings, English copy. */
export function localizeBundle(bundle: Bundle, locale: Locale): Bundle {
  if (locale === "ar") return bundle;
  const en = BUNDLES_EN[bundle.id];
  if (!en) return bundle;
  return {
    ...bundle,
    nameAr: en.nameEn,
    kickerAr: en.kickerEn,
    summaryAr: en.summaryEn,
    shortAr: en.shortEn,
    whoIsItForAr: en.whoIsItForEn,
    highlightsAr: en.highlightsEn,
    sizes: bundle.sizes.map((size, index) => {
      const override = en.sizesEn?.[size.totalWeightKg];
      return {
        ...size,
        sizeLabelAr:
          override?.label ??
          (index === 0
            ? en.sizeLabelEn
            : `${size.totalWeightKg} kg` +
              (size.sizeLabelAr.includes("زبدة") ? " + butter & honey" : "")),
        servingsNoteAr:
          override?.note ??
          (index === 0 ? en.servingsNoteEn : size.servingsNoteAr),
      };
    }),
  };
}

/** Cut-option label in the requested language (falls back to the Arabic label). */
export function cutLabel(
  option: { labelAr: string; labelEn?: string },
  locale: Locale
) {
  return locale === "en"
    ? cutLabelEn(option.labelAr, option.labelEn)
    : option.labelAr;
}
