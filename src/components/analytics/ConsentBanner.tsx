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
 *
 * جولة نص البانر (b2): الجملة الأولى بقت «نحب نعرفك قبل ما نسجّل أي
 * حاجة عن زيارتك» بدل صيغة الجمع اللي كانت بتقرا زي إعلان. السبب مش
 * الدوق بس: سياسة الخصوصية بتقول «البانر بيسألك»، فالنص لازم يكون سؤال.
 * والزرارين بقوا بأسماء صريحة (أوافق / مش موافق) عشان القرار يتقرا
 * من اسم الزرار لوحده من غير الجملة اللي فوقه.
 */

import { useEffect, useState } from "react";
import Link from "next/link";
import { getConsent, hasDecided, saveConsent, withdrawConsent } from "./consent";
import { CONSENT_EVENT } from "./Tracker";

type Props = {
  /** اللغة عشان نكتب بالعربي أو الإنجليزي */
  locale?: "ar" | "en";
};

const T = {
  ar: {
    // العنوان بكلام صاحب المتجر نفسه، ومعاه بس علامات الترقيم والهمزة
    // اللي كانت ناقصة. مفيش أي إعادة صياغة.
    title: "ساهم معنا في إن المتجر يبقى أحسن، ونخلّي زيارتك الجاية أذكى",
    body:
      "موافقتك بتخلّينا نفتكر زيارتك ونعرف إيه اللي بيعجبك، فكل مرة تبقى أسرع وأقرب لذوقك. " +
      "بنحفظ رقم عشوائي في متصفحك بس — مفيش بيانات شخصية، ومفيش أي حاجة بتتسجّل قبل موافقتك.",
    accept: "ساهم معنا",
    reject: "مش موافق",
    policy: "اقرا سياسة الخصوصية",
    settings: "إعدادات الخصوصية",
    other: "كمّل من غير أي تتبّع",
    privacyShort: "الخصوصية",
    withdraw: "أسحب موافقتي",
    saved: "تم تسجيل قرارك.",
  },
  en: {
    title: "Help us make the store better, and your next visit smarter",
    body:
      "Your consent lets us remember your visit and learn what you like, so every visit is faster and closer to your taste. " +
      "We only save a random number in your browser - no personal data, and nothing is recorded before you agree.",
    accept: "Count me in",
    reject: "No thanks",
    policy: "Read the privacy policy",
    settings: "Privacy settings",
    other: "Continue without tracking",
    privacyShort: "Privacy",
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
    setFlash(t.saved);
    // مفيش إعادة تحميل: البانر بيقفل، والزرار العائم «إعدادات الخصوصية»
    // بيظهر مكانه. إعادة التحميل كانت بتقطع الزائر من مكانه في الصفحة
    // عشان مكسب صفر.
    setOpen(false);
    if (granted) {
      // بنبلّغ Tracker يرجّع مستمعيه ويبدأ من نفس الصفحة.
      window.dispatchEvent(new Event(CONSENT_EVENT));
    }
  };

  const withdraw = () => {
    withdrawConsent();
    setDecided(false);
    setFlash(t.withdraw);
    setOpen(true);
    // البوابة جوه flush بتقرا القرار من جديد، فالطلبات بتقف من اللحظة دي.
    window.dispatchEvent(new Event(CONSENT_EVENT));
  };

  return (
    <>
      {/* زرار عائم صغير بعد ما البانر يقفل — يقدر يرجع يغيّر قراره أو
          يسجّله لو كان قفل البانر من غير ما يقرر. */}
      {!open ? (
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="fixed bottom-3 left-3 z-[60] rounded-full border border-line bg-surface/95 px-3 py-2 text-xs font-semibold text-ink shadow-sm backdrop-blur hover:bg-surface"
        >
          {decided ? t.settings : t.privacyShort}
        </button>
      ) : null}

      {open ? (
        <div
          role="dialog"
          aria-modal="false"
          aria-labelledby="hf-consent-title"
          className="fixed inset-x-0 bottom-0 z-[70] border-t border-line bg-surface/98 px-4 pb-4 pt-3 shadow-[0_-8px_30px_-18px_rgba(0,0,0,.35)] backdrop-blur"
        >
          {/* عمود واحد بعرض مقروء: السؤال، سطرين شرح، روابط، وبعدين
              الأزرار على نفس جهة بداية السطر (يمين في RTL). الأزرار
              في سطر لوحدها عشان تبقى واضحة على الموبايل من غير ما
              تتزحم مع النص. */}
          <div className="relative mx-auto max-w-[30rem] sm:max-w-[34rem]">
            <button
              type="button"
              onClick={() => setOpen(false)}
              aria-label={locale === "ar" ? "إغلاق" : "Close"}
              className="absolute -top-1 left-0 rounded-lg px-2 py-1 text-lg leading-none text-muted hover:text-ink"
            >
              ×
            </button>

            <p id="hf-consent-title" className="pe-8 text-[15px] font-bold leading-6 text-ink">
              {t.title}
            </p>
            <p className="mt-1 pe-8 text-[12.5px] leading-6 text-muted">{t.body}</p>

            <div className="mt-1.5 flex flex-wrap items-center gap-x-4 gap-y-1">
              <Link
                href={locale === "ar" ? "/privacy" : "/en/privacy"}
                className="text-[12.5px] font-semibold text-accent underline underline-offset-4"
              >
                {t.policy}
              </Link>
              {!decided ? (
                // نفس نتيجة «مش موافق»، بصيغة هادية: الزائر اللي مش عايز
                // يقرر دلوقتي بيكمّل عادي ومفيش تتبّع.
                <button
                  type="button"
                  onClick={() => decide(false)}
                  className="text-[12.5px] font-semibold text-muted underline underline-offset-4 hover:text-ink"
                >
                  {t.other}
                </button>
              ) : null}
            </div>

            <div className="mt-3 flex items-center gap-2">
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
                    onClick={() => decide(true)}
                    className="rounded-lg bg-accent px-6 py-2 text-sm font-bold text-white hover:opacity-90"
                  >
                    {t.accept}
                  </button>
                  <button
                    type="button"
                    onClick={() => decide(false)}
                    className="rounded-lg border border-line px-4 py-2 text-sm font-bold text-muted hover:text-ink"
                  >
                    {t.reject}
                  </button>
                </>
              )}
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
