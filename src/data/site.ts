import type {
  DeliverySlotOption,
  DeliveryZone,
  PaymentMethodOption,
} from "@/types/store";

export const SITE_CONFIG = {
  brandNameEn: "HAPPY FARM",
  brandTaglineEn: "FRESH MEAT",
  brandNameAr: "المزرعة السعيدة",
  sloganAr: "جودة تثق فيها وطعم يشرّفك",
  descriptionAr:
    "لحوم بلدي مختارة ومصنّعات يدوية ومنتجات مزرعة نقية، بتغليف باكدج محكم وتوصيل مبرد في القاهرة الكبرى والجيزة.",
  phones: {
    // One line only: every call, WhatsApp and structured-data reference on the
    // site resolves to this number.
    primaryDisplay: "01153079081",
    primaryWhatsApp:
      process.env.NEXT_PUBLIC_WHATSAPP_PRIMARY || "201153079081",
    secondaryDisplay: "01153079081",
    secondaryWhatsApp:
      process.env.NEXT_PUBLIC_WHATSAPP_SECONDARY || "201153079081",
  },
  payments: {
    instapayNumber: "01153079081",
    ewalletNumber: "01153079081",
    transferWhatsApp:
      process.env.NEXT_PUBLIC_WHATSAPP_TRANSFER || "201153079081",
    recipientNameAr: "المزرعة السعيدة — HAPPY FARM",
  },
  social: {
    facebookPage: "ElmazraElsaeida",
    facebookUrl: "https://www.facebook.com/ElmazraElsaeida",
  },
  whatsappGroups: [
    { id: "group-1", url: "https://chat.whatsapp.com/JWx01b0lNjZ0RHxybe5PRb" },
    { id: "group-2", url: "https://chat.whatsapp.com/CBJF3YwdGdNGXuzkTnHnSL" },
  ],
  freeShippingThresholdEgp: 4000,
  // One flat chilled-delivery fee for the whole farm; shown only on the invoice.
  deliveryFeeEgp: 80,
  vipDepositThresholdEgp: 5000,
} as const;

export const NAV_LINKS = [
  { href: "/", labelAr: "الرئيسية" },
  { href: "/bundles", labelAr: "البوكسات" },
  { href: "/shop", labelAr: "المنيو الرئيسي" },
  { href: "/wholesale", labelAr: "المصانع والشركات" },
  { href: "/our-farm", labelAr: "تابع المزرعة" },
] as const;

/** English labels for the checkout option lists (display only). */
export const DELIVERY_ZONES_EN: Record<string, string> = {
  "cairo-east": "Fifth Settlement, New Cairo, Rehab & Madinaty",
  "cairo-central": "Maadi, Zamalek, Nasr City & Heliopolis",
  "giza-west": "Sheikh Zayed & 6th of October",
  "giza-central": "Mohandessin, Dokki & Haram",
  "vip-custom": "Banquets & special occasions (VIP)",
};

export const DELIVERY_SLOTS_EN: Record<string, { label: string; window: string }> =
  {
    "tomorrow-morning": { label: "Tomorrow — morning", window: "10:00 AM – 2:00 PM" },
    "tomorrow-afternoon": {
      label: "Tomorrow — afternoon",
      window: "2:00 PM – 6:00 PM",
    },
    "tomorrow-evening": { label: "Tomorrow — evening", window: "6:00 PM – 10:00 PM" },
    "after-tomorrow": {
      label: "Day after tomorrow (special scheduling)",
      window: "We agree the exact hour with you",
    },
  };

export const PAYMENT_METHODS_EN: Record<
  string,
  { label: string; note: string }
> = {
  cod: {
    label: "Cash on delivery (no prepayment)",
    note: "Pay in cash when your order arrives — no transfer in advance.",
  },
  instapay: {
    label: "InstaPay transfer",
    note: "Transfer to 01153079081 and attach a photo of the receipt in the WhatsApp chat.",
  },
  ewallet: {
    label: "E-wallet (Vodafone / Orange / Etisalat / WE)",
    note: "Transfer to the wallet number 01153079081 and attach a photo of the receipt in the WhatsApp chat.",
  },
};

// Zone caps mirror the global free-shipping threshold. They are informational
// only — the checkout maths always uses SITE_CONFIG.freeShippingThresholdEgp.
export const DELIVERY_ZONES: DeliveryZone[] = [
  {
    id: "cairo-east",
    nameAr: "التجمع الخامس والقاهرة الجديدة والرحاب ومدينتي",
    feeEgp: 80,
    freeAboveEgp: 4000,
  },
  {
    id: "cairo-central",
    nameAr: "المعادي والزمالك ومدينة نصر ومصر الجديدة",
    feeEgp: 80,
    freeAboveEgp: 4000,
  },
  {
    id: "giza-west",
    nameAr: "الشيخ زايد و6 أكتوبر",
    feeEgp: 80,
    freeAboveEgp: 4000,
  },
  {
    id: "giza-central",
    nameAr: "المهندسين والدقي والهرم",
    feeEgp: 80,
    freeAboveEgp: 4000,
  },
  {
    id: "vip-custom",
    nameAr: "طلبات العزومات والمناسبات الخاصة (VIP)",
    feeEgp: 80,
    freeAboveEgp: 4000,
  },
];

export const DELIVERY_SLOTS: DeliverySlotOption[] = [
  {
    id: "tomorrow-morning",
    labelAr: "غداً — الفترة الصباحية",
    windowAr: "10:00 ص – 2:00 م",
  },
  {
    id: "tomorrow-afternoon",
    labelAr: "غداً — فترة الظهيرة",
    windowAr: "2:00 م – 6:00 م",
  },
  {
    id: "tomorrow-evening",
    labelAr: "غداً — الفترة المسائية",
    windowAr: "6:00 م – 10:00 م",
  },
  {
    id: "after-tomorrow",
    labelAr: "بعد غد (تجهيز وتنسيق خاص)",
    windowAr: "ننسّق معك الساعة بالضبط",
  },
];

export const PAYMENT_METHODS: PaymentMethodOption[] = [
  {
    id: "cod",
    labelAr: "الدفع عند الاستلام (بدون دفع مسبق)",
    noteAr: "حاسب نقداً عند استلام طلبك ومعاينته بالكامل بدون أي تحويل مسبق.",
    requiresTransferProof: false,
  },
  {
    id: "instapay",
    labelAr: "تحويل إنستا باي (InstaPay)",
    noteAr:
      "حوّل على رقم 01153079081 وأرفق صورة إيصال التحويل في محادثة الواتساب.",
    requiresTransferProof: true,
  },
  {
    id: "ewallet",
    labelAr: "محفظة إلكترونية (فودافون / أورانج / اتصالات / WE)",
    noteAr:
      "حوّل على رقم المحفظة 01153079081 وأرفق صورة إيصال التحويل في محادثة الواتساب.",
    requiresTransferProof: true,
  },
];
