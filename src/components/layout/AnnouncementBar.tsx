"use client";

import { Snowflake, ShieldCheck, Truck } from "lucide-react";
import { useIsEnglish } from "@/lib/i18n";

export function AnnouncementBar() {
  const isEn = useIsEnglish();
  return (
    <div className="border-b border-border-hairline bg-subtle text-ink dark:border-white/10 dark:bg-[#171310] dark:text-[#F7F1E7]">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-center gap-x-4 gap-y-1.5 px-3 py-2 text-[11px] font-medium sm:gap-x-7 sm:text-xs">
        <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
          <Truck className="h-3.5 w-3.5 text-accent dark:text-[#E4C276]" />
          <span>{isEn ? "Free chilled delivery over EGP 2,000" : "شحن مبرد مجاني فوق 2,000 ج.م"}</span>
        </span>
        <span className="hidden items-center gap-1.5 whitespace-nowrap text-ink-secondary dark:text-[#DFD4C5] sm:inline-flex">
          <Snowflake className="h-3.5 w-3.5 text-accent dark:text-[#E4C276]" />
          <span>{isEn ? "Slaughtered daily · Vacuum sealed" : "ذبح اليوم طازج · تغليف فاكيوم"}</span>
        </span>
        <span className="hidden items-center gap-1.5 whitespace-nowrap text-ink-secondary dark:text-[#DFD4C5] md:inline-flex">
          <ShieldCheck className="h-3.5 w-3.5 text-accent dark:text-[#E4C276]" />
          <span>{isEn ? "Cash on delivery or InstaPay" : "الدفع عند الاستلام أو InstaPay"}</span>
        </span>
      </div>
    </div>
  );
}
