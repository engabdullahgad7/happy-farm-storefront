import type { Metadata } from "next";
import { RoyalReveal } from "@/components/ui/RoyalReveal";
import { FarmPromise } from "@/components/home/FarmPromise";
import { HowItWorks } from "@/components/home/HowItWorks";
import { CoverageGuaranteeStrip } from "@/components/home/CoverageGuaranteeStrip";
import { CustomerReviewsStrip } from "@/components/home/CustomerReviewsStrip";
import { FaqSection } from "@/components/home/FaqSection";
import { FollowTheFarm } from "@/components/our-farm/FollowTheFarm";
import { Button } from "@/components/ui/Button";
import { buildWhatsAppUrl } from "@/lib/format";

export const metadata: Metadata = {
  title: "عن المزرعة وضمان الجودة",
  description:
    "مصدر لحوم المزرعة السعيدة: تربية وتغذية تحت إشراف بيطري، تقطيع بدقة الجزار، ضمان معاينة قبل الدفع، نطاق التوصيل المبرد، آراء العملاء، وخطوات الطلب.",
  alternates: {
    canonical: "/our-farm",
    languages: { ar: "/our-farm", en: "/en/our-farm" },
  },
};

export default function OurFarmPage() {
  const waUrl = buildWhatsAppUrl(
    "مرحباً فريق المزرعة السعيدة (HAPPY FARM)، عندي سؤال عن المزرعة والتجهيز قبل ما أطلب."
  );

  return (
    <div>
      {/* Page Header */}
      <section className="mx-auto max-w-3xl px-4 pb-2 pt-10 text-center sm:px-6 sm:pt-14">
        <p className="text-xs font-semibold tracking-[0.14em] text-accent">
          عن المزرعة
        </p>
        <h1 className="mt-2 font-serif text-3xl font-bold text-ink sm:text-5xl">
          من مزارعنا إلى مائدتك
        </h1>
        <p className="mt-3 text-sm leading-relaxed text-ink-secondary sm:text-base">
          كل التفاصيل اللي بتحب تعرفها قبل أول طلب: مصدر اللحمة، طريقة التقطيع
          والتغليف، ضمان المعاينة قبل الدفع، ونطاق التوصيل المبرد.
        </p>
      </section>

      <RoyalReveal>
        <FarmPromise />
      </RoyalReveal>

      <RoyalReveal>
        <HowItWorks />
      </RoyalReveal>

      <RoyalReveal>
        <CoverageGuaranteeStrip />
      </RoyalReveal>

      <RoyalReveal>
        <CustomerReviewsStrip />
      </RoyalReveal>

      <RoyalReveal>
        <FaqSection />
      </RoyalReveal>

      <FollowTheFarm isEn={false} />

      {/* Calm Final CTA */}
      <section className="mx-auto max-w-3xl px-4 py-14 text-center sm:px-6 sm:py-20">
        <h2 className="font-serif text-2xl font-bold text-ink sm:text-4xl">
          جاهز لطلبك الأول من المزرعة السعيدة؟
        </h2>
        <p className="mt-3 text-xs text-ink-secondary sm:text-base">
          اختر البوكس المناسب لأسرتك أو تواصل معنا مباشرة لتفصيل تقطيعك — الدفع
          عند الاستلام أو عبر InstaPay.
        </p>
        <div className="mt-6 flex flex-wrap items-center justify-center gap-3 sm:mt-7">
          <Button href="/bundles" size="lg">
            استكشف البوكسات
          </Button>
          <Button
            href={waUrl}
            target="_blank"
            rel="noopener noreferrer"
            variant="outline"
            size="lg"
          >
            اطلب عبر واتساب
          </Button>
        </div>
      </section>
    </div>
  );
}
