"use client";

import { useState } from "react";
import { ChevronDown } from "lucide-react";
import { useIsEnglish } from "@/lib/i18n";
import { SECTIONS_EN } from "@/data/i18n/sections.en";

const FAQS_AR = [
  {
    q: "كيف نضمن جودة اللحم البلدي مع هذا السعر العادل؟",
    a: "لأننا نعمل مباشرةً من مزارعنا إلى منزلك بدون حلقات وسطاء أو تجار جملة، مما يتيح لك الحصول على لحم بلدي طازج ومختار بسعر عادل وثابت الجودة.",
  },
  {
    q: "كيف يتم تغليف اللحوم والحفاظ على برودتها أثناء التوصيل؟",
    a: "يتم تغليف كل قطعية باكدج واستريتش مغلف بإحكام مع كتابة اسم القطعية عليها، والتغليف سهل في تخزينه في الثلاجة أو الفريزر، وتُشحن داخل عبوات وسيارات مبردة بدرجة 0°–4°.",
  },
  {
    q: "هل يمكنني تعديل التقطيع أو تقسيم الوزن داخل البوكس؟",
    a: "نعم بالتأكيد. يمكنك طلب تقسيم الأوزان إلى عبوات نصف كيلو أو تحديد سُمك الستيك وطريقة التقطيع قبل تأكيد التجهيز.",
  },
  {
    q: "الوزن النهائي بيختلف عن اللي طلبته؟",
    a: "السعر اللي على الموقع تقديري على الوزن اللي اختارته، ولما الجزار يقطع ويوزن ممكن يطلع فرق بسيط بالزيادة أو النقص، والفاتورة النهائية بتتحسب على وزن الميزان. الفرق ده بتوافق عليه قبل تأكيد الطلب.",
  },
  {
    q: "ما هي طرق الدفع المتاحة للطلبات العادية والعزومات الكبرى؟",
    a: "نوفّر لك الحرية الكاملة: يمكنك اختيار الدفع نقداً عند الاستلام بدون أي دفع مسبق، أو التحويل السريع عبر إنستا باي (InstaPay) أو المحفظة الإلكترونية على رقم 01153079081 مع إرفاق صورة إيصال التحويل في محادثة الواتساب.",
  },
  {
    q: "كيف يتم احتساب أسعار قسم الدواجن (بورصة اليوم)؟",
    a: "تُحدّث إدارة المزرعة أسعار الدواجن الطازجة يومياً وفق البورصة، وإذا كان الصنف بسعر اليوم اللحظي تضيف الكمية التي تريدها لطلبك ونؤكد معك السعر النهائي قبل الشحن مباشرة.",
  },
];

export function FaqSection() {
  const isEn = useIsEnglish();
  const en = SECTIONS_EN.faq;
  const [openIndex, setOpenIndex] = useState<number | null>(0);
  const FAQS = isEn ? [...en.items] : FAQS_AR;

  return (
    <section className="border-t border-border-hairline bg-subtle/40 py-16 sm:py-24">
      <div className="mx-auto max-w-3xl px-4 sm:px-6">
        <div className="text-center">
          <p className="text-xs font-semibold tracking-wider text-accent">
            {isEn ? en.kicker : "الأسئلة الشائعة"}
          </p>
          <h2 className="mt-2 font-serif text-3xl font-bold text-ink sm:text-4xl">
            {isEn ? en.title : "إجابات واضحة قبل أول طلب"}
          </h2>
        </div>

        <div className="mt-10 divide-y divide-border-hairline rounded-card border border-border-hairline bg-surface">
          {FAQS.map((item, idx) => {
            const isOpen = openIndex === idx;
            return (
              <div key={item.q}>
                <button
                  type="button"
                  onClick={() => setOpenIndex(isOpen ? null : idx)}
                  aria-expanded={isOpen}
                  className={`flex w-full items-center justify-between gap-4 px-6 py-5 ${isEn ? "text-left" : "text-right"} transition-colors hover:bg-subtle/40`}
                >
                  <span className="text-sm font-semibold text-ink sm:text-base">
                    {item.q}
                  </span>
                  <ChevronDown
                    className={`h-4 w-4 shrink-0 text-ink-muted transition-transform duration-200 ${
                      isOpen ? "rotate-180 text-accent" : ""
                    }`}
                  />
                </button>
                {isOpen && (
                  <div className="px-6 pb-5 text-sm leading-relaxed text-ink-secondary">
                    {item.a}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
