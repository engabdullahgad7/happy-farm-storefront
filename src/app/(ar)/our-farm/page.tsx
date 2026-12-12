import type { Metadata } from "next";
import { RoyalReveal } from "@/components/ui/RoyalReveal";
import { FaqSection } from "@/components/home/FaqSection";
import { FollowTheFarm } from "@/components/our-farm/FollowTheFarm";
import Link from "next/link";
import { Button } from "@/components/ui/Button";

export const metadata: Metadata = {
  title: "تابع المزرعة والأسئلة الشائعة",
  description:
    "تابع المزرعة السعيدة على فيسبوك وانضم لجروبات واتساب المزرعة، مع إجابات الأسئلة الشائعة عن الطلب والتوصيل المبرد والدفع.",
  alternates: {
    canonical: "/our-farm",
    languages: { ar: "/our-farm", en: "/en/our-farm" },
  },
};

export default function OurFarmPage() {
  return (
    <div>
      {/* Page Header */}
      <section className="mx-auto max-w-3xl px-4 pb-2 pt-10 text-center sm:px-6 sm:pt-14">
        <p className="text-xs font-semibold tracking-[0.14em] text-accent">
          تابع المزرعة
        </p>
        <h1 className="mt-2 font-serif text-3xl font-bold text-ink sm:text-5xl">
          تابع المزرعة السعيدة
        </h1>
        <p className="mt-3 text-sm leading-relaxed text-ink-secondary sm:text-base">
          صفحة الفيسبوك وجروبات الواتس اللي بننشر فيها المتاح اليومي والعروض،
          وتحتها إجابات الأسئلة الشائعة عن الطلب والتوصيل المبرد والدفع.
        </p>
      </section>

      <FollowTheFarm isEn={false} />

      <RoyalReveal>
        <FaqSection />
      </RoyalReveal>

      {/* Calm Final CTA */}
      <section className="mx-auto max-w-3xl px-4 py-14 text-center sm:px-6 sm:py-20">
        <h2 className="font-serif text-2xl font-bold text-ink sm:text-4xl">
          جاهز لطلبك الأول من المزرعة السعيدة؟
        </h2>
        <p className="mt-3 text-xs text-ink-secondary sm:text-base">
          اختر البوكس المناسب لأسرتك أو تواصل معنا مباشرة لتفصيل تقطيعك — الدفع
          عند الاستلام أو عبر InstaPay.{" "}
          <Link
            href="/shop"
            className="font-semibold text-ink underline decoration-border-hairline underline-offset-4 hover:text-accent"
          >
            أو تسوّق لحوم بلدي بالقطعة من المتجر
          </Link>
        </p>
        <div className="mt-6 flex flex-wrap items-center justify-center gap-3 sm:mt-7">
          <Button href="/bundles" size="lg">
            استكشف البوكسات
          </Button>
        </div>
      </section>
    </div>
  );
}
