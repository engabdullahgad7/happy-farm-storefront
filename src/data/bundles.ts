import type { Bundle } from "@/types/store";

/**
 * Curated bundles engineered around Egyptian cooking rhythms + carcass balance.
 *
 * CFO ACCOUNTING INVARIANTS (Verified against live `src/data/products.ts` retail rates):
 * 1. Every single line item maps 1-to-1 to a real catalog product in `products.ts`.
 * 2. Every promised gift/pack (`حواوشي`, `زبدة جاموسي`) is explicitly itemized.
 * 3. Strict Monotonic Volume Discount Ladder across every multi-size bundle:
 *    Higher Weight => Strictly Higher EGP Savings, Strictly Higher % Discount,
 *    and Strictly Lower Effective Price per Kg.
 */
export const BUNDLES: Bundle[] = [
  {
    id: "bundle-family-table",
    slug: "family-table",
    nameAr: "باقة الأسرة المتكاملة",
    kickerAr: "الأكثر طلباً",
    summaryAr: "أساس البيت اليومي: طواجن وعصاج ومشويات جاهزة للفريزر.",
    shortAr: "أساس البيت اليومي",
    whoIsItForAr:
      "الأسرة المصرية (4–6 أفراد) التي تطبخ يومياً وتريد تنوّعاً ثابت الجودة طوال الأسبوعين أو الشهر.",
    highlightsAr: [
      "توفير تصاعدي حقيقي: مقاس 10 كجم يوفّر 390 ج.م (10%) + ½ كجم زبدة جاموسي هدية.",
      "تقسيم مجاني لأكياس نص كيلو مع كتابة اسم القطعية على كل عبوة.",
      "تقسيم وتغليف مكتمل لكل عبوة باسم القطعية.",
    ],
    tier: "standard",
    freeDeliveryIncluded: false,
    imagePath: "/images/bundles/family-table-box.jpg",
    photoGuideAr: "باقة المزرعة السعيدة ممتلئة بعبوات مرتبة بعناية، مع بطاقة توضّح المكوّنات",
    sizes: [
      {
        sizeLabelAr: "5 كجم",
        totalWeightKg: 5,
        priceEgp: 1810, // Exact retail: 1,940 -> Save 130 EGP (6.7%) · 362 EGP/kg
        servingsNoteAr: "يكفي أسبوعين لأسرة من 4 أفراد",
        items: [
          { productId: "prod-moza", productNameAr: "لحم موزة بلدي", cutDetailAr: "مكعبات وسط", weightKg: 1 },
          { productId: "prod-sen-khodar", productNameAr: "لحم سن خضار", cutDetailAr: "تقطيع خضار", weightKg: 1 },
          { productId: "prod-kebab-halla", productNameAr: "كباب حلة بلدي", cutDetailAr: "مكعبات طواجن", weightKg: 1 },
          { productId: "prod-mafrum-special", productNameAr: "مفروم مميز", cutDetailAr: "عبوتان × 500 جم", weightKg: 1 },
          { productId: "prod-kebda-pure", productNameAr: "كبدة بقري صافي", cutDetailAr: "تقطيع إسكندراني", weightKg: 0.5 },
          { productId: "prod-kofta-hati", productNameAr: "كفتة حاتي", cutDetailAr: "مصبّعة جاهزة", weightKg: 0.5 },
        ],
      },
      {
        sizeLabelAr: "10 كجم + ½ زبدة هدية",
        totalWeightKg: 10.5,
        priceEgp: 3520, // Exact retail: 3,910 -> Save 390 EGP (10.0%) · 335.2 EGP/kg
        servingsNoteAr: "خزين شهري متكامل + 0.5 كجم زبدة جاموسي هدية",
        items: [
          { productId: "prod-moza", productNameAr: "لحم موزة بلدي", cutDetailAr: "تقطيع خضار وطواجن", weightKg: 2 },
          { productId: "prod-sen-khodar", productNameAr: "لحم سن خضار", cutDetailAr: "تقطيع خضار", weightKg: 2 },
          { productId: "prod-mafrum-special", productNameAr: "مفروم مميز", cutDetailAr: "4 عبوات × 500 جم", weightKg: 2 },
          { productId: "prod-boftek", productNameAr: "بوفتيك بلدي", cutDetailAr: "شرائح رفيعة جاهزة", weightKg: 1 },
          { productId: "prod-kolata", productNameAr: "لحم كولاتة", cutDetailAr: "مكعبات أو شرائح", weightKg: 1 },
          { productId: "prod-sogok", productNameAr: "سجق بلدي", cutDetailAr: "عبوتان × 500 جم", weightKg: 1 },
          { productId: "prod-kofta-hati", productNameAr: "كفتة حاتي", cutDetailAr: "مصبّعة جاهزة للشواء", weightKg: 1 },
          { productId: "prod-butter-buffalo", productNameAr: "زبدة جاموسي", cutDetailAr: "هدية المزرعة الفلاحي", weightKg: 0.5 },
        ],
      },
    ],
  },
  {
    id: "bundle-grill-master",
    slug: "grill-master",
    nameAr: "باقة الشواء وعطلة نهاية الأسبوع",
    kickerAr: "المفضّلة لجمعات الأصدقاء",
    summaryAr: "ريب اي وستيك وكفتة حاتي وسجق وبرجر وحواوشي.",
    shortAr: "شواء الأسرة والأصدقاء",
    whoIsItForAr:
      "مناسب لتجمعات الويك إند، الروف، الحدائق، أو الساحل الشمالي لضيافة 6 إلى 15 فرداً بدون عناء تحضير.",
    highlightsAr: [
      "شرائح ريب اي وستيك بسُمك احترافي مناسب للفحم والجريل.",
      "مقاس 10 كجم يضيف 1 كجم عرق فلتو صولو + 10 أرغفة حواوشي بتوفير 440 ج.م (11.3%).",
      "تغليف محكم باكدج واستريتش يحفظ العصارة حتى لحظة الشواء.",
    ],
    tier: "standard",
    freeDeliveryIncluded: false,
    imagePath: "/images/bundles/grill-master-box.jpg",
    photoGuideAr: "باقة شواء مفتوحة تُظهر الريب آي والستيك والكفتة والسجق والبرجر",
    sizes: [
      {
        sizeLabelAr: "5 كجم + 5 أرغفة حواوشي",
        totalWeightKg: 5.5,
        priceEgp: 1730, // Exact retail: 1,860 -> Save 130 EGP (7.0%) · 314.5 EGP/kg
        servingsNoteAr: "يكفي 6 – 8 أفراد",
        items: [
          { productId: "prod-ribeye", productNameAr: "ريب اي بلدي", cutDetailAr: "شرائح جريل 2.5 سم", weightKg: 1 },
          { productId: "prod-steak", productNameAr: "ستيك بلدي", cutDetailAr: "شرائح جريل", weightKg: 1 },
          { productId: "prod-sogok", productNameAr: "سجق بلدي", cutDetailAr: "جاهز للشوي", weightKg: 1 },
          { productId: "prod-kofta-hati", productNameAr: "كفتة حاتي", cutDetailAr: "مصبّعة جاهزة", weightKg: 1 },
          { productId: "prod-burger", productNameAr: "برجر المزرعة", cutDetailAr: "أقراص 150 جم", weightKg: 1 },
          { productId: "prod-hawawshi", productNameAr: "5 أرغفة حواوشي", cutDetailAr: "عبوة كاملة (5 أرغفة نيّئة جاهزة)", weightKg: 0.5 },
        ],
      },
      {
        sizeLabelAr: "10 كجم + 10 أرغفة حواوشي",
        totalWeightKg: 11,
        priceEgp: 3450, // Exact retail: 3,890 -> Save 440 EGP (11.3%) · 313.6 EGP/kg
        servingsNoteAr: "يكفي 12 – 15 فرداً",
        items: [
          { productId: "prod-fillet-solo", productNameAr: "عرق فلتو صولو", cutDetailAr: "شرائح ستيك 2.5 سم", weightKg: 1 },
          { productId: "prod-ribeye", productNameAr: "ريب اي بلدي", cutDetailAr: "شرائح جريل", weightKg: 2 },
          { productId: "prod-steak", productNameAr: "ستيك بلدي", cutDetailAr: "شرائح جريل", weightKg: 2 },
          { productId: "prod-kofta-hati", productNameAr: "كفتة حاتي", cutDetailAr: "مصبّعة جاهزة", weightKg: 2 },
          { productId: "prod-sogok", productNameAr: "سجق بلدي", cutDetailAr: "تغليف محكم", weightKg: 1.5 },
          { productId: "prod-burger", productNameAr: "برجر المزرعة", cutDetailAr: "أقراص 150 جم", weightKg: 1.5 },
          { productId: "prod-hawawshi", productNameAr: "5 أرغفة حواوشي", cutDetailAr: "عبوتان كاملتان (10 أرغفة نيّئة جاهزة)", weightKg: 1 },
        ],
      },
    ],
  },
  {
    id: "bundle-monthly-estate",
    slug: "monthly-estate",
    nameAr: "باقة خزين الشهر الفاخرة",
    kickerAr: "للعائلات الكبرى والبيوت العامرة",
    summaryAr: "قطعيات بلدي ومفروم ومصنّعات وزبدة جاموسي وعسل.",
    shortAr: "خزين الشهر كامل",
    whoIsItForAr:
      "العائلات الكبرى التي تفضّل طلب خزين الشهر كله مرة واحدة بتنظيم دقيق وجودة ثابتة.",
    highlightsAr: [
      "خصم كميات حقيقي يصل إلى 13.5% (توفير 1,380 ج.م على باقة 25 كجم).",
      "تقسيم مخصص حسب عدد أفراد الأسرة مع ملصقات واضحة لكل عبوة.",
      "أولوية تجهيز وتوصيل مبرد مجاني بالكامل.",
    ],
    tier: "vip",
    freeDeliveryIncluded: false,
    imagePath: "/images/bundles/monthly-estate-box.jpg",
    photoGuideAr: "تشكيلة منظّمة لباقة خزين الشهر الفاخرة، بجانبها الزبدة الفلاحي والعسل",
    sizes: [
      {
        sizeLabelAr: "15 كجم + 2 كجم زبدة وعسل",
        totalWeightKg: 17,
        priceEgp: 5590, // Exact retail: 6,210 -> Save 620 EGP (10.0%) · 328.8 EGP/kg
        servingsNoteAr: "خزين شهر كامل لأسرة كبيرة + زبدة وعسل",
        items: [
          { productId: "prod-fillet-solo", productNameAr: "عرق فلتو صولو", cutDetailAr: "ستيك أو عرق كامل", weightKg: 1 },
          { productId: "prod-boftek", productNameAr: "بوفتيك بلدي", cutDetailAr: "شرائح رفيعة", weightKg: 2 },
          { productId: "prod-moza", productNameAr: "لحم موزة بلدي", cutDetailAr: "مكعبات وسط", weightKg: 2 },
          { productId: "prod-wesh-fakhda", productNameAr: "وش فخذة", cutDetailAr: "مكعبات طبخ", weightKg: 2 },
          { productId: "prod-sen-khodar", productNameAr: "لحم سن خضار", cutDetailAr: "تقطيع خضار", weightKg: 2 },
          { productId: "prod-mafrum-special", productNameAr: "مفروم مميز", cutDetailAr: "6 عبوات × 500 جم", weightKg: 3 },
          { productId: "prod-sogok", productNameAr: "سجق بلدي", cutDetailAr: "عبوتان × 500 جم", weightKg: 1 },
          { productId: "prod-kofta-hati", productNameAr: "كفتة حاتي", cutDetailAr: "مصبّعة جاهزة", weightKg: 1 },
          { productId: "prod-burger", productNameAr: "برجر المزرعة", cutDetailAr: "أقراص 150 جم", weightKg: 1 },
          { productId: "prod-butter-buffalo", productNameAr: "زبدة جاموسي", cutDetailAr: "فلاحي طبيعي 100%", weightKg: 1 },
          { productId: "prod-honey", productNameAr: "عسل نحل طبيعي", cutDetailAr: "قطفة المزرعة النقية", weightKg: 1 },
        ],
      },
      {
        sizeLabelAr: "25 كجم + 2 كجم زبدة وعسل",
        totalWeightKg: 27,
        priceEgp: 8850, // Exact retail: 10,230 -> Save 1,380 EGP (13.5%) · 327.8 EGP/kg
        servingsNoteAr: "تجهيز شامل للعائلات الممتدة • خدمة VIP",
        items: [
          { productId: "prod-fillet-solo", productNameAr: "عرق فلتو صولو", cutDetailAr: "شرائح ستيك أو عرق كامل", weightKg: 2 },
          { productId: "prod-ribeye", productNameAr: "ريب اي بلدي", cutDetailAr: "شرائح جريل", weightKg: 2 },
          { productId: "prod-boftek", productNameAr: "بوفتيك بلدي", cutDetailAr: "شرائح رفيعة", weightKg: 2 },
          { productId: "prod-terbiyanko", productNameAr: "عرق تربيانكو (روستو)", cutDetailAr: "مربوط وجاهز للروستو", weightKg: 2 },
          { productId: "prod-moza", productNameAr: "لحم موزة بلدي", cutDetailAr: "مكعبات وسط", weightKg: 3 },
          { productId: "prod-kolata", productNameAr: "لحم كولاتة", cutDetailAr: "مكعبات طواجن", weightKg: 3 },
          { productId: "prod-sen-khodar", productNameAr: "لحم سن خضار", cutDetailAr: "تقطيع خضار", weightKg: 3 },
          { productId: "prod-mafrum-special", productNameAr: "مفروم مميز", cutDetailAr: "8 عبوات × 500 جم", weightKg: 4 },
          { productId: "prod-sogok", productNameAr: "سجق بلدي", cutDetailAr: "مقسّم أنصاف كيلو", weightKg: 1.5 },
          { productId: "prod-kofta-hati", productNameAr: "كفتة حاتي", cutDetailAr: "مصبّعة جاهزة", weightKg: 1.5 },
          { productId: "prod-burger", productNameAr: "برجر المزرعة", cutDetailAr: "أقراص 150 جم", weightKg: 1 },
          { productId: "prod-butter-buffalo", productNameAr: "زبدة جاموسي", cutDetailAr: "فلاحي طبيعي 100%", weightKg: 1 },
          { productId: "prod-honey", productNameAr: "عسل نحل طبيعي", cutDetailAr: "قطفة المزرعة النقية", weightKg: 1 },
        ],
      },
    ],
  },
  {
    id: "bundle-grand-luxe",
    slug: "grand-luxe-vip",
    nameAr: "باقة الضيافة الكبرى (VIP)",
    kickerAr: "للعزومات الكبرى والمناسبات",
    summaryAr: "تجهيز ربع عجل للولائم والعقيقة برعاية مدير طلبات خاص.",
    shortAr: "ضيافة كبرى VIP",
    whoIsItForAr:
      "أصحاب العزومات الكبرى (35 إلى 80 فرداً)، الفيلات، والمناسبات العائلية التي تتطلب دقة مواعيد وتقطيعاً فندقياً.",
    highlightsAr: [
      "خصم جملة VIP حقيقي: وفّر 1,565 ج.م على العزومة الملكية و3,445 ج.م (15%) على ربع العجل المُشفّى.",
      "تقطيع وتقسيم مخصص بالكامل بإشراف الجزار الرئيسي.",
      "مسؤول تواصل مباشر (VIP Concierge) وتوصيل مخصص بسيارة مبردة مجاناً.",
    ],
    tier: "vip",
    freeDeliveryIncluded: false,
    imagePath: "/images/bundles/grand-luxe-vip.jpg",
    photoGuideAr: "عرض راقٍ لباقات الضيافة الكبرى مع عروق الفلتو والتربيانكو المغلفة بإحكام",
    sizes: [
      {
        sizeLabelAr: "العزومة الملكية (32 كجم)",
        totalWeightKg: 32,
        priceEgp: 10900, // Exact retail: 12,465 -> Save 1,565 EGP (12.6%) · 340.6 EGP/kg
        servingsNoteAr: "يكفي 35 – 40 فرداً • توصيل VIP مبرد مجاني",
        items: [
          { productId: "prod-fillet-solo", productNameAr: "عرق فلتو صولو", cutDetailAr: "تقطيع فندقي حسب الطلب", weightKg: 3 },
          { productId: "prod-terbiyanko", productNameAr: "عرق تربيانكو (روستو)", cutDetailAr: "مربوط وجاهز للروستو", weightKg: 3 },
          { productId: "prod-ribeye", productNameAr: "ريب اي بلدي", cutDetailAr: "شرائح شواء سميكة", weightKg: 3 },
          { productId: "prod-boftek", productNameAr: "بوفتيك بلدي", cutDetailAr: "شرائح متجانسة", weightKg: 3 },
          { productId: "prod-moza", productNameAr: "لحم موزة بلدي", cutDetailAr: "مكعبات طواجن وولائم", weightKg: 3 },
          { productId: "prod-kebab-halla", productNameAr: "كباب حلة بلدي", cutDetailAr: "مكعبات متساوية", weightKg: 3 },
          { productId: "prod-wesh-fakhda", productNameAr: "وش فخذة", cutDetailAr: "مكعبات طبخ ممتازة", weightKg: 3 },
          { productId: "prod-mafrum-special", productNameAr: "مفروم مميز", cutDetailAr: "فرم يوم التسليم", weightKg: 4.5 },
          { productId: "prod-sogok", productNameAr: "سجق بلدي", cutDetailAr: "تتبيلة المزرعة", weightKg: 1.5 },
          { productId: "prod-kofta-hati", productNameAr: "كفتة حاتي", cutDetailAr: "مصبّعة جاهزة للشواء", weightKg: 1.5 },
          { productId: "prod-burger", productNameAr: "برجر المزرعة", cutDetailAr: "أقراص 150 جم", weightKg: 1.5 },
          { productId: "prod-butter-buffalo", productNameAr: "زبدة جاموسي", cutDetailAr: "2 كجم للضيافة والطهي", weightKg: 2 },
        ],
      },
      {
        sizeLabelAr: "ربع عجل مُشفّى ومُجهّز (60 كجم)",
        totalWeightKg: 60,
        priceEgp: 19500, // Exact retail: 22,945 -> Save 3,445 EGP (15.0%) · 325.0 EGP/kg
        servingsNoteAr: "يكفي 70 – 80 فرداً أو خزين عائلات كبرى • خصم جملة VIP 15%",
        items: [
          { productId: "prod-fillet-solo", productNameAr: "عرق فلتو صولو", cutDetailAr: "مشفّى ومقطّع حسب الطلب", weightKg: 3.5 },
          { productId: "prod-boftek", productNameAr: "بوفتيك بلدي", cutDetailAr: "شرائح رفيعة متساوية", weightKg: 3.5 },
          { productId: "prod-ribeye", productNameAr: "ريب اي بلدي", cutDetailAr: "شرائح جريل", weightKg: 3.5 },
          { productId: "prod-terbiyanko", productNameAr: "عرق تربيانكو (روستو)", cutDetailAr: "مربوط وجاهز للروستو", weightKg: 3.5 },
          { productId: "prod-moza", productNameAr: "لحم موزة بلدي", cutDetailAr: "تقطيع طواجن وخضار", weightKg: 6 },
          { productId: "prod-kolata", productNameAr: "لحم كولاتة", cutDetailAr: "مكعبات ممتازة", weightKg: 6 },
          { productId: "prod-wesh-fakhda", productNameAr: "وش فخذة", cutDetailAr: "تقطيع خضار وبفتيك", weightKg: 6 },
          { productId: "prod-sen-khodar", productNameAr: "لحم سن خضار", cutDetailAr: "مكعبات طبخ", weightKg: 6 },
          { productId: "prod-mafrum-special", productNameAr: "مفروم مميز", cutDetailAr: "فرم وتقسيم أنصاف كيلو", weightKg: 8 },
          { productId: "prod-sogok", productNameAr: "سجق بلدي", cutDetailAr: "تغليف محكم", weightKg: 3 },
          { productId: "prod-kofta-hati", productNameAr: "كفتة حاتي", cutDetailAr: "مصبّعة جاهزة", weightKg: 3 },
          { productId: "prod-burger", productNameAr: "برجر المزرعة", cutDetailAr: "أقراص 150 جم", weightKg: 2 },
          { productId: "prod-kebda-pure", productNameAr: "كبدة بقري صافي", cutDetailAr: "طازجة يوم الذبح", weightKg: 2 },
          { productId: "prod-butter-buffalo", productNameAr: "زبدة جاموسي", cutDetailAr: "فلاحي طبيعي 100%", weightKg: 2 },
          { productId: "prod-honey", productNameAr: "عسل نحل طبيعي", cutDetailAr: "قطفة المزرعة النقية", weightKg: 2 },
        ],
      },
    ],
  },
];
