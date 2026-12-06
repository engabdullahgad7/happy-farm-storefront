import type { Bundle } from "@/types/store";

/**
 * English bundle copy for the /en storefront.
 * Keyed by bundle id — weights, prices and tier ladder all stay in `bundles.ts`
 * (and therefore in `savings.ts`) so the CFO invariants cannot drift.
 */
export const BUNDLES_EN: Record<
  string,
  {
    nameEn: string;
    kickerEn: string;
    summaryEn: string;
    shortEn: string;
    whoIsItForEn: string;
    highlightsEn: string[];
    sizeLabelEn: string;
    servingsNoteEn: string;
    /** Optional per-size overrides keyed by totalWeightKg. */
    sizesEn?: Record<number, { label: string; note: string }>;
  }
> = {
  "bundle-family-table": {
        shortEn: "The everyday house box",
nameEn: "The Family Box",
    kickerEn: "The full week, sorted",
    summaryEn:
      "A complete family provision: grilling cuts, daily cooking meat and ready-to-cook prepared items in one delivered box.",
    whoIsItForEn:
      "For households of 4 – 6 who cook most days and want one reliable order that covers the whole week.",
    highlightsEn: [
      "Covers grilling, stews, mince dishes and quick dinners in one box.",
      "Portioned and vacuum-sealed so nothing is wasted.",
      "Free chilled delivery included on the larger size.",
    ],
    sizeLabelEn: "5 kg",
    servingsNoteEn: "Serves 8 – 10 family meals",
    sizesEn: {
      5: { label: "5 kg", note: "Serves 6 – 8 guests" },
      10.5: {
        label: "10.5 kg + butter & honey",
        note: "A complete month of storage + ½ kg buffalo butter free • free delivery",
      },
    },
  },
  "bundle-grill-master": {
        shortEn: "Family & friends grilling",
nameEn: "The Grill & BBQ Box",
    kickerEn: "Weekend on charcoal",
    summaryEn:
      "Every cut a serious grill host needs — kofta, shish, ribs and steaks — seasoned at the farm and sealed fresh.",
    whoIsItForEn:
      "For weekend gatherings, garden grills and hosts who want the whole spread from one trusted source.",
    highlightsEn: [
      "Grill-ready kofta and shish seasoned with our own spice blend.",
      "Steaks trimmed to an even thickness for consistent cooking.",
      "Arrives chilled at 0 – 4 °C, ready for the same-day grill.",
    ],
    sizeLabelEn: "5.5 kg",
    servingsNoteEn: "Serves 10 – 12 guests",
    sizesEn: {
      5.5: { label: "5.5 kg", note: "Serves 6 – 8 guests" },
      11: { label: "11 kg", note: "Serves 12 – 15 guests • free chilled delivery" },
    },
  },
  "bundle-monthly-estate": {
        shortEn: "A full month of pantry",
nameEn: "The Monthly Pantry Box",
    kickerEn: "A whole month of meat",
    summaryEn:
      "Our most requested pantry box: a full month of everyday cuts, prepared items and farm butter, portioned for the freezer.",
    whoIsItForEn:
      "For families who plan month by month and would rather shop once than every week.",
    highlightsEn: [
      "Deepest volume discount before the VIP tier.",
      "Individually vacuum-sealed portions labelled by cut and weight.",
      "Free chilled delivery included.",
    ],
    sizeLabelEn: "17 kg",
    servingsNoteEn: "Feeds a family for a full month",
    sizesEn: {
      17: {
        label: "17 kg",
        note: "A full month for a large family + butter and honey • free delivery",
      },
      27: {
        label: "27 kg",
        note: "Complete provisioning for extended families • VIP service and free delivery",
      },
    },
  },
  "bundle-grand-luxe": {
        shortEn: "Grand VIP hosting",
nameEn: "The Grand Luxe VIP Box",
    kickerEn: "The flagship",
    summaryEn:
      "Our flagship provision: the finest cuts, the most prepared items and farm butter and honey, delivered white-glove.",
    whoIsItForEn:
      "For large households, hosting seasons and corporate gifting where nothing but the best will do.",
    highlightsEn: [
      "Best price per kilo on the entire menu.",
      "Priority chilled delivery with a scheduled call before dispatch.",
      "Individually labelled and portioned for the freezer.",
    ],
    sizeLabelEn: "32 kg",
    servingsNoteEn: "Built for big households and hosting",
    sizesEn: {
      32: {
        label: "32 kg",
        note: "Serves 35 – 40 guests • free VIP chilled delivery",
      },
      60: {
        label: "60 kg",
        note: "Serves 70 – 80 guests, or storage for large families • 15% VIP wholesale discount",
      },
    },
  },
};

/** English servings / value notes keyed by the Arabic source string. */
export const BUNDLE_SERVINGS_NOTE_EN: Record<string, string> = {
  "يكفي 4 – 5 وجبات عائلية": "Serves 4 – 5 family meals",
  "يكفي أسبوعين لأسرة من 4 أفراد": "Two weeks of meals for a family of four",
  "خزين شهري متكامل + 0.5 كجم زبدة جاموسي هدية • شحن مجاني":
    "A full month of storage + ½ kg buffalo butter free • free delivery",
  "يكفي 6 – 8 أفراد": "Serves 6 – 8 guests",
  "يكفي 12 – 15 فرداً • شحن مبرد مجاني":
    "Serves 12 – 15 guests • free chilled delivery",
  "خزين شهر كامل لأسرة كبيرة + زبدة وعسل • شحن مجاني":
    "A full month for a large family + butter and honey • free delivery",
  "تجهيز شامل للعائلات الممتدة • خدمة VIP وشحن مجاني":
    "Complete provisioning for extended families • VIP service and free delivery",
  "يكفي 35 – 40 فرداً • توصيل VIP مبرد مجاني":
    "Serves 35 – 40 guests • free VIP chilled delivery",
  "يكفي 70 – 80 فرداً أو خزين عائلات كبرى • خصم جملة VIP 15%":
    "Serves 70 – 80 guests, or storage for large families • 15% VIP wholesale discount",
};

/** Size labels, e.g. "5.5 كجم" → "5.5 kg". */
export function sizeLabelEn(label: string): string {
  return label.replace(/كجم/g, "kg").replace(/كيلو/g, "kg");
}

/** English cut-detail labels used inside bundle line items. */
export const CUT_DETAIL_EN: Record<string, string> = {
  "2 كجم للضيافة والطهي": "2 kg for hosting and cooking",
  "4 عبوات × 500 جم": "4 packs × 500 g",
  "6 عبوات × 500 جم": "6 packs × 500 g",
  "8 عبوات × 500 جم": "8 packs × 500 g",
  "أقراص 150 جم": "150 g patties",
  "تتبيلة المزرعة": "Farm spice blend",
  "تغليف فاكيوم": "Vacuum packed",
  "تقطيع إسكندراني": "Alexandrian cut",
  "تقطيع خضار": "Stew cut",
  "تقطيع خضار وبفتيك": "Stew and escalope cut",
  "تقطيع خضار وطواجن": "Stew and tagine cut",
  "تقطيع طواجن وخضار": "Tagine and stew cut",
  "تقطيع فندقي حسب الطلب": "Hotel cut to order",
  "جاهز للشوي": "Grill ready",
  "ستيك أو عرق كامل": "Steaks or a whole tender",
  "شرائح جريل": "Grill slices",
  "شرائح جريل 2.5 سم": "2.5 cm grill slices",
  "شرائح رفيعة": "Thin slices",
  "شرائح رفيعة جاهزة": "Thin slices, ready",
  "شرائح رفيعة متساوية": "Even thin slices",
  "شرائح ستيك": "Steak slices",
  "شرائح ستيك 2.5 سم": "2.5 cm steak slices",
  "شرائح ستيك أو عرق كامل": "Steaks or a whole tender",
  "شرائح شواء سميكة": "Thick grill slices",
  "شرائح متجانسة": "Uniform slices",
  "طازجة يوم الذبح": "Fresh on the slaughter day",
  "عبوة كاملة (5 أرغفة نيّئة جاهزة)": "Full pack (5 ready raw loaves)",
  "عبوتان × 500 جم": "2 packs × 500 g",
  "عبوتان كاملتان (10 أرغفة نيّئة جاهزة)": "2 full packs (10 ready raw loaves)",
  "فرم وتقسيم أنصاف كيلو": "Minced and split into half kilos",
  "فرم يوم التسليم": "Minced on the delivery day",
  "فلاحي طبيعي 100%": "100% natural farm butter",
  "قطفة المزرعة النقية": "Pure farm harvest",
  "قليل الدهن — مقسّم نصّين": "Lean — split in two",
  "مربوط وجاهز للروستو": "Tied and roast ready",
  "مشفّى ومقطّع حسب الطلب": "Trimmed and cut to order",
  "مصبّعة جاهزة": "Ready for stuffing",
  "مصبّعة جاهزة للشواء": "Stuffed and grill ready",
  "مقسّم أنصاف كيلو": "Split into half kilos",
  "مكعبات أو شرائح": "Cubes or slices",
  "مكعبات طبخ": "Cooking cubes",
  "مكعبات طبخ ممتازة": "Premium cooking cubes",
  "مكعبات طواجن": "Tagine cubes",
  "مكعبات طواجن وولائم": "Tagine and banquet cubes",
  "مكعبات متساوية": "Even cubes",
  "مكعبات ممتازة": "Premium cubes",
  "مكعبات وسط": "Medium cubes",
  "هدية المزرعة الفلاحي": "Farm gift butter",
};

export function cutDetailEn(detail: string): string {
  return CUT_DETAIL_EN[detail] ?? detail;
}
