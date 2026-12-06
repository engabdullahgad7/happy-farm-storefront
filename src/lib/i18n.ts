"use client";

import { createContext, useContext } from "react";
import type { Locale } from "@/lib/locale";

/**
 * Locale context.
 *
 * Every client component reads its language from here. The Arabic storefront
 * passes "ar" and the English storefront passes "en", so a single set of
 * components renders both languages with zero duplicated UI code.
 */
export const LocaleContext = createContext<Locale>("ar");

export function useLocale(): Locale {
  return useContext(LocaleContext);
}

export function useIsEnglish(): boolean {
  return useContext(LocaleContext) === "en";
}

/** Pick the string for the current language: t("عربي", "English"). */
export function useT() {
  const locale = useLocale();
  return (ar: string, en: string) => (locale === "en" ? en : ar);
}
