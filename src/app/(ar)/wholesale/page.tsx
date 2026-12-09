import type { Metadata } from "next";
import { B2bWholesaleBanner } from "@/components/home/B2bWholesaleBanner";
import { CustomBoxCard } from "@/components/home/CustomBoxCard";

export const metadata: Metadata = {
  title: "المصانع والشركات",
  description:
    "توريدات المصانع والشركات والفنادق والمطاعم من المزرعة السعيدة، مع تفصيل بوكس خاص حسب احتياج منزلك أو عزومتك.",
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
