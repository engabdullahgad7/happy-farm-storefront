"use client";

import type { Product } from "@/types/store";

/**
 * Product prices now come from the server-side persistent catalog. Do not
 * overlay browser localStorage here: an old device-local value could mask a
 * newer database price for customers.
 */
export function useLiveProducts(initialProducts: Product[]): Product[] {
  return initialProducts;
}

export function useLiveProduct(initialProduct: Product): Product {
  return initialProduct;
}
