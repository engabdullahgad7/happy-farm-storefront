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
  return (
    <>
      {/* Server-rendered heading: checkout is a client component, so the page
          itself must carry an <h1> for crawlers and first paint. */}
      <h1 className="sr-only">Checkout — delivery details &amp; invoice confirmation</h1>
      <CheckoutClient />
    </>
  );
}
