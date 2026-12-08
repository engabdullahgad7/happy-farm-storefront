import type { Metadata } from "next";
import { Button } from "@/components/ui/Button";
import { RoyalReveal } from "@/components/ui/RoyalReveal";
import { FeaturedBundles } from "@/components/home/FeaturedBundles";
import { CategoryGateways } from "@/components/home/CategoryGateways";
import { VipSpotlight } from "@/components/home/VipSpotlight";
import { B2bWholesaleBanner } from "@/components/home/B2bWholesaleBanner";
import { buildWhatsAppUrl } from "@/lib/format";
import { resolveMediaSrc } from "@/lib/media";
import {
  getCategories,
  getFeaturedBundles,
  getProducts,
  getVipBundles,
} from "@/services/catalog";

export const metadata: Metadata = {
  title: "Happy Farm | Premium Baladi Beef, Cut Fresh to Order",
  description:
    "Premium baladi beef, ready-to-cook butchery and farm dairy — cut fresh to order, tightly packed and delivered chilled across Cairo & Giza.",
  alternates: {
    canonical: "/en",
    languages: { ar: "/", en: "/en" },
  },
};

const TRUST = [
  { value: "100%", label: "Baladi beef from our own farm" },
  { value: "Packed", label: "Tightly sealed, easy to store" },
  { value: "0° – 4°", label: "Chilled delivery, every day" },
  { value: "B2B & retail", label: "Homes, hotels and factories" },
];

export default async function EnglishHomePage() {
  const [featuredBundles, vipBundles, categories, products] = await Promise.all([
    getFeaturedBundles(),
    getVipBundles(),
    getCategories(),
    getProducts(),
  ]);

  const waUrl = buildWhatsAppUrl(
    "Hello Happy Farm team, I'd like to know more about today's boxes and cuts."
  );

  const heroSrc = resolveMediaSrc("/images/bundles/hero-signature-box.jpg");

  return (
    <div>
      {/* Cinematic Atelier Hero — same art direction, English hierarchy */}
      <section className="relative overflow-hidden bg-canvas text-ink dark:bg-[#0A0806] dark:text-[#FAF6EE]">
        {heroSrc && (
          <div className="pointer-events-none absolute inset-0 hidden lg:block">
            <img
              src={heroSrc}
              alt="Happy Farm — premium baladi beef on dark basalt stone"
              width={1376}
              height={768}
              loading="eager"
              fetchPriority="high"
              decoding="async"
              className="animate-royal-breath h-full w-full object-cover object-left"
            />
            <div
              className="absolute inset-0"
              style={{
                background:
                  "linear-gradient(90deg, rgb(var(--bg-canvas-rgb) / 0.04) 0%, rgb(var(--bg-canvas-rgb) / 0.28) 42%, rgb(var(--bg-canvas-rgb) / 0.88) 62%, rgb(var(--bg-canvas-rgb) / 0.98) 100%)",
              }}
            />
            <div className="absolute inset-x-0 bottom-0 h-32 bg-gradient-to-t from-canvas via-canvas/55 to-transparent dark:from-[#0A0806] dark:via-[#0A0806]/60" />
          </div>
        )}

        {heroSrc && (
          <div className="relative aspect-[16/9] w-full overflow-hidden lg:hidden">
            <img
              src={heroSrc}
              alt="Happy Farm — premium baladi beef on dark basalt stone"
              width={1376}
              height={768}
              loading="eager"
              fetchPriority="high"
              decoding="async"
              className="animate-royal-breath h-full w-full object-cover object-left"
            />
            <div className="absolute inset-x-0 -bottom-px h-24 bg-gradient-to-t from-canvas via-canvas/75 to-transparent dark:from-[#0A0806] dark:via-[#0A0806]/65" />
          </div>
        )}

        <div className="relative z-10 mx-auto max-w-6xl px-4 pb-10 pt-2 sm:px-6 lg:pb-16 lg:pt-20">
          <div className="max-w-xl text-left lg:ml-auto lg:py-8">
            <p className="inline-flex items-center gap-3 text-[11px] font-semibold tracking-[0.16em] text-accent dark:text-[#E5C98A] sm:text-xs">
              <span className="h-px w-8 bg-accent/70 dark:bg-[#D8B66C]/70" />
              <span>THE BALADI BUTCHERY · FARM TO TABLE</span>
            </p>

            <h1 className="mt-4 font-serif text-4xl font-bold leading-[1.1] text-ink dark:text-[#FAF6EE] sm:text-5xl lg:text-[62px]">
              Premium baladi beef.
              <span className="mt-1.5 block text-accent dark:text-[#E5C98A]">
                The pride of the Egyptian table.
              </span>
            </h1>

            <p className="mt-4 max-w-md text-sm leading-relaxed text-ink-secondary dark:text-[#CFC6B8] sm:mt-5 sm:text-base">
              Hand-selected baladi beef, ready-to-cook butchery and pure farm
              dairy — cut fresh to order, tightly packed and delivered chilled
              across Cairo &amp; Giza.
            </p>

            <div className="mt-7 flex flex-wrap items-center gap-3 sm:mt-9">
              <Button href="/en/bundles" size="lg">
                Explore the saving boxes
              </Button>
              <a
                href="/en/shop"
                className="inline-flex min-h-[48px] items-center justify-center rounded-xl border border-accent/40 bg-surface/80 px-6 text-sm font-semibold text-ink backdrop-blur-md transition-all hover:border-accent hover:bg-surface dark:border-[#D8B66C]/35 dark:bg-white/[0.04] dark:text-[#FAF6EE] dark:hover:border-[#E5C98A]/70 dark:hover:bg-white/[0.09]"
              >
                Shop cuts by the kilo
              </a>
            </div>
          </div>

          <div className="mt-10 grid grid-cols-2 gap-y-5 border-t border-border-hairline pt-6 text-left dark:border-[#D8B66C]/18 sm:grid-cols-4 sm:divide-x sm:divide-border-hairline dark:sm:divide-[#D8B66C]/15 lg:mt-16 lg:pt-7">
            {TRUST.map((item) => (
              <div key={item.value} className="sm:px-5">
                <p className="font-serif text-xl font-bold text-accent dark:text-[#E5C98A] sm:text-2xl">
                  {item.value}
                </p>
                <p className="mt-0.5 text-[11px] text-ink-secondary dark:text-[#BFB5A6] sm:text-xs">
                  {item.label}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <RoyalReveal>
        <FeaturedBundles bundles={featuredBundles} />
      </RoyalReveal>

      <RoyalReveal>
        <CategoryGateways categories={categories} products={products} />
      </RoyalReveal>

      <RoyalReveal>
        <VipSpotlight vipBundles={vipBundles} />
      </RoyalReveal>

      <RoyalReveal>
        <B2bWholesaleBanner />
      </RoyalReveal>

      <section className="mx-auto max-w-3xl px-4 py-14 text-center sm:px-6 sm:py-20">
        <h2 className="font-serif text-2xl font-bold text-ink sm:text-4xl">
          Ready for your first Happy Farm order?
        </h2>
        <p className="mt-3 text-xs text-ink-secondary sm:text-base">
          Pick the box that fits your household, or message us to specify your
          own cuts — cash on delivery or InstaPay.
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
