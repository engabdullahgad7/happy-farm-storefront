import { PRODUCTS, PRODUCT_CATEGORIES } from "@/data/products";
import { BUNDLES } from "@/data/bundles";
import { resolveMediaSrc } from "@/lib/media";
import { SITE_CONFIG } from "@/data/site";
import type { CartItem, Product, ProductCategoryId } from "@/types/store";

export interface SmartSuggestion {
  uid: string;
  product: Product;
  imageSrc: string | null;
  reasonAr: string;
  badgeAr: string;
  unitPriceEgp: number | null;
  variantSummaryAr: string;
}

export interface CategoryNudge {
  id: ProductCategoryId;
  titleAr: string;
  pitchAr: string;
  href: string;
}

export interface RewardTier {
  thresholdEgp: number;
  shortLabelAr: string;
  unlocked: boolean;
}

export interface RewardLadderState {
  tiers: RewardTier[];
  overallPct: number;
  headlineAr: string;
  sublineAr: string;
  nextGapEgp: number;
  nextLabelAr: string | null;
}

const PRODUCT_BY_ID = new Map(PRODUCTS.map((p) => [p.id, p]));
const BUNDLE_BY_ID = new Map(BUNDLES.map((b) => [b.id, b]));

/** Curated Egyptian culinary pairings keyed by trigger category */
const PAIRING_PLAYBOOK: Record<
  ProductCategoryId | "bundle",
  Array<{ id: string; reasonAr: string; badgeAr: string }>
> = {
  steaks: [
    {
      id: "prod-butter-buffalo",
      reasonAr: "لتحمير الستيك بلمعة ونكهة المطاعم الفاخرة",
      badgeAr: "الأكثر طلباً مع الستيك",
    },
    {
      id: "prod-sogok",
      reasonAr: "يكمّل سفرة الشواء بتتبيلة المزرعة الخاصة",
      badgeAr: "ثنائي الشواء",
    },
    {
      id: "prod-hawawshi",
      reasonAr: "5 أرغفة حواوشي جاهزة على الجريل في 7 دقائق",
      badgeAr: "سريع وموفّر",
    },
    {
      id: "prod-kofta-hati",
      reasonAr: "كفتة حاتي بلدي متبّلة وجاهزة على الفحم",
      badgeAr: "اختيار الويك إند",
    },
    {
      id: "prod-honey",
      reasonAr: "عسل نحل نقي 100% للتحلية أو تتبيلات الجريل",
      badgeAr: "نقي 100%",
    },
    {
      id: "prod-butter-cow",
      reasonAr: "سرّ ريحة الطاجن والخضار البيتي الأصيل",
      badgeAr: "أساسي المطبخ",
    },
    {
      id: "prod-mombar-stuffed",
      reasonAr: "إضافة ملكية جاهزة للسلق بدون أي مجهود",
      badgeAr: "محبوب العائلات",
    },
    {
      id: "prod-sambosa-meat",
      reasonAr: "مقبلات مقرمشة تكمّل سفرة الغداء في دقائق",
      badgeAr: "مقبلات جاهزة",
    },
    {
      id: "prod-chicken-baladi",
      reasonAr: "تنوّع طازج لسفرة الأسبوع بسعر بورصة اليوم",
      badgeAr: "ذبح اليوم",
    },
  ],
  artisan: [
    {
      id: "prod-hawawshi",
      reasonAr: "5 أرغفة محشوة لحم بلدي — عشاء سريع للعائلة",
      badgeAr: "أوفر اختيار",
    },
    {
      id: "prod-sambosa-cheese",
      reasonAr: "مقرمشة بخلطة أجبان طبيعية بجانب المشويات",
      badgeAr: "مفضل الأطفال",
    },
    {
      id: "prod-butter-buffalo",
      reasonAr: "زبدة فلاحي نقية ترفع طعم كل وصفة بيتي",
      badgeAr: "طبيعي 100%",
    },
    {
      id: "prod-fillet-solo",
      reasonAr: "قطعية فلتو فاخرة تدلّع بها سفرة الويك إند",
      badgeAr: "الأكثر طراوة",
    },
    {
      id: "prod-chicken-panee",
      reasonAr: "بانيه طازج منقذ الغداء السريع طوال الأسبوع",
      badgeAr: "سريع التحضير",
    },
    {
      id: "prod-mombar-stuffed",
      reasonAr: "أكلة المزاج ما تكملش غير بالممبار المحشي البيتي",
      badgeAr: "ثنائي المزاج",
    },
    {
      id: "prod-moza",
      reasonAr: "موزة بلدي تذوب في الفتة والطواجن",
      badgeAr: "للطواجن والفتة",
    },
    {
      id: "prod-honey",
      reasonAr: "تحلية طبيعية نقية من مناحل المزرعة",
      badgeAr: "إضافة مميزة",
    },
  ],
  dairy: [
    {
      id: "prod-fillet-solo",
      reasonAr: "عرق فلتو طري يتشوّح في الزبدة الفلاحي في 5 دقائق",
      badgeAr: "ثنائي فاخر",
    },
    {
      id: "prod-kofta-dawood",
      reasonAr: "كفتة داوود باشا جاهزة للصلصة والغداء السريع",
      badgeAr: "جاهز للطهي",
    },
    {
      id: "prod-honey",
      reasonAr: "فطار المزرعة الكامل: زبدة فلاحي مع عسل نحل صافي",
      badgeAr: "فطار فاخر",
    },
    {
      id: "prod-chicken-baladi",
      reasonAr: "فراخ بلدي طازجة للتحمير بالزبدة الفلاحي",
      badgeAr: "طازج يومياً",
    },
    {
      id: "prod-mafrum-special",
      reasonAr: "مفروم بلدي قليل الدهن — أساسي كل مطبخ أسبوعي",
      badgeAr: "لا غنى عنه",
    },
    {
      id: "prod-butter-buffalo",
      reasonAr: "لمعة وطعم بيّتي لتحمير الفراخ والبانيه",
      badgeAr: "سر الطعم",
    },
    {
      id: "prod-sogok",
      reasonAr: "تنوّع شهي للعشاء بجانب وجبات الدواجن",
      badgeAr: "الأكثر طلباً",
    },
    {
      id: "prod-sambosa-cheese",
      reasonAr: "مقبلات سريعة جاهزة للقلي أو الإير فراير",
      badgeAr: "تكمّل السفرة",
    },
  ],
  bundle: [
    {
      id: "prod-butter-buffalo",
      reasonAr: "90% من عملاء البوكسات يضيفون زبدة المزرعة لطلبهم",
      badgeAr: "إضافة الـ VIP",
    },
    {
      id: "prod-honey",
      reasonAr: "عسل نحل صافي يصلك في نفس التوصيلة المبردة مجاناً",
      badgeAr: "بدون شحن إضافي",
    },
    {
      id: "prod-hawawshi",
      reasonAr: "وجبة سريعة جاهزة أول ما يوصلك البوكس",
      badgeAr: "جاهز فوراً",
    },
    {
      id: "prod-mombar-stuffed",
      reasonAr: "مفاجأة شهية تكمّل عزومتك بدون تعب",
      badgeAr: "اختيار العزومات",
    },
    {
      id: "prod-chicken-panee",
      reasonAr: "أضف دواجن طازجة في نفس الطلب المبرد",
      badgeAr: "ذبح اليوم",
    },
  ],
};

const CATEGORY_PITCHES: Record<ProductCategoryId, string> = {
  steaks: "فلتو، ريب أي، موزة، مفروم يومي",
  artisan: "حواوشي، سجق، كفتة، كبدة، كوارع",
  dairy: "زبدة فلاحي وعسل صافي وفراخ بسعر اليوم",
};

function buildSuggestion(
  product: Product,
  reasonAr: string,
  badgeAr: string
): SmartSuggestion {
  const defaultCut = product.cutOptions[0]?.labelAr || "تقطيع قياسي";
  const isPerKg = product.pricingMode === "per_kg";
  const unitText = isPerKg ? "1 كجم" : `1 ${product.unitLabelAr}`;
  return {
    uid: `product:${product.id}:${unitText}:${defaultCut}`,
    product,
    imageSrc: resolveMediaSrc(product.imagePath),
    reasonAr,
    badgeAr,
    unitPriceEgp: product.priceEgp,
    variantSummaryAr: `${unitText} • ${defaultCut}`,
  };
}

/**
 * Intelligent cart-aware pairing engine:
 * - Inspects the most recently added item's category first
 * - Excludes products already in the cart
 * - Highlights gap-bridging items when close to free chilled shipping (4,000 EGP)
 */
export function getSmartRecommendations(
  cartItems: CartItem[],
  remainingForFreeShippingEgp: number,
  limit = 3
): SmartSuggestion[] {
  const inCartIds = new Set(cartItems.map((i) => i.refId));
  const candidatePool: Array<{
    id: string;
    reasonAr: string;
    badgeAr: string;
  }> = [];

  // Prioritize pairings for the MOST RECENTLY added item, then earlier items
  const reversed = [...cartItems].reverse();
  for (const item of reversed) {
    if (item.kind === "bundle" || BUNDLE_BY_ID.has(item.refId)) {
      candidatePool.push(...PAIRING_PLAYBOOK.bundle);
    } else {
      const prod = PRODUCT_BY_ID.get(item.refId);
      if (prod && PAIRING_PLAYBOOK[prod.category]) {
        candidatePool.push(...PAIRING_PLAYBOOK[prod.category]);
      }
    }
  }

  // Always top up with universal best-sellers across different categories
  candidatePool.push(
    ...PAIRING_PLAYBOOK.bundle,
    ...PAIRING_PLAYBOOK.steaks,
    ...PAIRING_PLAYBOOK.artisan
  );

  const seen = new Set<string>();
  const uniqueSuggestions: SmartSuggestion[] = [];

  for (const cand of candidatePool) {
    if (inCartIds.has(cand.id) || seen.has(cand.id)) continue;
    const prod = PRODUCT_BY_ID.get(cand.id);
    if (!prod || !prod.inStock) continue;
    seen.add(cand.id);

    let badgeAr = cand.badgeAr;
    // Dynamic conversion cue if adding this single item unlocks free shipping!
    if (
      remainingForFreeShippingEgp > 0 &&
      remainingForFreeShippingEgp <= 500 &&
      prod.priceEgp !== null &&
      prod.priceEgp >= remainingForFreeShippingEgp
    ) {
      badgeAr = "يفتح الشحن المجاني فوراً!";
    }

    uniqueSuggestions.push(buildSuggestion(prod, cand.reasonAr, badgeAr));
  }

  // If very close to free shipping, bubble up any single item that instantly unlocks it
  if (remainingForFreeShippingEgp > 0 && remainingForFreeShippingEgp <= 500) {
    uniqueSuggestions.sort((a, b) => {
      const aUnlocks =
        a.unitPriceEgp !== null && a.unitPriceEgp >= remainingForFreeShippingEgp
          ? 1
          : 0;
      const bUnlocks =
        b.unitPriceEgp !== null && b.unitPriceEgp >= remainingForFreeShippingEgp
          ? 1
          : 0;
      return bUnlocks - aUnlocks;
    });
  }

  return uniqueSuggestions.slice(0, limit);
}

/** Suggests unexplored departments not yet represented in the customer's cart */
export function getMissingCategories(
  cartItems: CartItem[],
  limit = 4
): CategoryNudge[] {
  const presentCats = new Set<ProductCategoryId>();
  for (const item of cartItems) {
    const prod = PRODUCT_BY_ID.get(item.refId);
    if (prod) presentCats.add(prod.category);
  }

  return PRODUCT_CATEGORIES.filter((c) => !presentCats.has(c.id))
    .slice(0, limit)
    .map((c) => ({
      id: c.id,
      titleAr: c.titleAr,
      pitchAr: CATEGORY_PITCHES[c.id],
      href: `/shop?category=${c.id}`,
    }));
}

/**
 * Two honest steps, both true in the checkout maths:
 *   1,000 ج.م → free portioning & packing (a real service we do by hand)
 *   4,000 ج.م → free chilled delivery (SITE_CONFIG.freeShippingThresholdEgp)
 * Anything that promised free shipping below the real threshold has been removed.
 */
export function computeRewardLadder(
  subtotalEgp: number,
  hasFreeDeliveryBundle: boolean
): RewardLadderState {
  const freeShippingAt = SITE_CONFIG.freeShippingThresholdEgp;
  const portioningAt = 1000;

  const t1 = subtotalEgp >= portioningAt;
  const t2 = subtotalEgp >= freeShippingAt || hasFreeDeliveryBundle;

  const tiers: RewardTier[] = [
    { thresholdEgp: portioningAt, shortLabelAr: "تقسيم وتغليف مجاني", unlocked: t1 },
    { thresholdEgp: freeShippingAt, shortLabelAr: "شحن مبرد مجاني", unlocked: t2 },
  ];

  const overallPct = t2
    ? 100
    : Math.min(98, Math.max(6, Math.round((subtotalEgp / freeShippingAt) * 100)));

  if (t2) {
    return {
      tiers,
      overallPct: 100,
      headlineAr: "مبروك! التوصيل المبرد أصبح مجانياً بالكامل",
      sublineAr: "الشحن المبرد مجاني والتقسيم والتغليف على حسابنا.",
      nextGapEgp: 0,
      nextLabelAr: null,
    };
  }

  const gapToFree = Math.max(0, freeShippingAt - subtotalEgp);
  if (t1) {
    return {
      tiers,
      overallPct,
      headlineAr: `متبقي ${gapToFree.toLocaleString("en-US")} ج.م فقط للشحن المبرد المجاني!`,
      sublineAr: `تم فتح التقسيم والتغليف المجاني — ووفّر رسوم التوصيل (${SITE_CONFIG.deliveryFeeEgp} ج.م).`,
      nextGapEgp: gapToFree,
      nextLabelAr: "الشحن المبرد المجاني",
    };
  }

  return {
    tiers,
    overallPct,
    headlineAr: `متبقي ${gapToFree.toLocaleString("en-US")} ج.م للتوصيل المبرد المجاني`,
    sublineAr: `أو أضف ${(portioningAt - subtotalEgp).toLocaleString("en-US")} ج.م لفتح التقسيم والتغليف المجاني.`,
    nextGapEgp: gapToFree,
    nextLabelAr: "الشحن المبرد المجاني",
  };
}
