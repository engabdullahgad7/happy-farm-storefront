"use client";

import { useEffect } from "react";
import { AlertTriangle, RotateCcw } from "lucide-react";
import { SITE_CONFIG } from "@/data/site";
import { buildWhatsAppUrl } from "@/lib/format";
import { BackButton } from "@/components/ui/BackButton";
import { Button } from "@/components/ui/Button";

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error("Happy Farm runtime boundary caught error:", error);
  }, [error]);

  const waUrl = buildWhatsAppUrl(
    `مرحباً فريق ${SITE_CONFIG.brandNameAr}، واجهتني مشكلة تقنية أثناء التصفح وأرغب في إتمام طلبي.`
  );

  return (
    <div className="mx-auto flex min-h-[62vh] max-w-2xl flex-col items-center justify-center px-4 py-16 text-center sm:px-6">
      <div className="flex h-16 w-16 items-center justify-center rounded-2xl border border-oxblood/35 bg-oxblood/10 text-oxblood">
        <AlertTriangle className="h-8 w-8" />
      </div>

      <p className="mt-5 text-xs font-semibold tracking-[0.14em] text-accent">
        تنبيه تقني مؤقت
      </p>
      <h1 className="mt-2 font-serif text-3xl font-bold text-ink sm:text-4xl">
        حدث خطأ غير متوقع أثناء تحميل الصفحة
      </h1>
      <p className="mt-3 max-w-md text-sm leading-relaxed text-ink-secondary">
        لا تقلق — سلة التسوق محفوظة على جهازك. يمكنك إعادة المحاولة الآن أو
        العودة للصفحة السابقة أو التواصل معنا مباشرة عبر واتساب.
      </p>

      <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
        <button
          type="button"
          onClick={() => reset()}
          className="btn-champagne inline-flex min-h-[44px] items-center gap-2 rounded-xl px-5 text-sm font-bold"
        >
          <RotateCcw className="h-4 w-4" />
          <span>إعادة المحاولة</span>
        </button>
        <BackButton fallbackHref="/" labelAr="رجوع" />
        <Button
          href={waUrl}
          target="_blank"
          rel="noopener noreferrer"
          variant="outline"
          size="md"
        >
          اطلب عبر واتساب
        </Button>
      </div>
    </div>
  );
}
