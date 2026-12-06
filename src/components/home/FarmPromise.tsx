"use client";

import { useIsEnglish } from "@/lib/i18n";
import { SECTIONS_EN } from "@/data/i18n/sections.en";

export function FarmPromise() {
  const isEn = useIsEnglish();
  const en = SECTIONS_EN.farmPromise;
  return (
    <section
      id="farm-story" /* deep-link target: /our-farm */
      className="mx-auto max-w-6xl px-4 py-16 sm:px-6 sm:py-24"
    >
      <div className="grid gap-10 lg:grid-cols-12 lg:items-start">
        <div className="lg:col-span-5">
          <p className="text-xs font-semibold tracking-wider text-accent">
            {isEn ? en.kicker : "من مزارعنا مباشرةً"}
          </p>
          <h2 className="mt-2 font-serif text-3xl font-bold leading-snug text-ink sm:text-4xl">
            {isEn ? en.title : "مش أي لحمة بلدي.."}
            <br />
            {isEn ? en.titleLine2 : "الأهم نوع العجل ومصدره."}
          </h2>
        </div>

        <div className="grid gap-6 sm:grid-cols-2 lg:col-span-7">
          <div className="rounded-card border border-border-hairline bg-surface p-6">
            <p className="text-xs font-semibold text-ink-muted">{isEn ? en.problemLabel : "المشكلة الشائعة"}</p>
            <p className="mt-2.5 text-sm leading-relaxed text-ink-secondary">
              {isEn
                ? en.problemBody
                : "أغلب الأسر في مصر ما زالت تعاني مع الشراء التقليدي: جودة غير ثابتة، مصدر غير معروف للذبيحة، وسطاء يرفعون السعر دون إضافة قيمة، وتغليف غير مهيّأ للحفظ."}
            </p>
          </div>

          <div className="rounded-card border border-border-hairline bg-subtle p-6">
            <p className="text-xs font-semibold text-oxblood">{isEn ? en.promiseLabel : "وعد المزرعة السعيدة"}</p>
            <p className="mt-2.5 text-sm leading-relaxed text-ink">
              {isEn
                ? en.promiseBody
                : "نختصر الطريق بين مزارعنا ومائدتك بدون حلقات وسطاء؛ لذلك تحصل على سعر عادل ولحم بلدي صافي منتقى، مقطّع بأيدي جزارين محترفين، ومغلّف فاكيوم ليصلك بأعلى درجات النظافة والطزاجة."}
            </p>
          </div>
        </div>
      </div>

      {/* Three Quiet Architectural Pillars */}
      <div className="mt-10 grid gap-6 border-t border-border-hairline pt-10 sm:grid-cols-3">
        <div>
          <p className="font-serif text-lg font-bold text-ink">
            {isEn ? en.pillars[0].title : "تربية وتغذية تحت إشرافنا"}
          </p>
          <p className="mt-2 text-sm leading-relaxed text-ink-secondary">
            {isEn
              ? en.pillars[0].body
              : "عجول بلدي مختارة بعناية وبإشراف بيطري مستمر لضمان طعم متجانس وطراوة حقيقية في كل طلب."}
          </p>
        </div>

        <div>
          <p className="font-serif text-lg font-bold text-ink">
            {isEn ? en.pillars[1].title : "تجهيز وتقطيع بدقة الجزار"}
          </p>
          <p className="mt-2 text-sm leading-relaxed text-ink-secondary">
            {isEn
              ? en.pillars[1].body
              : "كل قطعية تُشفّى وتُقطّع حسب استخدامك الفعلي (ستيك، طواجن، خضار، أو فرم طازج يومي) ثم تُغلق بالفاكيوم."}
          </p>
        </div>

        <div>
          <p className="font-serif text-lg font-bold text-ink">
            {isEn ? en.pillars[2].title : "توصيل مبرد بمواعيد دقيقة"}
          </p>
          <p className="mt-2 text-sm leading-relaxed text-ink-secondary">
            {isEn
              ? en.pillars[2].body
              : "يصل طلبك في الموعد المحدد داخل عبوات محكمة التبريد جاهزة للانتقال مباشرة إلى المطبخ أو الفريزر."}
          </p>
        </div>
      </div>
    </section>
  );
}
