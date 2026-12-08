import type { Metadata } from "next";
import { getBundles } from "@/services/catalog";
import { BundleCard } from "@/components/catalog/BundleCard";
import { Button } from "@/components/ui/Button";

export const metadata: Metadata = {
  title: "Curated Meat Boxes",
  description:
    "Four curated baladi beef boxes with itemised weights — from a 5 kg family box up to a 60 kg VIP hosting provision.",
  alternates: {
    canonical: "/en/bundles",
    languages: { ar: "/bundles", en: "/en/bundles" },
  },
};

export default async function EnglishBundlesPage() {
  const bundles = await getBundles();

  return (
    <div className="mx-auto max-w-6xl px-4 pb-24 pt-10 sm:px-6 sm:pt-14">
      <div className="mx-auto max-w-2xl text-center">
        <p className="text-xs font-semibold tracking-wider text-accent">
          THE CURATED COLLECTION
        </p>
        <h1 className="mt-2 font-serif text-3xl font-bold text-ink sm:text-5xl">
          Boxes built for your kitchen and your table
        </h1>
        <p className="mt-3 text-sm leading-relaxed text-ink-secondary sm:text-base">
          Compare the four, pick a size, add it to the cart.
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
