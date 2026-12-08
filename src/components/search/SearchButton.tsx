"use client";

import { Search } from "lucide-react";
import { useIsEnglish } from "@/lib/i18n";
import { useSearch } from "@/components/search/SearchProvider";

/** Header trigger — present on every storefront page (desktop bar + mobile bar). */
export function SearchButton({ compact = false }: { compact?: boolean }) {
  const { open } = useSearch();
  const isEn = useIsEnglish();
  const label = isEn ? "Search the site" : "ابحث في الموقع";

  if (compact) {
    return (
      <button
        type="button"
        onClick={open}
        aria-label={label}
        className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-border-hairline bg-surface text-ink transition-colors hover:border-accent/60 sm:inline-flex sm:h-10 sm:w-10"
      >
        <Search className="h-3.5 w-3.5 text-accent" />
      </button>
    );
  }

  return (
    <button
      type="button"
      onClick={open}
      aria-label={label}
      className="inline-flex h-9 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-xl border border-border-hairline bg-surface px-2.5 text-[11px] font-semibold text-ink-secondary transition-colors hover:border-accent/60 hover:text-ink xl:h-10 xl:text-xs"
    >
      <Search className="h-3.5 w-3.5 text-accent" />
      <span>{label}</span>
    </button>
  );
}
