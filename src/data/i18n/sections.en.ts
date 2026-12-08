/**
 * English copy for the home-page editorial sections.
 * Kept in one file so the bilingual components stay readable.
 */
export const SECTIONS_EN = {
  featuredBundles: {
    kicker: "Curated boxes — from the weekly shop to a full month of storage",
    title: "Made for your kitchen, not a guess",
    cta: "View all boxes and VIP provisioning",
  },
  categoryGateways: {
    kicker: "The Happy Farm departments",
    title: "Shop by department",
    cta: "Browse the full catalogue (38 cuts)",
    explore: "Explore",
    tags: {
      steaks: "Tenderloin · Ribeye · Liver · Shank",
      artisan: "Hawawshi · Sausage · Kofta · Mombar",
      dairy: "Buffalo butter · Honey · Poultry board",
    },
    marketRate: "Daily market price",
  },
  bestSellers: {
    kicker: "The butcher's picks this week — one-tap add",
    title: "Where our customers always start",
    cta: "See all 38 cuts",
    added: "Added",
    add: "Add",
    defaultCut: "Standard cut",
    unit: "1 kg",
  },


  vipSpotlight: {
    kicker: "VIP banquets & provisioning",
    badge: "Up to 60 kg",
    title: "The grand hosting and banquet collection",
    body: "Boxes designed for full houses, banquets and refined hospitality.",
    cta: "Explore the grand collection",
    compare: "Compare every box",
  },
  b2b: {
    kicker: "Wholesale supply & hospitality · B2B and HORECA",
    title: "Wholesale pricing for hotels, restaurants and factories",
    body: "As a farm and an on-site abattoir with no middlemen, we run dedicated price lists for wholesalers, hotels and resorts, restaurant groups, food factories and catering companies on fixed supply contracts with guaranteed quality.",
    items: [
      {
        title: "Hotels, restaurants, factories and corporates",
        body: "Dedicated wholesale price lists plus monthly and annual contracts for hotels, resorts, restaurants, factories and central kitchens.",
      },
      {
        title: "Chef specs and veterinary supervision",
        body: "Trimming, denuding and tightly sealed packing to each kitchen's exact specification (defined fat ratios, portion weights and cut geometry).",
      },
      {
        title: "Daily chilled, reliable supply",
        body: "A 0° – 4° refrigerated fleet that keeps every delivery on its exact agreed slot for factories and hotel kitchens.",
      },
    ],
    cta: "Request the wholesale price list (WhatsApp)",
    wa: "Hello Happy Farm wholesale desk, I would like the price list for (wholesale / hotels / restaurants / factories).",
  },
  faq: {
    kicker: "Frequently asked questions",
    title: "Clear answers before your first order",
    items: [
      {
        q: "How do you guarantee baladi quality at this fair price?",
        a: "We work directly from our own farm to your home with no middlemen or wholesale traders, so the margin a middleman would take stays in the quality of the meat and the price you pay.",
      },
      {
        q: "How is the meat packed and kept cold in transit?",
        a: "Every cut is bagged and stretch-wrapped tightly, labelled with its cut name, easy to store in the fridge or freezer, then delivered in 0° – 4° refrigerated vans.",
      },
      {
        q: "Can I change the cut or split weights inside a box?",
        a: "Absolutely. You can split weights into half-kilo packs or specify the thickness of each cut for steaks, tagines or grilling — just add a note for the butcher.",
      },
      {
        q: "What if the final weight differs from what I ordered?",
        a: "The price on the site is an estimate for the weight you picked. When the butcher cuts and weighs, it can come out slightly higher or lower, and the final invoice follows the scale. You approve that difference before the order is confirmed.",
      },
      {
        q: "Which payment methods do you accept?",
        a: "You have full freedom: cash on delivery with no prepayment, or InstaPay / e-wallet transfer. VIP orders can be settled on inspection as well.",
      },
    ],
  },

} as const;
