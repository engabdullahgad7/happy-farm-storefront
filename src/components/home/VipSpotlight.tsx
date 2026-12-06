"use client";

import Link from "next/link";
import type { Bundle } from "@/types/store";
import { formatEGP } from "@/lib/format";
import { resolveMediaSrc } from "@/lib/media";
import { Button } from "@/components/ui/Button";
import { useIsEnglish } from "@/lib/i18n";
import { SECTIONS_EN } from "@/data/i18n/sections.en";
import { localizeBundle } from "@/lib/locale";

interface VipSpotlightProps {
  vipBundles: Bundle[];
}

export function VipSpotlight({ vipBundles }: VipSpotlightProps) {
  const isEn = useIsEnglish();
  const base = isEn ? "/en" : "";
  const grandBundle = vipBundles[vipBundles.length - 1] ?? vipBundles[0];
  if (!grandBundle) return null;

  const src = resolveMediaSrc(grandBundle.imagePath);

  return (
    <section className="mx-auto max-w-6xl px-4 py-14 sm:px-6 sm:py-22">
      <div className="royal-frame liquid-card grid overflow-hidden lg:grid-cols-12">
        {/* Seamless Full-Bleed Visual Side */}
        <div className="relative aspect-[16/10] lg:col-span-6 lg:aspect-auto lg:min-h-[430px]">
          {src && (
            <img
              src={src}
              alt={grandBundle.nameAr}
              width={800}
              height={500}
              loading="lazy"
              decoding="async"
              className="absolute inset-0 h-full w-full object-cover"
            />
          )}
          <div className="luxury-photo-melt pointer-events-none absolute -bottom-px inset-x-0 top-0 lg:hidden" />
          <div className="relative z-10 flex items-center justify-between p-5">
            <span className="glass-pill-gold rounded-lg px-3.5 py-1 text-[11px] font-bold">
              {isEn ? SECTIONS_EN.vipSpotlight.kicker : "باقات الولائم والضيافة VIP"}
            </span>
            <span className="glass-pill rounded-lg px-3 py-1 text-[11px] font-medium">
              {isEn ? SECTIONS_EN.vipSpotlight.badge : "حتى 60 كجم"}
            </span>
          </div>
        </div>

        {/* Private Concierge Obsidian Narrative Side */}
        <div className="relative z-10 flex flex-col justify-center bg-gradient-to-b from-[#16110D] to-[#110D0A] p-6 sm:p-10 lg:col-span-6">
          <p className="inline-flex items-center gap-3 text-[11px] font-semibold tracking-[0.14em] text-[#E2C584]">
            <span className="h-px w-6 bg-[#D8B66C]/70" />
            <span>{isEn ? "GRAND HOSTING" : "مجموعة الضيافة الكبرى والعزومات"}</span>
          </p>
          <h2 className="mt-3 font-serif text-3xl font-bold leading-snug text-[#FAF6EE] sm:text-4xl">
            {isEn ? SECTIONS_EN.vipSpotlight.title : "باقات مصمّمة للبيوت العامرة، الولائم، والضيافة الراقية."}
          </h2>
          <p className="mt-4 text-sm leading-relaxed text-[#C7BDB0] sm:text-base">
            {isEn
              ? "From the grand monthly storage boxes (17 and 27 kg) up to a fully trimmed and portioned quarter calf (32 and 60 kg), with a dedicated order manager and free chilled delivery on agreed slots."
              : "من باقات خزين الشهر الكبرى (15 و 25 كجم) حتى تجهيز ربع عجل مُشفّى ومُقسّم بالكامل (32 و 60 كجم) مع مسؤول طلبات خاص وتوصيل مبرد مجاني بمواعيد دقيقة."}
          </p>

          <div className="mt-6 flex flex-wrap gap-2.5">
            {vipBundles.map((vb) => (
              <Link
                key={vb.id}
                href={`${base}/bundles/${vb.slug}`}
                className="rounded-xl border border-[#D8B66C]/25 bg-white/[0.04] px-4 py-2 text-xs font-semibold text-[#FAF6EE] transition-colors hover:border-[#E2C584]/60 hover:bg-white/[0.08]"
              >
                {localizeBundle(vb, isEn ? "en" : "ar").nameAr} —{" "}
                {isEn ? "from" : "يبدأ من"}{" "}
                <span className="tabular-price text-[#E2C584]">
                  {formatEGP(vb.sizes[0].priceEgp, isEn ? "en" : "ar")}
                </span>
              </Link>
            ))}
          </div>

          <div className="mt-8 flex flex-wrap gap-3">
            <Button href={`${base}/bundles/${grandBundle.slug}`} size="md">
              {isEn ? SECTIONS_EN.vipSpotlight.cta : "استكشف مجموعة الضيافة الكبرى"}
            </Button>
            <Link
              href={`${base}/bundles`}
              className="inline-flex min-h-[44px] items-center justify-center rounded-xl border border-white/18 bg-white/[0.04] px-6 text-sm font-semibold text-[#FAF6EE] transition-colors hover:border-[#D8B66C]/50 hover:bg-white/[0.08]"
            >
              {isEn ? SECTIONS_EN.vipSpotlight.compare : "مقارنة كل الباقات"}
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
}
