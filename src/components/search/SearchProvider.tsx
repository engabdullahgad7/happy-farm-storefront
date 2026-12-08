"use client";

import { createContext, useCallback, useContext, useMemo, useState } from "react";
import { PRODUCTS } from "@/data/products";
import { BUNDLES } from "@/data/bundles";
import { useLiveProducts } from "@/hooks/useLiveProducts";
import { buildSearchIndex, type SearchDoc } from "@/lib/search";

interface SearchContextValue {
  docs: SearchDoc[];
  isOpen: boolean;
  open: () => void;
  close: () => void;
}

const SearchContext = createContext<SearchContextValue>({
  docs: [],
  isOpen: false,
  open: () => {},
  close: () => {},
});

/**
 * Site-wide search: builds the index once per session (honouring live admin
 * price/stock overrides) and exposes open/close to every trigger on the page.
 */
export function SearchProvider({ children }: { children: React.ReactNode }) {
  const products = useLiveProducts(PRODUCTS);
  const [isOpen, setIsOpen] = useState(false);

  const docs = useMemo(() => buildSearchIndex(products, BUNDLES), [products]);
  const open = useCallback(() => setIsOpen(true), []);
  const close = useCallback(() => setIsOpen(false), []);

  const value = useMemo(() => ({ docs, isOpen, open, close }), [docs, isOpen, open, close]);

  return <SearchContext.Provider value={value}>{children}</SearchContext.Provider>;
}

export function useSearch() {
  return useContext(SearchContext);
}
