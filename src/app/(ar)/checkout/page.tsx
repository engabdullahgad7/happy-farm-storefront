import type { Metadata } from "next";
import { CheckoutClient } from "@/components/checkout/CheckoutClient";

export const metadata: Metadata = {
  title: "إتمام الطلب",
  description:
    "تأكيد طلب اللحوم البلدية والباقات، مع تحديد العنوان على الخريطة واختيار طريقة الدفع المناسبة في القاهرة والجيزة.",
  alternates: { canonical: "/checkout", languages: { ar: "/checkout", en: "/en/checkout" } },
};

export default function CheckoutPage() {
  return (
    <>
      {/* Server-rendered heading: checkout is a client component, so the page
          itself must carry an <h1> for crawlers and first paint. */}
      <h1 className="sr-only">إتمام الطلب — بيانات التوصيل وتأكيد الفاتورة</h1>
      <CheckoutClient />
    </>
  );
}
