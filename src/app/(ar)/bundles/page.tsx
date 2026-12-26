import type { Metadata } from "next";
import { getBundles } from "@/services/catalog";
import { BundleCard } from "@/components/catalog/BundleCard";
import { Button } from "@/components/ui/Button";

export const metadata: Metadata = {
  title: "باقات التوفير المنسّقة",
  description:
    "أربع باقات من اللحوم البلدية، بمكوّنات واضحة وأوزان من 5 كجم لأسرة كاملة إلى 60 كجم للعزومات والضيافة الكبرى.",
  alternates: {
    canonical: "/bundles",
    languages: { ar: "/bundles", en: "/en/bundles" },
  },
};

export default async function BundlesPage() {
  const bundles = await getBundles();

  return (
    <div className="mx-auto max-w-6xl px-4 pb-24 pt-10 sm:px-6 sm:pt-14">
      {/* Page Header */}
      <div className="mx-auto max-w-2xl text-center">
        <p className="text-xs font-semibold tracking-wider text-accent">
          تشكيلة المزرعة السعيدة
        </p>
        <h1 className="mt-2 font-serif text-3xl font-bold text-ink sm:text-5xl">
          باقات مصممة لبيتك وعزومتك
        </h1>
        <p className="mt-3 text-sm leading-relaxed text-ink-secondary sm:text-base">
          قارن بين الباقات الأربع، واختر المقاس المناسب، ثم أضف الباقة إلى السلة.
        </p>
      </div>

      {/* The four curated boxes: one set, one grid, identical order everywhere */}
      <section className="mt-12">
        <div className="grid gap-5 sm:gap-6 md:grid-cols-2 lg:grid-cols-4">
          {bundles.map((bundle) => (
            <BundleCard key={bundle.id} bundle={bundle} />
          ))}
        </div>
      </section>

    </div>
  );
}
