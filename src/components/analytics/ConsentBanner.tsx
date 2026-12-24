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
import { usePathname } from "next/navigation";
import { CONSENT_SERVER_EVENT, POLICY_VERSION, getConsent, hasDecided, saveConsent, setServerConsentActive, withdrawConsent } from "./consent";
import { CONSENT_EVENT } from "./Tracker";

type Props = {
  /** اللغة عشان نكتب بالعربي أو الإنجليزي */
  locale?: "ar" | "en";
};

const T = {
  ar: {
    // نص صاحب المتجر زي ما هو، بس: جملة واحدة + رابط السياسة + زرارين.
    // التفاصيل كلها في صفحة السياسة — البانر مش مكانها.
    title: "ساهم معنا في إن المتجر يبقى أحسن، ونخلّي زيارتك الجاية أسهل وأذكى.",
    body: "",
    accept: "موافق",
    reject: "مش موافق",
    policy: "اقرا سياسة الخصوصية",
    settings: "إعدادات الخصوصية",
    privacyShort: "الخصوصية",
    withdraw: "أسحب موافقتي",
    saved: "تم تسجيل قرارك.",
  },
  en: {
    title: "Help us make the store better, and your next visit easier and smarter.",
    body: "",
    accept: "Agree",
    reject: "No thanks",
    policy: "Read the privacy policy",
    settings: "Privacy settings",
    privacyShort: "Privacy",
    withdraw: "Withdraw consent",
    saved: "Your choice was saved.",
  },
} as const;

export function ConsentBanner({ locale = "ar" }: Props) {
  const pathname = usePathname();
  const isCheckoutPage = /(?:^|\/)checkout\/?$/.test(pathname);
  const [mounted, setMounted] = useState(false);
  const [open, setOpen] = useState(false);
  const [decided, setDecided] = useState(false);
  const [flash, setFlash] = useState<string | null>(null);
  const t = T[locale];

  const syncServerConsent = async (granted: boolean, policyVersion: string) => {
    try {
      const response = await fetch("/api/privacy/consent", {
        method: "POST",
        credentials: "same-origin",
        cache: "no-store",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ granted, policyVersion }),
      });
      return response.ok;
    } catch {
      return false;
    }
  };

  const announceServerConsent = (granted: boolean) => {
    setServerConsentActive(granted);
    window.dispatchEvent(new CustomEvent(CONSENT_SERVER_EVENT, { detail: { granted } }));
  };

  useEffect(() => {
    setMounted(true);
    setDecided(hasDecided());
    const existing = getConsent();
    if (existing?.granted) {
      // Reuse a valid signed receipt; otherwise renew it from the saved explicit choice.
      void fetch("/api/privacy/consent", { cache: "no-store", credentials: "same-origin" })
        .then((response) => response.ok ? response.json() as Promise<{ granted?: boolean }> : { granted: false })
        .then(async (data) => {
          const active = data.granted === true || await syncServerConsent(true, existing.policyVersion);
          announceServerConsent(active);
        })
        .catch(async () => announceServerConsent(await syncServerConsent(true, existing.policyVersion)));
    } else {
      if (!existing) setOpen(true);
      // Clear any stale server receipt when there is no explicit local grant.
      void syncServerConsent(false, existing?.policyVersion ?? POLICY_VERSION)
        .then(() => announceServerConsent(false));
    }
  }, []);

  if (!mounted) return null;

  const decide = (granted: boolean) => {
    const record = saveConsent(granted);
    setDecided(true);
    setFlash(t.saved);
    setOpen(false);
    if (!granted) {
      // Local collection stops immediately; server receipt is revoked too.
      window.dispatchEvent(new Event(CONSENT_EVENT));
      announceServerConsent(false);
      if (typeof window.fbq === "function") {
        (window.fbq as unknown as (...args: unknown[]) => void)("consent", "revoke");
      }
      void syncServerConsent(false, record.policyVersion).then(() => announceServerConsent(false));
      return;
    }
    // Start trackers only after the server has issued a signed consent receipt.
    void syncServerConsent(true, record.policyVersion).then((ok) => {
      announceServerConsent(ok);
      if (ok) window.dispatchEvent(new Event(CONSENT_EVENT));
      else setFlash(locale === "ar" ? "تم حفظ اختيارك، لكن تعذر تفعيل التتبّع." : "Your choice was saved, but tracking could not be enabled.");
    });
  };

  const withdraw = () => {
    const priorConsent = getConsent();
    withdrawConsent();
    setDecided(false);
    setFlash(t.withdraw);
    setOpen(true);
    window.dispatchEvent(new Event(CONSENT_EVENT));
    announceServerConsent(false);
    if (typeof window.fbq === "function") {
      (window.fbq as unknown as (...args: unknown[]) => void)("consent", "revoke");
    }
    void syncServerConsent(false, priorConsent?.policyVersion ?? POLICY_VERSION).then(() => announceServerConsent(false));
  };

  return (
    <>
      {/* زرار عائم صغير بعد ما البانر يقفل — يقدر يرجع يغيّر قراره أو
          يسجّله لو كان قفل البانر من غير ما يقرر. */}
      {!open && !isCheckoutPage ? (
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
            {/* سطر واحد + رابط السياسة. كل التفاصيل في صفحة السياسة،
                مش في البانر — الطول نفسه كان بيصعّب القراءة. */}
            <div className="mt-1.5">
              <Link
                href={locale === "ar" ? "/privacy" : "/en/privacy"}
                className="text-[12.5px] font-semibold text-accent underline underline-offset-4"
              >
                {t.policy}
              </Link>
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
                    className="rounded-lg bg-accent px-8 py-2 text-sm font-bold text-white hover:opacity-90"
                  >
                    {t.accept}
                  </button>
                  <button
                    type="button"
                    onClick={() => decide(false)}
                    className="rounded-lg border border-line px-6 py-2 text-sm font-bold text-muted hover:text-ink"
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
