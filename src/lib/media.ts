import { AVAILABLE_MEDIA } from "@/data/mediaManifest";

/**
 * Resolves a product/bundle image path against the auto-synced media manifest.
 * Prefers Google WebP (.webp) for maximum mobile speed; returns null if no authentic
 * photo has been uploaded yet (triggering a dignified branded glass backdrop with 0 404s).
 */
/**
 * Grid / list / rail thumbnails render at ≤ 400 px, so they use the small
 * `-card` variant when one exists. Detail pages keep the full-size photo.
 */
export function resolveCardSrc(fileHint: string): string | null {
  const full = resolveMediaSrc(fileHint);
  if (!full || !full.endsWith(".webp")) return full;
  const card = full.replace(/\.webp$/, "-card.webp");
  return AVAILABLE_MEDIA.has(card) ? card : full;
}

export function resolveMediaSrc(fileHint: string): string | null {
  const normalizedPath = fileHint.startsWith("public/")
    ? `/${fileHint.slice("public/".length)}`
    : fileHint.startsWith("/")
    ? fileHint
    : `/${fileHint}`;

  const webpCandidate = normalizedPath.replace(/\.(jpg|jpeg|png)$/i, ".webp");
  if (AVAILABLE_MEDIA.has(webpCandidate)) return webpCandidate;
  if (AVAILABLE_MEDIA.has(normalizedPath)) return normalizedPath;
  return null;
}
