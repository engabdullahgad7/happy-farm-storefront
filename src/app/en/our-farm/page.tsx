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
  title: "Our Farm & Quality Promise",
  description:
    "Where Happy Farm beef comes from: supervised breeding and feeding, butcher-grade trimming, inspect-before-you-pay guarantee, chilled delivery zones, customer reviews and the ordering steps.",
  alternates: {
    canonical: "/en/our-farm",
    languages: { ar: "/our-farm", en: "/en/our-farm" },
  },
};

export default function EnglishOurFarmPage() {
  const waUrl = buildWhatsAppUrl(
    "Hello Happy Farm team, I have a question about the farm and the preparation before I order."
  );

  return (
    <div>
      <section className="mx-auto max-w-3xl px-4 pb-2 pt-10 text-center sm:px-6 sm:pt-14">
        <p className="text-xs font-semibold tracking-[0.14em] text-accent">
          OUR FARM
        </p>
        <h1 className="mt-2 font-serif text-3xl font-bold text-ink sm:text-5xl">
          From our farm to your table
        </h1>
        <p className="mt-3 text-sm leading-relaxed text-ink-secondary sm:text-base">
          Everything worth knowing before your first order: where the meat comes
          from, how it is cut and packed, the inspect-before-you-pay guarantee,
          and the chilled delivery zones.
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

      <FollowTheFarm isEn={true} />

      <section className="mx-auto max-w-3xl px-4 py-14 text-center sm:px-6 sm:py-20">
        <h2 className="font-serif text-2xl font-bold text-ink sm:text-4xl">
          Ready for your first Happy Farm order?
        </h2>
        <p className="mt-3 text-xs text-ink-secondary sm:text-base">
          Pick the box that fits your household, or message us to tailor the
          cutting — cash on delivery or InstaPay.
        </p>
        <div className="mt-6 flex flex-wrap items-center justify-center gap-3 sm:mt-7">
          <Button href="/en/bundles" size="lg">
            Explore the boxes
          </Button>
          <Button
            href={waUrl}
            target="_blank"
            rel="noopener noreferrer"
            variant="outline"
            size="lg"
          >
            Order on WhatsApp
          </Button>
        </div>
      </section>
    </div>
  );
}
