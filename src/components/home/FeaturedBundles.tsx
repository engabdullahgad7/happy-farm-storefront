"use client";

import type { Bundle } from "@/types/store";
import { BundleCard } from "@/components/catalog/BundleCard";
import { Button } from "@/components/ui/Button";
import { useIsEnglish } from "@/lib/i18n";
import { SECTIONS_EN } from "@/data/i18n/sections.en";

interface FeaturedBundlesProps {
  bundles: Bundle[];
}

export function FeaturedBundles({ bundles }: FeaturedBundlesProps) {
  const isEn = useIsEnglish();
  const en = SECTIONS_EN.featuredBundles;
  const base = isEn ? "/en" : "";
  return (
    <section
      id="bundles"
      className="mx-auto max-w-6xl px-4 py-16 sm:px-6 sm:py-24"
    >
      <div className="mx-auto max-w-2xl text-center">
        <p className="inline-flex items-center justify-center gap-3 text-[11px] font-semibold tracking-[0.14em] text-accent">
          <span className="h-px w-6 bg-accent/60" />
          <span>{isEn ? en.kicker : "البوكسات المنسّقة — أوفر وأسهل لبيتك"}</span>
          <span className="h-px w-6 bg-accent/60" />
        </p>
        <h2 className="mt-3 font-serif text-3xl font-bold text-ink sm:text-4xl">
          {isEn ? en.title : "تشكيلات مدروسة بدون حيرة"}
        </h2>
        <p className="mt-2 text-sm text-ink-secondary">
          {isEn
            ? "Pick the size on the card, then add it to the cart."
            : "اختر المقاس من الكارت وأضفه للسلة مباشرة."}
        </p>
      </div>

      <div className="mt-10 grid gap-5 sm:grid-cols-2 sm:gap-6 lg:grid-cols-3">
        {bundles.map((bundle) => (
          <BundleCard key={bundle.id} bundle={bundle} />
        ))}
      </div>

      <div className="mt-10 text-center">
        <Button href={`${base}/bundles`} variant="outline" size="md">
          {isEn ? en.cta : "عرض كل البوكسات وباقات العزومات (VIP)"}
        </Button>
      </div>
    </section>
  );
}
