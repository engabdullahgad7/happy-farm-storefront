import type { Metadata } from "next";
import { B2bWholesaleBanner } from "@/components/home/B2bWholesaleBanner";
import { CustomBoxCard } from "@/components/home/CustomBoxCard";

export const metadata: Metadata = {
  title: "المصانع والشركات",
  description:
    "توريدات للمصانع والشركات والفنادق والمطاعم من المزرعة السعيدة، مع إمكانية تجهيز باقة خاصة تناسب احتياجات المنزل أو العزومات.",
  alternates: {
    canonical: "/wholesale",
    languages: { ar: "/wholesale", en: "/en/wholesale" },
  },
};

export default function WholesalePage() {
  return (
    <div className="pb-10">
      <B2bWholesaleBanner />
      <CustomBoxCard isEn={false} />
    </div>
  );
}
