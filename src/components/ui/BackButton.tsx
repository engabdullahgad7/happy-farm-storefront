"use client";

import { useRouter } from "next/navigation";
import { ArrowLeft, ArrowRight } from "lucide-react";
import { useIsEnglish } from "@/lib/i18n";

interface BackButtonProps {
  /** Safe fallback route when the user opened this page directly (no internal history) */
  fallbackHref?: string;
  labelAr?: string;
  compact?: boolean;
  className?: string;
}

/**
 * Professional RTL Back Navigation button:
 * - Uses genuine browser history (`router.back()`) whenever internal navigation history exists
 * - Automatically falls back to `fallbackHref` if the visitor landed directly from WhatsApp/Google
 * - Uses RTL-authentic ArrowRight (`→`) for "رجوع"
 */
export function BackButton({
  fallbackHref = "/",
  labelAr,
  compact = false,
  className = "",
}: BackButtonProps) {
  const router = useRouter();
  const isEn = useIsEnglish();
  const label = labelAr ?? (isEn ? "Back" : "رجوع");
  const Arrow = isEn ? ArrowLeft : ArrowRight;

  const handleBack = () => {
    if (typeof window !== "undefined") {
      const hasHistory = window.history.length > 1;
      const sameOriginReferrer =
        !document.referrer ||
        document.referrer.startsWith(window.location.origin);

      if (hasHistory && sameOriginReferrer) {
        router.back();
        return;
      }
    }
    router.push(fallbackHref);
  };

  return (
    <button
      type="button"
      data-back-button="true"
      onClick={handleBack}
      aria-label={isEn ? `Go back to the previous page — ${label}` : `العودة للصفحة السابقة — ${label}`}
      className={`inline-flex items-center justify-center gap-1.5 rounded-xl border border-border-hairline bg-surface font-semibold text-ink transition-all hover:border-accent/60 hover:text-accent active:scale-95 ${
        compact
          ? "h-10 px-3 text-xs"
          : "min-h-[40px] px-3.5 py-2 text-xs sm:text-[13px]"
      } ${className}`}
    >
      <Arrow className="h-4 w-4 shrink-0 text-accent" />
      <span>{label}</span>
    </button>
  );
}
