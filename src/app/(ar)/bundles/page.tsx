import type { Metadata } from "next";
import { getBundles } from "@/services/catalog";
import { buildWhatsAppUrl } from "@/lib/format";
import { BundleCard } from "@/components/catalog/BundleCard";
import { Button } from "@/components/ui/Button";

export const metadata: Metadata = {
  title: "البوكسات والباقات المنسّقة",
  description:
    "أربع بوكسات لحوم بلدي منسّقة ومحدّدة المكونات بالكيلو — من 5 كجم لأسرة كاملة حتى 60 كجم للعزومات والضيافة الكبرى.",
  alternates: {
    canonical: "/bundles",
    languages: { ar: "/bundles", en: "/en/bundles" },
  },
};

export default async function BundlesPage() {
  const bundles = await getBundles();
  // «بوكسات الأسرة والشواء» now also carries the monthly pantry box;
  // the VIP section keeps the grand hosting box only.
  const standardBundles = bundles.filter(
    (b) => b.tier === "standard" || b.id === "bundle-monthly-estate"
  );
  const vipBundles = bundles.filter(
    (b) => b.tier === "vip" && b.id !== "bundle-monthly-estate"
  );

  const customOrderWa = buildWhatsAppUrl(
    "مرحباً فريق المزرعة السعيدة (HAPPY FARM)، أرغب في تفصيل بوكس مخصص حسب احتياج منزلي أو عزومتي."
  );

  return (
    <div className="mx-auto max-w-6xl px-4 pb-24 pt-10 sm:px-6 sm:pt-14">
      {/* Page Header */}
      <div className="mx-auto max-w-2xl text-center">
        <p className="text-xs font-semibold tracking-wider text-accent">
          مجموعة البوكسات المنسّقة
        </p>
        <h1 className="mt-2 font-serif text-3xl font-bold text-ink sm:text-5xl">
          بوكسات مصممة لبيتك وعزومتك
        </h1>
        <p className="mt-3 text-sm leading-relaxed text-ink-secondary sm:text-base">
          كل بوكس محدّد المكونات بالكيلو — اختر المقاس وأضفه للسلة مباشرة، أو
          استعرض المكونات التفصيلية قبل الطلب.
        </p>
      </div>

      {/* Standard Household Bundles */}
      <section className="mt-12">
        <div className="mb-6 flex items-baseline justify-between gap-4 border-b border-border-hairline pb-3">
          <h2 className="font-serif text-2xl font-bold text-ink">
            بوكسات الأسرة والشواء
          </h2>
          <span className="tabular-price text-xs text-ink-muted">
            1,730 – 8,850 ج.م
          </span>
        </div>

        <div className="grid gap-5 sm:gap-6 md:grid-cols-2 lg:grid-cols-3">
          {standardBundles.map((bundle) => (
            <BundleCard key={bundle.id} bundle={bundle} />
          ))}
        </div>
      </section>

      {/* VIP & Hosting Collection */}
      <section className="mt-16">
        <div className="mb-6 flex items-baseline justify-between gap-4 border-b border-border-hairline pb-3">
          <h2 className="font-serif text-2xl font-bold text-ink">
            الضيافة الكبرى (VIP)
          </h2>
          <span className="tabular-price text-xs text-ink-muted">
            10,900 – 19,500+ ج.م
          </span>
        </div>

        <div className="grid gap-5 sm:gap-6 md:grid-cols-2">
          {vipBundles.map((bundle) => (
            <BundleCard key={bundle.id} bundle={bundle} large />
          ))}
        </div>
      </section>

      {/* Custom Box Concierge Strip */}
      <section className="mt-16 rounded-[26px] border border-border-hairline bg-subtle/70 p-8 text-center sm:p-12">
        <h2 className="font-serif text-2xl font-bold text-ink sm:text-3xl">
          تحتاج تفصيل باقة خاصة أو عزومة بميزانية محددة؟
        </h2>
        <p className="mx-auto mt-2 max-w-xl text-sm text-ink-secondary">
          تواصل مباشرة مع فريق المزرعة السعيدة لتفصيل الأوزان والقطعيات وموعد
          التوصيل المبرد بالساعة.
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-3">
          <Button
            href={customOrderWa}
            target="_blank"
            rel="noopener noreferrer"
            size="lg"
          >
            تواصل مع مسؤول طلبات الـ VIP
          </Button>
          <Button href="/shop" variant="outline" size="lg">
            أو كوّن سلتك من الكتالوج الفردي
          </Button>
        </div>
      </section>
    </div>
  );
}
