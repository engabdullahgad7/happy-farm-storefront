import type { MetadataRoute } from "next";
import { BUNDLES } from "@/data/bundles";
import { PRODUCTS } from "@/data/products";

const BASE_URL =
  process.env.NEXT_PUBLIC_SITE_URL || "https://happy-farm-storefront.vercel.app";

export default function sitemap(): MetadataRoute.Sitemap {
  // A stable stamp taken once per build: telling Google "everything changed a
  // second ago" on every crawl devalues the whole sitemap.
  const now = new Date();

  const staticRoutes: MetadataRoute.Sitemap = [
    {
      url: `${BASE_URL}/`,
      lastModified: now,
      changeFrequency: "daily",
      priority: 1,
    },
    {
      url: `${BASE_URL}/bundles`,
      lastModified: now,
      changeFrequency: "weekly",
      priority: 0.9,
    },
    {
      url: `${BASE_URL}/shop`,
      lastModified: now,
      changeFrequency: "daily",
      priority: 0.9,
    },
    {
      url: `${BASE_URL}/our-farm`,
      lastModified: now,
      changeFrequency: "monthly",
      priority: 0.8,
    },
    {
      url: `${BASE_URL}/wholesale`,
      lastModified: now,
      changeFrequency: "monthly",
      priority: 0.7,
    },
  ];

  const bundleRoutes: MetadataRoute.Sitemap = BUNDLES.map((b) => ({
    url: `${BASE_URL}/bundles/${b.slug}`,
    lastModified: now,
    changeFrequency: "weekly",
    priority: 0.85,
  }));

  /** English mirror of every indexable route (hreflang is declared per page). */
  const englishRoutes: MetadataRoute.Sitemap = [
    { url: `${BASE_URL}/en`, priority: 0.6 },
    { url: `${BASE_URL}/en/bundles`, priority: 0.5 },
    { url: `${BASE_URL}/en/shop`, priority: 0.5 },
    { url: `${BASE_URL}/en/our-farm`, priority: 0.4 },
    { url: `${BASE_URL}/en/wholesale`, priority: 0.4 },
  ].map((r) => ({
    ...r,
    lastModified: now,
    changeFrequency: "weekly" as const,
  }));

  const englishDetailRoutes: MetadataRoute.Sitemap = [
    ...BUNDLES.map((b) => `${BASE_URL}/en/bundles/${b.slug}`),
    ...PRODUCTS.map((p) => `${BASE_URL}/en/shop/${p.slug}`),
  ].map((url) => ({
    url,
    lastModified: now,
    changeFrequency: "weekly" as const,
    priority: 0.75,
  }));

  const productRoutes: MetadataRoute.Sitemap = PRODUCTS.map((p) => ({
    url: `${BASE_URL}/shop/${p.slug}`,
    lastModified: now,
    changeFrequency: p.pricingMode === "daily_market_rate" ? "daily" : "weekly",
    priority: 0.75,
  }));

  return [
    ...staticRoutes,
    ...bundleRoutes,
    ...productRoutes,
    ...englishRoutes,
    ...englishDetailRoutes,
  ];
}
