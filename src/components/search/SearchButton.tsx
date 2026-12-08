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
        className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-border-hairline bg-surface text-ink transition-colors hover:border-accent/60"
      >
        <Search className="h-4 w-4 text-accent" />
      </button>
    );
  }

  return (
    <button
      type="button"
      onClick={open}
      aria-label={label}
      className="inline-flex h-10 shrink-0 items-center gap-2 whitespace-nowrap rounded-xl border border-border-hairline bg-surface px-2.5 text-xs font-semibold text-ink-secondary transition-colors hover:border-accent/60 hover:text-ink xl:px-3"
    >
      <Search className="h-4 w-4 text-accent" />
      <span className="hidden xl:inline">{label}</span>
    </button>
  );
}
