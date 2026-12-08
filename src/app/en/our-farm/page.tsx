import type { Metadata } from "next";
import { RoyalReveal } from "@/components/ui/RoyalReveal";
import { FaqSection } from "@/components/home/FaqSection";
import { FollowTheFarm } from "@/components/our-farm/FollowTheFarm";
import { Button } from "@/components/ui/Button";
import { buildWhatsAppUrl } from "@/lib/format";

export const metadata: Metadata = {
  title: "Follow the farm & FAQs",
  description:
    "Follow Happy Farm on Facebook and join the farm's WhatsApp groups, plus answers to the common questions about ordering, chilled delivery and payment.",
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
          FOLLOW THE FARM
        </p>
        <h1 className="mt-2 font-serif text-3xl font-bold text-ink sm:text-5xl">
          Follow Happy Farm
        </h1>
        <p className="mt-3 text-sm leading-relaxed text-ink-secondary sm:text-base">
          The Facebook page and WhatsApp groups where daily availability and
          offers are posted, followed by the answers to the common questions
          about ordering, chilled delivery and payment.
        </p>
      </section>

      <FollowTheFarm isEn />

      <RoyalReveal>
        <FaqSection />
      </RoyalReveal>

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
