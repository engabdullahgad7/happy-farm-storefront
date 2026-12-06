import type { Product } from "@/types/store";

/**
 * English catalogue copy for the /en storefront.
 * Keyed by product id — prices, stock and cut options stay in `products.ts`
 * so there is exactly one source of truth.
 */

export const PRODUCTS_EN: Record<
  string,
  { nameEn: string; shortDescEn: string; badgeEn?: string; unitEn: string }
> = {
  "prod-fillet-solo": {
    nameEn: "Beef Tenderloin (Fillet)",
    shortDescEn: "The most tender cut we carry — perfect for steaks and quick roasts.",
    badgeEn: "Most Tender",
    unitEn: "kg",
  },
  "prod-boftek": {
    nameEn: "Beef Escalope (Boftek)",
    shortDescEn: "Evenly sliced and professionally trimmed, ready for marinating and pan-frying.",
    badgeEn: "Family Choice",
    unitEn: "kg",
  },
  "prod-ribeye": {
    nameEn: "Baladi Ribeye Steak",
    shortDescEn: "A juicy cut with natural marbling, made for the grill and the pan.",
    badgeEn: "Premium Grill",
    unitEn: "kg",
  },
  "prod-steak": {
    nameEn: "Baladi Beef Steak",
    shortDescEn: "Hand-selected baladi steaks for a fast cook and a balanced flavour.",
    unitEn: "kg",
  },
  "prod-terbiyanko": {
    nameEn: "Beef Eye of Round (Roast)",
    shortDescEn: "The classic cut for cold cuts and celebration roasts.",
    badgeEn: "For Entertaining",
    unitEn: "kg",
  },
  "prod-shawarma": {
    nameEn: "Beef Shawarma Slices",
    shortDescEn: "Thinly shaved strips, professionally cut and ready to marinate right away.",
    unitEn: "kg",
  },
  "prod-kebab-halla": {
    nameEn: "Beef Stew Cubes (Kebab Halla)",
    shortDescEn: "Tender, uniform cubes for tagines and onion-rich kebab halla.",
    unitEn: "kg",
  },
  "prod-moza": {
    nameEn: "Baladi Beef Shank (Moza)",
    shortDescEn: "Rich, flavourful shank for fatta, tagines and slow boiling.",
    badgeEn: "Best Seller",
    unitEn: "kg",
  },
  "prod-kolata": {
    nameEn: "Beef Top Sirloin Cap (Kolata)",
    shortDescEn: "A lean, premium cut for everyday cooking and oven dishes.",
    unitEn: "kg",
  },
  "prod-wesh-fakhda": {
    nameEn: "Beef Topside",
    shortDescEn: "Pure red meat, ideal for everyday cooking and thin escalopes.",
    unitEn: "kg",
  },
  "prod-sen-khodar": {
    nameEn: "Beef Chuck (Stew Beef)",
    shortDescEn: "The ideal cut for stews and rich, well-balanced soups.",
    unitEn: "kg",
  },
  "prod-qeshra-loh": {
    nameEn: "Beef Shoulder (Qeshra)",
    shortDescEn: "A tender cut suited to slow cooking and home tagines.",
    unitEn: "kg",
  },
  "prod-mafrum-special": {
    nameEn: "Lean Beef Mince",
    shortDescEn: "Lean baladi mince, ground fresh to order every day.",
    badgeEn: "Freshly Ground",
    unitEn: "kg",
  },
  "prod-mafrum-veg": {
    nameEn: "Beef Mince",
    shortDescEn: "Perfect for pies, béchamel pasta and everyday stuffed dishes.",
    unitEn: "kg",
  },
  "prod-sogok": {
    nameEn: "Baladi Beef Sausage (Sogok)",
    shortDescEn: "Made daily with natural farm spices — ready for the grill or the pan.",
    badgeEn: "Most Ordered",
    unitEn: "kg",
  },
  "prod-kofta-hati": {
    nameEn: "Beef Kofta (Hati Style)",
    shortDescEn: "Hati-style seasoning, ready for charcoal or oven grilling.",
    badgeEn: "Ready to Grill",
    unitEn: "kg",
  },
  "prod-kofta-dawood": {
    nameEn: "Dawood Basha Kofta",
    shortDescEn: "Evenly seasoned meatballs, ready to simmer straight into the sauce.",
    unitEn: "kg",
  },
  "prod-burger": {
    nameEn: "Beef Burger Patties",
    shortDescEn: "Home-style seasoned patties, prepared clean and ready for the grill.",
    unitEn: "kg",
  },
  "prod-kofta-roz": {
    nameEn: "Rice Kofta (Kofta Roz)",
    shortDescEn: "An authentic family recipe with fresh herbs and warm spices.",
    unitEn: "kg",
  },
  "prod-sambosa-meat": {
    nameEn: "Beef Sambousak",
    shortDescEn: "Filled with seasoned baladi beef mince — fry or air-fry.",
    unitEn: "pack",
  },
  "prod-mombar-stuffed": {
    nameEn: "Mombar (Stuffed)",
    shortDescEn: "Meticulously cleaned and stuffed with our fresh house mixture, ready to boil.",
    unitEn: "kg",
  },
  "prod-sambosa-cheese": {
    nameEn: "Cheese Sambousak",
    shortDescEn: "Filled with a rich cheese blend — perfect for appetisers and gatherings.",
    unitEn: "pack",
  },
  "prod-hawawshi": {
    nameEn: "Baladi Hawawshi (5 loaves)",
    shortDescEn: "Five baladi loaves stuffed with seasoned beef, ready to bake.",
    unitEn: "5-loaf pack",
  },
  "prod-kebda-pure": {
    nameEn: "Baladi Beef Liver (Alexandrian)",
    shortDescEn: "Pure fresh baladi liver from the day's slaughter.",
    unitEn: "kg",
  },
  "prod-kebda-mix": {
    nameEn: "Mixed Offal (Liver, Heart & Kidney)",
    shortDescEn: "A fresh mix of liver, heart and kidneys from today's slaughter.",
    unitEn: "kg",
  },
  "prod-kaware": {
    nameEn: "Beef Trotters (Kaware)",
    shortDescEn: "Front trotters, meticulously cleaned and cut, ready to boil.",
    unitEn: "piece",
  },
  "prod-mombar-clean": {
    nameEn: "Mombar Casings (Empty, Cleaned)",
    shortDescEn: "100% professional cleaning, ready for stuffing with no effort.",
    unitEn: "kg",
  },
  "prod-head-meat": {
    nameEn: "Beef Head Meat (Lahmet Ras)",
    shortDescEn: "Cleaned and cubed, ready for tagines and fatta.",
    unitEn: "kg",
  },
  "prod-fasha": {
    nameEn: "Beef Lung (Fasha)",
    shortDescEn: "Fresh, carefully cleaned and ready to cook.",
    unitEn: "kg",
  },
  "prod-kersha": {
    nameEn: "Beef Tripe (Kersha)",
    shortDescEn: "Bright white cleaning, cut and ready to cook straight away.",
    unitEn: "kg",
  },
  "prod-butter-buffalo": {
    nameEn: "Baladi Buffalo Butter",
    shortDescEn: "100% pure farm butter — ideal for cooking and finishing steaks.",
    badgeEn: "100% Natural",
    unitEn: "kg",
  },
  "prod-butter-cow": {
    nameEn: "Baladi Cow Butter",
    shortDescEn: "Natural golden cow butter, light and full of flavour.",
    unitEn: "kg",
  },
  "prod-honey": {
    nameEn: "Pure Natural Honey",
    shortDescEn: "100% pure honey, packed in a sealed glass jar.",
    badgeEn: "100% Pure",
    unitEn: "kg",
  },
  "prod-chicken-white": {
    nameEn: "Fresh White Chicken",
    shortDescEn: "Slaughtered and cleaned daily — live price confirmed against today's market.",
    badgeEn: "Daily Market",
    unitEn: "kg",
  },
  "prod-chicken-baladi": {
    nameEn: "Baladi Chicken (Farm)",
    shortDescEn: "Authentic baladi chicken for stuffing and soup — at today's market price.",
    badgeEn: "Daily Market",
    unitEn: "kg",
  },
  "prod-panee": {
    nameEn: "Chicken Escalope (Panée)",
    shortDescEn: "Pure, evenly cut breast fillets — at today's market price.",
    badgeEn: "Daily Market",
    unitEn: "kg",
  },
  "prod-shish": {
    nameEn: "Boneless Chicken Thigh Cubes (Shish)",
    shortDescEn: "Tender boneless thigh cubes for grilling — at today's market price.",
    badgeEn: "Daily Market",
    unitEn: "kg",
  },
  "prod-thighs": {
    nameEn: "Fresh Chicken Thighs",
    shortDescEn: "Fresh cleaned thighs for trays and grilling — at today's market price.",
    badgeEn: "Daily Market",
    unitEn: "kg",
  },
};
