import { SITE_CONFIG } from "@/data/site";

/**
 * Active display language. Flipped once by <LocaleBridge> in the /en layout,
 * so legacy call sites that only pass an amount still render correctly.
 */
let activeLocale: "ar" | "en" = "ar";

export function setActiveLocale(locale: "ar" | "en") {
  activeLocale = locale;
}

export function getActiveLocale(): "ar" | "en" {
  return activeLocale;
}

/**
 * Locale-aware formatting helpers.
 * Arabic (default) keeps ج.م / كجم, English uses EGP / kg.
 */
export function formatEGP(
  amount: number,
  locale: "ar" | "en" = activeLocale
): string {
  const value = amount.toLocaleString("en-US");
  return locale === "en" ? `EGP ${value}` : `${value} ج.م`;
}

export function formatWeightKg(
  weightKg: number,
  locale: "ar" | "en" = activeLocale
): string {
  if (weightKg < 1) {
    const grams = Math.round(weightKg * 1000);
    return locale === "en" ? `${grams} g` : `${grams} جم`;
  }
  return locale === "en" ? `${weightKg} kg` : `${weightKg} كجم`;
}

export function buildWhatsAppUrl(
  message: string,
  phone: string = SITE_CONFIG.phones.primaryWhatsApp
): string {
  return `https://wa.me/${phone}?text=${encodeURIComponent(message)}`;
}
