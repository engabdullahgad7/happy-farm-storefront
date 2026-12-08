import type { Metadata } from "next";
import { getBundles } from "@/services/catalog";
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
          قارن الأربعة، اختار المقاس، وأضفه للسلة.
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
