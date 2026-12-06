import type { Metadata } from "next";
import { CheckoutClient } from "@/components/checkout/CheckoutClient";

export const metadata: Metadata = {
  title: "إتمام الطلب",
  description:
    "تأكيد طلب اللحوم البلدي والبوكسات مع تحديد العنوان على الخريطة وطريقة الدفع المناسبة في القاهرة والجيزة.",
  alternates: { canonical: "/checkout" },
};

export default function CheckoutPage() {
  return <CheckoutClient />;
}
