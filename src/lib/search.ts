import type { Bundle, Product } from "@/types/store";
import type { Locale } from "@/lib/locale";
import { localizeBundle, localizeProduct } from "@/lib/locale";
import { formatEGP } from "@/lib/format";

/**
 * Site-wide search index.
 *
 * One flat list of every destination a shopper can want — each menu cut, every
 * box size, the departments, and the information pages — with Arabic + English
 * keywords so both storefronts search the same content.
 */

export type SearchKind = "product" | "bundle" | "page" | "department";

export interface SearchDoc {
  id: string;
  kind: SearchKind;
  href: string;
  title: { ar: string; en: string };
  /**
   * English titles are resolved in the browser: a server render can only see the
   * Arabic catalog, so baking English there would cause a hydration mismatch.
   */
  subtitle: { ar: string; en: string | (() => string) };
  /** Extra words used only for matching (en: English names, ar: Arabic synonyms). */
  keywords: { ar: string; en: string };
  priceEgp?: number;
  imagePath?: string;
}

/** Arabic synonyms / misspellings shoppers actually type. */
const AR_SYNONYMS: Record<string, string> = {
  steaks: "لحمة لحم لحوم بلدي مشوي مشويات ستيك كبد كبدة كوارع ممبار كرشة فشة لحمة راس طازة",
  artisan: "مصنعات جاهزة للطبخ كفتة حواوشي سجق برجر سمبوسة",
  dairy: "لبن زبدة عسل دجاج فراخ بيض جاموسي بانيه شيش طاووق وراك",
};

const STATIC_PAGES: SearchDoc[] = [
  {
    id: "page-home",
    kind: "page",
    href: "/",
    title: { ar: "الصفحة الرئيسية", en: "Home" },
    subtitle: { ar: "المزرعة السعيدة — لحوم بلدي طازة", en: "Happy Farm — fresh baladi meat" },
    keywords: { ar: "الرئيسية المزرعة السعيدة", en: "home happy farm" },
  },
  {
    id: "page-shop",
    kind: "page",
    href: "/shop",
    title: { ar: "المنيو الرئيسي", en: "Main menu" },
    subtitle: { ar: "كل القطعيات والمصنعات والألبان", en: "Every cut, prepared item and dairy" },
    keywords: { ar: "المنيو الكتالوج كل الأصناف أسعار", en: "menu catalogue all products prices" },
  },
  {
    id: "page-bundles",
    kind: "page",
    href: "/bundles",
    title: { ar: "باقات التوفير المنسّقة", en: "Boxes & bundles" },
    subtitle: { ar: "باقات جاهزة بتوفير حقيقي", en: "Curated boxes with real savings" },
    keywords: { ar: "باقة باقات بوكس بوكسات عرض توفير", en: "box bundle offer saving" },
  },
  {
    id: "page-wholesale",
    kind: "page",
    href: "/wholesale",
    title: { ar: "المصانع والشركات", en: "Factories & companies" },
    subtitle: { ar: "توريدات بالكميات وأسعار جملة", en: "Bulk supply at wholesale prices" },
    keywords: { ar: "جملة فندق مطعم توريد كمية", en: "wholesale hotel restaurant bulk supply" },
  },
  {
    id: "faq-page",
    kind: "page",
    href: "/#faq",
    title: { ar: "الأسئلة الشائعة", en: "FAQs" },
    subtitle: { ar: "الضمان والاستبدال والدفع", en: "Guarantee, replacement & payment" },
    keywords: { ar: "أسئلة الضمان استبدال الدفع", en: "faq guarantee replacement payment" },
  },
  {
    id: "page-our-farm",
    kind: "page",
    href: "/our-farm",
    title: { ar: "تابع المزرعة", en: "Follow the farm" },
    subtitle: { ar: "الأسئلة الشائعة والقصص من المزرعة", en: "FAQs & stories from the farm" },
    keywords: { ar: "المزرعة أسئلة شائعة ضمان استبدال دفع", en: "farm faq guarantee replacement payment" },
  },
  {
    id: "page-checkout",
    kind: "page",
    href: "/checkout",
    title: { ar: "إتمام الطلب", en: "Checkout" },
    subtitle: { ar: "بيانات التوصيل والفاتورة", en: "Delivery details & invoice" },
    keywords: { ar: "الدفع الفاتورة العنوان الطلب", en: "pay invoice address order" },
  },
];

const DEPARTMENT_LINKS: { id: string; category: string; ar: string; en: string }[] = [
  { id: "dep-steaks", category: "steaks", ar: "طـــــازة", en: "Fresh" },
  { id: "dep-artisan", category: "artisan", ar: "مصنعات", en: "Ready to cook" },
  { id: "dep-dairy", category: "dairy", ar: "ألبان وعسل ودواجن طازة", en: "Dairy, honey & poultry" },
];

function normalize(text: string): string {
  return text
    .toLowerCase()
    .replace(/[أإآ]/g, "ا")
    .replace(/ى/g, "ي")
    .replace(/ؤ/g, "و")
    .replace(/ئ/g, "ي")
    .replace(/ة/g, "ه")
    .replace(/[\u064B-\u0652\u0640]/g, "")
    .replace(/[^\p{L}\p{N}\s]/gu, " ")
    .replace(/\s+/g, " ")
    .trim();
}

/** Build the searchable index from the live catalog. */
export function buildSearchIndex(products: Product[], bundles: Bundle[]): SearchDoc[] {
  const docs: SearchDoc[] = [...STATIC_PAGES];

  for (const dep of DEPARTMENT_LINKS) {
    docs.push({
      id: dep.id,
      kind: "department",
      href: `/shop?category=${dep.category}`,
      title: { ar: dep.ar, en: dep.en },
      subtitle: { ar: "قسم في المنيو الرئيسي", en: "Department in the main menu" },
      keywords: { ar: AR_SYNONYMS[dep.category] ?? "", en: dep.en },
    });
  }

  for (const product of products) {
    const en = localizeProduct(product, "en"); // static dictionary only
    docs.push({
      id: product.id,
      kind: "product",
      href: `/shop/${product.slug}`,
      title: { ar: product.nameAr, en: en.nameAr },
      subtitle: {
        ar: product.shortDescAr || (product.priceEgp !== null ? `${formatEGP(product.priceEgp, "ar")} / ${product.unitLabelAr}` : "سعر اليوم على الميزان"),
        en: () =>
          en.shortDescAr ||
          (product.priceEgp !== null
            ? `${formatEGP(product.priceEgp, "en")} / ${en.unitLabelAr}`
            : "Today's scale price"),
      },
      keywords: {
        ar: `${product.shortDescAr} ${AR_SYNONYMS[product.category] ?? ""} ${product.badgeAr ?? ""}`,
        en: `${en.shortDescAr} ${product.category}`,
      },
      priceEgp: product.priceEgp ?? undefined,
      imagePath: product.imagePath,
    });
  }

  for (const bundle of bundles) {
    const en = localizeBundle(bundle, "en");
    const from = Math.min(...bundle.sizes.map((s) => s.priceEgp));
    docs.push({
      id: bundle.id,
      kind: "bundle",
      href: `/bundles/${bundle.slug}`,
      title: { ar: bundle.nameAr, en: en.nameAr },
      subtitle: {
        ar: bundle.shortAr || bundle.summaryAr,
        en: () => en.shortAr || en.summaryAr,
      },
      keywords: {
        ar: `${bundle.summaryAr} ${bundle.shortAr ?? ""} باقة بوكس`,
        en: `${en.summaryAr} ${en.shortAr ?? ""} box bundle`,
      },
      priceEgp: from,
      imagePath: bundle.imagePath,
    });
  }

  return docs;
}

/** Score a doc against a normalized query; 0 means "no match". */
function scoreDoc(doc: SearchDoc, q: string, tokens: string[]): number {
  const title = normalize(`${doc.title.ar} ${doc.title.en}`);
  const body = normalize(
    `${doc.title.ar} ${doc.title.en} ${doc.subtitle.ar} ${doc.subtitle.en} ${doc.keywords.ar} ${doc.keywords.en}`,
  );

  if (!tokens.every((token) => body.includes(token))) return 0;

  let score = 0;
  if (title.startsWith(q)) score += 120;
  if (title.includes(q)) score += 80;
  for (const token of tokens) {
    if (title.includes(token)) score += 18;
    if (body.includes(token)) score += 6;
  }
  if (doc.kind === "product") score += 10;
  if (doc.kind === "bundle") score += 8;
  if (doc.kind === "department") score += 4;
  return score;
}

export interface SearchHit extends SearchDoc {
  titleText: string;
  subtitleText: string;
}

/** Search the index; returns localized, ranked results. */
export function searchSite(
  docs: SearchDoc[],
  query: string,
  locale: Locale,
  limit = 8,
): SearchHit[] {
  const q = normalize(query);
  if (q.length < 1) return [];
  const tokens = q.split(" ").filter(Boolean);

  return docs
    .map((doc) => ({ doc, score: scoreDoc(doc, q, tokens) }))
    .filter((entry) => entry.score > 0)
    .sort((a, b) => b.score - a.score || (a.doc.priceEgp ?? 0) - (b.doc.priceEgp ?? 0))
    .slice(0, limit)
    .map(({ doc }) => ({
      ...doc,
      href: locale === "en" ? `/en${doc.href === "/" ? "" : doc.href}` : doc.href,
      titleText: doc.title[locale],
      subtitleText:
        typeof doc.subtitle[locale] === "function"
          ? (doc.subtitle[locale] as () => string)()
          : (doc.subtitle[locale] as string),
    }));
}
