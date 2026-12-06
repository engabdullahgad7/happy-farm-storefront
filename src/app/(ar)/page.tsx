import { Button } from "@/components/ui/Button";
import { RoyalReveal } from "@/components/ui/RoyalReveal";
import { FeaturedBundles } from "@/components/home/FeaturedBundles";
import { CategoryGateways } from "@/components/home/CategoryGateways";
import { VipSpotlight } from "@/components/home/VipSpotlight";
import { B2bWholesaleBanner } from "@/components/home/B2bWholesaleBanner";
import { SITE_CONFIG } from "@/data/site";
import { buildWhatsAppUrl } from "@/lib/format";
import { resolveMediaSrc } from "@/lib/media";
import {
  getCategories,
  getFeaturedBundles,
  getProducts,
  getVipBundles,
} from "@/services/catalog";

export default async function HomePage() {
  const [featuredBundles, vipBundles, categories, products] = await Promise.all([
    getFeaturedBundles(),
    getVipBundles(),
    getCategories(),
    getProducts(),
  ]);

  const waUrl = buildWhatsAppUrl(
    "مرحباً فريق المزرعة السعيدة (HAPPY FARM)، أود التعرف على البوكسات والقطعيات المتاحة اليوم."
  );

  const heroSrc = resolveMediaSrc("/images/bundles/hero-signature-box.jpg");

  return (
    <div>
      {/* 1. Full-Bleed Cinematic Atelier Hero (Seamless Silk-Ivory in Light Mode, Royal Obsidian in Dark Mode — zero black/white seam cut) */}
      <section className="relative overflow-hidden bg-canvas text-ink dark:bg-[#0A0806] dark:text-[#FAF6EE]">
        {/* Desktop Full-Bleed Background Composition (meat gleams on LEFT, seamless canvas fade on RIGHT & bottom) */}
        {heroSrc && (
          <div className="pointer-events-none absolute inset-0 hidden lg:block">
            <img
              src={heroSrc}
              alt="المزرعة السعيدة — لحوم بلدي فاخرة على حجر البازلت الداكن"
              width={1376}
              height={768}
              loading="eager"
              fetchPriority="high"
              decoding="async"
              className="animate-royal-breath h-full w-full object-cover object-left"
            />
            {/* Adaptive directional fade: Silk-Ivory in Light Mode, Velvet Obsidian in Dark Mode */}
            <div
              className="absolute inset-0"
              style={{
                background:
                  "linear-gradient(270deg, rgb(var(--bg-canvas-rgb) / 0.98) 0%, rgb(var(--bg-canvas-rgb) / 0.88) 38%, rgb(var(--bg-canvas-rgb) / 0.28) 58%, rgb(var(--bg-canvas-rgb) / 0.04) 100%)",
              }}
            />
            <div className="absolute inset-x-0 bottom-0 h-32 bg-gradient-to-t from-canvas via-canvas/55 to-transparent dark:from-[#0A0806] dark:via-[#0A0806]/60" />
          </div>
        )}

        {/* Mobile Uncovered 16:9 Masterpiece Top Stage (0% crop, soft bottom dissolve straight into page canvas!) */}
        {heroSrc && (
          <div className="relative aspect-[16/9] w-full overflow-hidden lg:hidden">
            <img
              src={heroSrc}
              alt="المزرعة السعيدة — لحوم بلدي فاخرة على حجر البازلت الداكن"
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

        {/* Royal Hero Typography & Sculpted Architectural CTAs */}
        <div className="relative z-10 mx-auto max-w-6xl px-4 pb-10 pt-2 sm:px-6 lg:pb-16 lg:pt-20">
          <div className="max-w-xl text-right lg:py-8">
            <p className="inline-flex items-center gap-3 text-[11px] font-semibold tracking-[0.16em] text-accent dark:text-[#E5C98A] sm:text-xs">
              <span className="h-px w-8 bg-accent/70 dark:bg-[#D8B66C]/70" />
              <span>دار اللحوم البلدية الفاخرة · من مزارعنا مباشرة</span>
            </p>

            <h1 className="mt-4 font-serif text-4xl font-bold leading-[1.16] text-ink dark:text-[#FAF6EE] sm:text-5xl lg:text-[64px]">
              لحوم بلدي فاخرة.
              <span className="mt-1.5 block text-accent dark:text-[#E5C98A]">
                فخر المائدة المصرية.
              </span>
            </h1>

            <p className="mt-4 max-w-md text-xs leading-relaxed text-ink-secondary dark:text-[#CFC6B8] sm:mt-5 sm:text-base">
              {SITE_CONFIG.descriptionAr}
            </p>

            <div className="mt-7 flex flex-wrap items-center gap-3 sm:mt-9">
              <Button href="/bundles" size="lg">
                استكشف بوكسات التوفير
              </Button>
              <a
                href="/shop"
                className="inline-flex min-h-[48px] items-center justify-center rounded-xl border border-accent/40 bg-surface/80 px-6 text-sm font-semibold text-ink backdrop-blur-md transition-all hover:border-accent hover:bg-surface dark:border-[#D8B66C]/35 dark:bg-white/[0.04] dark:text-[#FAF6EE] dark:hover:border-[#E5C98A]/70 dark:hover:bg-white/[0.09]"
              >
                تسوّق بالقطعية (بالكيلو)
              </a>
            </div>
          </div>

          {/* Architectural Trust Floor seamlessly integrated into the Hero Stage */}
          <div className="mt-10 grid grid-cols-2 gap-y-5 border-t border-border-hairline pt-6 text-right dark:border-[#D8B66C]/18 sm:grid-cols-4 sm:divide-x sm:divide-x-reverse sm:divide-border-hairline dark:sm:divide-[#D8B66C]/15 lg:mt-16 lg:pt-7">
            <div className="sm:pl-5">
              <p className="font-serif text-xl font-bold text-accent dark:text-[#E5C98A] sm:text-2xl">
                100%
              </p>
              <p className="mt-0.5 text-[11px] text-ink-secondary dark:text-[#BFB5A6] sm:text-xs">
                بلدي خالص من مزارعنا
              </p>
            </div>
            <div className="sm:px-5">
              <p className="font-serif text-xl font-bold text-ink dark:text-[#FAF6EE] sm:text-2xl">
                فاكيوم
              </p>
              <p className="mt-0.5 text-[11px] text-ink-secondary dark:text-[#BFB5A6] sm:text-xs">
                تغليف مفرّغ يحفظ الطراوة
              </p>
            </div>
            <div className="sm:px-5">
              <p className="font-serif text-xl font-bold text-ink dark:text-[#FAF6EE] sm:text-2xl">
                0° – 4°
              </p>
              <p className="mt-0.5 text-[11px] text-ink-secondary dark:text-[#BFB5A6] sm:text-xs">
                توصيل مبرد يومياً
              </p>
            </div>
            <div className="sm:pr-5">
              <p className="font-serif text-xl font-bold text-ink dark:text-[#FAF6EE] sm:text-2xl">
                جملة وقطاعي
              </p>
              <p className="mt-0.5 text-[11px] text-ink-secondary dark:text-[#BFB5A6] sm:text-xs">
                للبيوت والفنادق والمصانع
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* 3. Featured Curated Bundles (Highest AOV Conversion Anchor) */}
      <RoyalReveal>
        <FeaturedBundles bundles={featuredBundles} />
      </RoyalReveal>

      {/* 4. Visual Luxury Department Gateways (Dark Obsidian Exhibition) */}
      <RoyalReveal>
        <CategoryGateways categories={categories} products={products} />
      </RoyalReveal>

      {/* 7. VIP & Grand Hosting Collection Spotlight */}
      <RoyalReveal>
        <VipSpotlight vipBundles={vipBundles} />
      </RoyalReveal>

      {/* 8. Wholesale / HORECA / Hotels / Factories Concierge */}
      <RoyalReveal>
        <B2bWholesaleBanner />
      </RoyalReveal>

      {/* 6. Calm Final CTA — the farm story, guarantee, reviews and FAQ live on /our-farm */}
      <section className="mx-auto max-w-3xl px-4 py-14 text-center sm:px-6 sm:py-20">
        <h2 className="font-serif text-2xl font-bold text-ink sm:text-4xl">
          جاهز لطلبك الأول من المزرعة السعيدة؟
        </h2>
        <p className="mt-3 text-xs text-ink-secondary sm:text-base">
          اختر البوكس المناسب لأسرتك أو تواصل معنا مباشرة لتفصيل تقطيعك — الدفع
          عند الاستلام أو عبر InstaPay.
        </p>
        <div className="mt-6 flex flex-wrap items-center justify-center gap-3 sm:mt-7">
          <Button href="/bundles" size="lg">
            استكشف البوكسات
          </Button>
          <Button
            href={waUrl}
            target="_blank"
            rel="noopener noreferrer"
            variant="outline"
            size="lg"
          >
            اطلب عبر واتساب
          </Button>
        </div>
      </section>
    </div>
  );
}
