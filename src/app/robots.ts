import type { MetadataRoute } from "next";

const BASE_URL =
  process.env.NEXT_PUBLIC_SITE_URL || "https://happy-farm-storefront.vercel.app";

const PREVIEW_NOINDEX = process.env.PREVIEW_NOINDEX === "1";

export default function robots(): MetadataRoute.Robots {
  if (PREVIEW_NOINDEX) {
    return {
      rules: [{ userAgent: "*", disallow: "/" }],
    };
  }

  return {
    rules: [
      {
        userAgent: "*",
        allow: ["/", "/bundles", "/shop"],
        disallow: ["/admin", "/api", "/checkout"],
      },
    ],
    sitemap: `${BASE_URL}/sitemap.xml`,
  };
}
