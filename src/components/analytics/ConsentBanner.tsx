"use client";

/**
 * بانر الموافقة — البند ٢٣ (اعتمد الحل البديل المعتمد).
 *
 * ترتيب الأحداث اللي البانر بيضمنه:
 *   ١) الصفحة بتتحمّل، ومفيش تتبّع خالص (Tracker مبيبدأش غير بعد الموافقة).
 *   ٢) البانر بيظهر أول زيارة: سطر واحد + زرارين.
 *   ٣) «موافق» → بتتسجّل الموافقة (قرار + وقت + إصدار السياسة) وبعدها بس
 *      بيتكتب معرّف الزائر ويبدأ التتبّع.
 *   ٤) «رفض» → مفيش تتبّع، وبرضه بتتسجّل إنه رفض (دليل إننا سألنا).
 *   ٥) الزائر يقدر يسحب موافقته من نفس البانر أو من صفحة السياسة.
 *
 * البانر مش بيمنع التصفح ومش بيغطي المحتوى — بيقعد تحت، ومفيش أي
 * مطالبة زائفة أو زرار مخفي.
 */

import { useEffect, useState } from "react";
import Link from "next/link";
import { getConsent, hasDecided, saveConsent, withdrawConsent } from "./consent";

type Props = {
  /** اللغة عشان نكتب بالعربي أو الإنجليزي */
  locale?: "ar" | "en";
};

const T = {
  ar: {
    title: "إحنا بناخد موافقتك قبل أي تتبّع",
    body:
      "بنستخدم معرّف زائر عشوائي عشان نعرف الزيارة الراجعة، وبنحسّن المتجر من الأرقام. " +
      "مفيش تتبّع قبل ما توافق، ومفيش بصمة جهاز.",
    accept: "موافق",
    reject: "رفض",
    policy: "سياسة الخصوصية",
    settings: "إعدادات الخصوصية",
    withdraw: "أسحب موافقتي",
    saved: "تم تسجيل قرارك.",
  },
  en: {
    title: "We ask before we track",
    body:
      "We use a random visitor ID to recognise returning visits and to improve the store. " +
      "Nothing is tracked before you agree, and there is no device fingerprinting.",
    accept: "Accept",
    reject: "Reject",
    policy: "Privacy policy",
    settings: "Privacy settings",
    withdraw: "Withdraw consent",
    saved: "Your choice was saved.",
  },
} as const;

export function ConsentBanner({ locale = "ar" }: Props) {
  const [mounted, setMounted] = useState(false);
  const [open, setOpen] = useState(false);
  const [decided, setDecided] = useState(false);
  const [flash, setFlash] = useState<string | null>(null);
  const t = T[locale];

  useEffect(() => {
    setMounted(true);
    setDecided(hasDecided());
    // افتح البانر تلقائيًا لو مفيش قرار لسه (أول زيارة)
    if (!hasDecided()) setOpen(true);
  }, []);

  if (!mounted) return null;

  const decide = (granted: boolean) => {
    saveConsent(granted);
    setDecided(true);
    setOpen(false);
    setFlash(t.saved);
    // إعادة تحميل خفيفة عشان Tracker يقرأ القرار الجديد من غير ما
    // نحتاج نربط الحالتين بـ context عالمي. مرة واحدة بس.
    window.setTimeout(() => window.location.reload(), 350);
  };

  const withdraw = () => {
    withdrawConsent();
    setDecided(false);
    setFlash(t.withdraw);
    setOpen(true);
  };

  return (
    <>
      {/* زرار ثابت صغير — يرجع البانر لو الزائر عايز يغيّر قراره */}
      {decided && !open ? (
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="fixed bottom-3 left-3 z-[60] rounded-full border border-line bg-surface/95 px-3 py-2 text-xs font-semibold text-ink shadow-sm backdrop-blur hover:bg-surface"
        >
          {t.settings}
        </button>
      ) : null}

      {open ? (
        <div
          role="dialog"
          aria-modal="false"
          aria-labelledby="hf-consent-title"
          className="fixed inset-x-0 bottom-0 z-[70] border-t border-line bg-surface/98 px-4 pb-4 pt-3 shadow-[0_-8px_30px_-18px_rgba(0,0,0,.35)] backdrop-blur"
        >
          <div className="mx-auto flex max-w-5xl flex-col gap-3 sm:flex-row sm:items-center">
            <div className="min-w-0 flex-1">
              <p id="hf-consent-title" className="text-sm font-bold text-ink">
                {t.title}
              </p>
              <p className="mt-1 text-xs leading-6 text-muted">{t.body}</p>
              <Link
                href={locale === "ar" ? "/privacy" : "/en/privacy"}
                className="mt-1 inline-block text-xs font-semibold text-accent underline underline-offset-4"
              >
                {t.policy}
              </Link>
            </div>
            <div className="flex shrink-0 gap-2">
              {decided ? (
                <button
                  type="button"
                  onClick={withdraw}
                  className="rounded-lg border border-line px-4 py-2 text-sm font-bold text-muted hover:text-ink"
                >
                  {t.withdraw}
                </button>
              ) : (
                <>
                  <button
                    type="button"
                    onClick={() => decide(false)}
                    className="rounded-lg border border-line px-4 py-2 text-sm font-bold text-muted hover:text-ink"
                  >
                    {t.reject}
                  </button>
                  <button
                    type="button"
                    onClick={() => decide(true)}
                    className="rounded-lg bg-accent px-5 py-2 text-sm font-bold text-white hover:opacity-90"
                  >
                    {t.accept}
                  </button>
                </>
              )}
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label={locale === "ar" ? "إغلاق" : "Close"}
                className="rounded-lg border border-transparent px-2 text-lg text-muted hover:text-ink"
              >
                ×
              </button>
            </div>
          </div>
          <p aria-live="polite" className="sr-only">
            {flash ?? ""}
          </p>
        </div>
      ) : null}
    </>
  );
}

/** نسخة البانر للاختبارات: بتقرأ القرار الحالي */
export function currentConsent() {
  return getConsent();
}
