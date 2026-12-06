import type { Metadata } from "next";
import { getBundles } from "@/services/catalog";
import { buildWhatsAppUrl } from "@/lib/format";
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
  // The monthly pantry box now sits inside the family & grill section;
  // the VIP section keeps the grand hosting box only.
  const standardBundles = bundles.filter(
    (b) => b.tier === "standard" || b.id === "bundle-monthly-estate"
  );
  const vipBundles = bundles.filter(
    (b) => b.tier === "vip" && b.id !== "bundle-monthly-estate"
  );

  const customOrderWa = buildWhatsAppUrl(
    "Hello Happy Farm team, I'd like a custom box tailored to my household or event."
  );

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
          Every box is itemised down to the kilo — pick your size and add it
          straight to the cart, or review the full contents first.
        </p>
      </div>

      <section className="mt-12">
        <div className="mb-6 flex items-baseline justify-between gap-4 border-b border-border-hairline pb-3">
          <h2 className="font-serif text-2xl font-bold text-ink">
            Family &amp; Grill boxes
          </h2>
          <span className="tabular-price text-xs text-ink-muted">
            EGP 1,730 – 8,850
          </span>
        </div>

        <div className="grid gap-5 sm:gap-6 md:grid-cols-2 lg:grid-cols-3">
          {standardBundles.map((bundle) => (
            <BundleCard key={bundle.id} bundle={bundle} />
          ))}
        </div>
      </section>

      <section className="mt-16">
        <div className="mb-6 flex items-baseline justify-between gap-4 border-b border-border-hairline pb-3">
          <h2 className="font-serif text-2xl font-bold text-ink">
            Grand hosting (VIP)
          </h2>
          <span className="tabular-price text-xs text-ink-muted">
            EGP 10,900 – 19,500+
          </span>
        </div>

        <div className="grid gap-5 sm:gap-6 md:grid-cols-2">
          {vipBundles.map((bundle) => (
            <BundleCard key={bundle.id} bundle={bundle} large />
          ))}
        </div>
      </section>

      <section className="mt-16 rounded-[26px] border border-border-hairline bg-subtle/70 p-8 text-center sm:p-12">
        <h2 className="font-serif text-2xl font-bold text-ink sm:text-3xl">
          Need a custom box or a banquet on a set budget?
        </h2>
        <p className="mx-auto mt-2 max-w-xl text-sm text-ink-secondary">
          Talk to the Happy Farm team directly to tailor the weights, the cuts and
          the chilled delivery slot.
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-3">
          <Button
            href={customOrderWa}
            target="_blank"
            rel="noopener noreferrer"
            size="lg"
          >
            Talk to the VIP order manager
          </Button>
          <Button href="/en/shop" variant="outline" size="lg">
            Or build your basket from the catalogue
          </Button>
        </div>
      </section>
    </div>
  );
}
