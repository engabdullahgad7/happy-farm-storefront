import type { Metadata } from "next";
import { CheckoutClient } from "@/components/checkout/CheckoutClient";

export const metadata: Metadata = {
  title: "Checkout",
  description:
    "Confirm your baladi beef order, pin your address on the map and pay on delivery or via InstaPay across Cairo and Giza.",
  alternates: { canonical: "/en/checkout", languages: { ar: "/checkout", en: "/en/checkout" } },
  robots: { index: false, follow: false },
};

export default function EnglishCheckoutPage() {
  return <CheckoutClient />;
}
