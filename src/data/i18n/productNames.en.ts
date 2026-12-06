import type { Locale } from "@/lib/locale";

/** Arabic product-name → English, used inside bundle line items. */

export const PRODUCT_NAME_EN: Record<string, string> = {
  "عرق فلتو صولو": "Whole Beef Tenderloin",
  "بوفتيك بلدي": "Beef Escalope",
  "ريب اي بلدي": "Baladi Ribeye",
  "ستيك بلدي": "Baladi Steak",
  "عرق تربيانكو (روستو)": "Eye of Round Roast",
  "شاورما لحم بلدي": "Beef Shawarma Strips",
  "كباب حلة بلدي": "Beef Stew Cubes",
  "لحم موزة بلدي": "Beef Shank",
  "لحم كولاتة": "Top Sirloin Cap",
  "وش فخذة": "Topside Beef",
  "لحم سن خضار": "Beef Chuck",
  "قشرة لوح": "Shoulder Blade Cut",
  "مفروم مميز": "Lean Ground Beef",
  "مفروم خضار": "Everyday Ground Beef",
  "سجق بلدي": "Baladi Beef Sausage",
  "كفتة حاتي": "Hati Grilled Kofta",
  "كفتة داوود باشا": "Dawood Basha Meatballs",
  "برجر المزرعة": "Artisan Beef Burger",
  "كفتة رز": "Egyptian Rice Kofta",
  "سمبوسة لحم": "Beef Sambosa",
  "ممبار محشي": "Stuffed Mombar",
  "سمبوسة جبنة": "Cheese Sambosa",
  "5 أرغفة حواوشي": "5 Baladi Hawawshi Loaves",
  "كبدة بقري صافي": "Fresh Baladi Beef Liver",
  "كبدة مشكل": "Mixed Liver & Heart",
  "كوارع أمامي": "Cleaned Front Trotters",
  "ممبار بلدي فاضي متنضف": "Cleaned Empty Mombar",
  "لحمة راس": "Cleaned Beef Head Meat",
  "فشة": "Cleaned Beef Lung",
  "كرشة متنضفة": "Cleaned Tripe",
  "زبدة جاموسي": "Pure Buffalo Farm Butter",
  "زبدة بقري": "Pure Cow Farm Butter",
  "عسل نحل طبيعي": "Pure Natural Honey",
  "فراخ بيضا": "Fresh White Chicken",
  "فراخ بلدي": "Fresh Baladi Chicken",
  "بانيه طازج": "Fresh Chicken Fillet",
  "شيش طاووق": "Boneless Chicken Thigh Cubes",
  "وراك فراخ": "Fresh Chicken Thighs",
};

export function lineItemName(nameAr: string, locale: Locale) {
  if (locale !== "en") return nameAr;
  return PRODUCT_NAME_EN[nameAr] ?? nameAr;
}
