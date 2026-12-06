"use client";

import { MapPin } from "lucide-react";
import { useIsEnglish } from "@/lib/i18n";
import { SECTIONS_EN } from "@/data/i18n/sections.en";

const COVERAGE_AREAS = [
  "التجمع الخامس والقاهرة الجديدة",
  "الشيخ زايد وبيفرلي هيلز",
  "السادس من أكتوبر",
  "المعادي ودجلة",
  "مدينة نصر ومصر الجديدة",
  "مدينتي والرحاب والشروق",
  "المهندسين والزمالك والدقي",
  "الساحل الشمالي والعين السخنة (باقات)",
];

/**
 * Architectural Inspection Guarantee & Typographic Delivery Roster
 * Replaces noisy bubble pills with calm Four-Seasons editorial precision.
 */
export function CoverageGuaranteeStrip() {
  const isEn = useIsEnglish();
  const en = SECTIONS_EN.coverage;
  const COVERAGE_AREAS_LOCAL = isEn ? [...en.zones] : COVERAGE_AREAS;
  return (
    <section className="mx-auto max-w-6xl px-4 py-10 sm:px-6 sm:py-16">
      <div className="royal-frame relative overflow-hidden rounded-2xl border border-border-hairline bg-surface shadow-[0_14px_40px_-18px_rgba(20,14,9,0.12)]">
        <div className="h-[2px] w-full bg-gradient-to-l from-oxblood via-accent to-oxblood/60" />

        <div className="p-6 sm:p-10">
          {/* Typographic Delivery Roster (zero bubble-pill clutter) */}
          <div>
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
              <MapPin className="h-5 w-5 text-oxblood" />
              <h2 className="font-serif text-xl font-bold text-ink sm:text-2xl">
                {isEn ? en.scope : "نطاق التوصيل المبرد اليومي"}
              </h2>
              <span className="text-xs font-medium text-ink-muted">
                {isEn ? "0° – 4° refrigerated vans" : "سيارات مجهزة 0° – 4°"}
              </span>
            </div>

            <ul className="mt-5 grid grid-cols-1 gap-x-8 gap-y-0 sm:grid-cols-2">
              {COVERAGE_AREAS_LOCAL.map((area) => (
                <li
                  key={area}
                  className="flex items-center gap-2.5 border-b border-border-hairline/60 py-2.5 text-[13px] font-medium text-ink-secondary"
                >
                  <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-accent" />
                  <span>{area}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </div>
    </section>
  );
}
