"use client";

import { useEffect, useState } from "react";
import type { Product } from "@/types/store";
import {
  applyProductOverrides,
  readLocalProductOverrides,
} from "@/services/productOverrides";

/**
 * Syncs static/SSR products with live admin price & availability updates
 * (e.g., 10-second daily poultry board updates) instantaneously in the browser.
 */
export function useLiveProducts(initialProducts: Product[]): Product[] {
  const [products, setProducts] = useState<Product[]>(initialProducts);

  useEffect(() => {
    const sync = () => {
      const overrides = readLocalProductOverrides();
      setProducts(applyProductOverrides(initialProducts, overrides));
    };

    sync();
    window.addEventListener("happy-farm-catalog-updated", sync);
    window.addEventListener("storage", sync);
    return () => {
      window.removeEventListener("happy-farm-catalog-updated", sync);
      window.removeEventListener("storage", sync);
    };
  }, [initialProducts]);

  return products;
}

export function useLiveProduct(initialProduct: Product): Product {
  const [product, setProduct] = useState<Product>(initialProduct);

  useEffect(() => {
    const sync = () => {
      const overrides = readLocalProductOverrides();
      setProduct(applyProductOverrides([initialProduct], overrides)[0]);
    };

    sync();
    window.addEventListener("happy-farm-catalog-updated", sync);
    window.addEventListener("storage", sync);
    return () => {
      window.removeEventListener("happy-farm-catalog-updated", sync);
      window.removeEventListener("storage", sync);
    };
  }, [initialProduct]);

  return product;
}
