"use client";

import { useIsEnglish } from "@/lib/i18n";
import { SECTIONS_EN } from "@/data/i18n/sections.en";

export function HowItWorks() {
  const isEn = useIsEnglish();
  const en = SECTIONS_EN.howItWorks;
  const stepsAr = [
    {
      num: "01",
      title: "اختر البوكس أو القطعية",
      desc: "حدّد الباقة المناسبة لأسرتك (3، 5، 10 كجم أو باقات العزومات)، أو كوّن طلبك بالقطعية.",
    },
    {
      num: "02",
      title: "أكّد التقطيع وموعد الاستلام",
      desc: "اختر طريقة التقطيع والتقسيم (أنصاف كيلو / فاكيوم) وأكّد الطلب أونلاين أو برسالة واتساب واحدة.",
    },
    {
      num: "03",
      title: "يصلك طازجاً ومغلّفاً",
      desc: "نجهّز طلبك في نفس يوم التوصيل ويصلك مبرداً ومرتباً لدرج الفريزر مباشرة.",
    },
  ];
  const steps = isEn
    ? en.steps.map((st, i) => ({
        num: `0${i + 1}`,
        title: st.title,
        desc: st.body,
      }))
    : stepsAr;

  return (
    <section
      id="how-it-works"
      className="border-y border-border-hairline bg-subtle/50 py-16 sm:py-24"
    >
      <div className="mx-auto max-w-5xl px-4 sm:px-6">
        <div className="mx-auto max-w-xl text-center">
          <p className="text-xs font-semibold tracking-wider text-accent">
            {isEn ? en.kicker : "كيف نعمل"}
          </p>
          <h2 className="mt-2 font-serif text-3xl font-bold text-ink sm:text-4xl">
            {isEn ? en.title : "ثلاث خطوات. من المزرعة إلى مائدتك."}
          </h2>
          <p className="mt-2.5 text-sm text-ink-secondary">
            {isEn ? en.subline : "بلا طوابير، وبلا تخمين في الجودة أو الوزن."}
          </p>
        </div>

        <div className="mt-12 grid gap-6 md:grid-cols-3">
          {steps.map((step) => (
            <div
              key={step.num}
              className="rounded-card border border-border-hairline bg-surface p-7"
            >
              <span className="tabular-price font-serif text-2xl font-bold text-accent">
                {step.num}
              </span>
              <h3 className="mt-3 font-serif text-xl font-bold text-ink">
                {step.title}
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-ink-secondary">
                {step.desc}
              </p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
