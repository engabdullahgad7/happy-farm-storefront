import type { Metadata } from "next";
import { B2bWholesaleBanner } from "@/components/home/B2bWholesaleBanner";
import { CustomBoxCard } from "@/components/home/CustomBoxCard";

export const metadata: Metadata = {
  title: "Wholesale & hotels",
  description:
    "Wholesale, hotel and restaurant supply from Happy Farm — plus a custom box tailored to your household or event.",
  alternates: {
    canonical: "/en/wholesale",
    languages: { ar: "/wholesale", en: "/en/wholesale" },
  },
};

export default function EnglishWholesalePage() {
  return (
    <div className="pb-10">
      <B2bWholesaleBanner />
      <CustomBoxCard isEn />
    </div>
  );
}
