"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowLeft, Check, Plus } from "lucide-react";
import type { Bundle } from "@/types/store";
import { formatEGP, formatWeightKg } from "@/lib/format";
import { resolveMediaSrc } from "@/lib/media";
import { computeBundleSavings } from "@/lib/savings";
import { useCartStore } from "@/store/cart";
import { useLocale } from "@/lib/i18n";
import { D } from "@/lib/dictionary";
import { localizeBundle } from "@/lib/locale";

interface BundleCardProps {
  bundle: Bundle;
  large?: boolean;
}

/**
 * Haute-Luxury Continuous Velvet Bundle Card:
 * - Native 16:10 photo frame (800x500 -> 0% horizontal crop, full story visible)
 * - Silky bottom cinema melt into continuous velvet obsidian (ZERO double-box clutter!)
 * - Quiet minimal top badges (max 2) + unhurried Amiri typography on its own breathing line
 */
export function BundleCard({ bundle: rawBundle, large = false }: BundleCardProps) {
  const locale = useLocale();
  const isEn = locale === "en";
  const t = isEn ? D.en : D.ar;
  const bundle = localizeBundle(rawBundle, locale);
  const base = isEn ? "/en" : "";
  const [sizeIdx, setSizeIdx] = useState(0);
  const [mounted, setMounted] = useState(false);
  const [justAdded, setJustAdded] = useState(false);
  const items = useCartStore((s) => s.items);
  const addItem = useCartStore((s) => s.addItem);

  useEffect(() => {
    setMounted(true);
  }, []);

  const activeSize = bundle.sizes[sizeIdx] ?? bundle.sizes[0];
  const maxSize = bundle.sizes[bundle.sizes.length - 1];
  const src = resolveMediaSrc(bundle.imagePath);
  const totalKg = activeSize.items.reduce((s, it) => s + it.weightKg, 0);
  const savings = computeBundleSavings(activeSize);
  const uid = `bundle:${bundle.id}:${activeSize.sizeLabelAr}`;
  const qtyInCart = mounted
    ? (items.find((i) => i.uid === uid)?.quantity ?? 0)
    : 0;
  const hasFreeDelivery =
    bundle.freeDeliveryIncluded ||
    activeSize.priceEgp >= 2000 ||
    (maxSize && maxSize.priceEgp >= 2000);
  const isMostPopular = bundle.kickerAr.includes("الأكثر");

  const handleQuickAdd = () => {
    addItem(
      {
        uid,
        kind: "bundle",
        refId: bundle.id,
        slug: bundle.slug,
        nameAr: bundle.nameAr,
        variantSummaryAr: isEn
          ? `Size ${activeSize.sizeLabelAr} (${formatWeightKg(totalKg, locale)})`
          : `مقاس ${activeSize.sizeLabelAr} (${formatWeightKg(totalKg, locale)})`,
        unitPriceEgp: activeSize.priceEgp,
        isMarketRate: false,
        freeDeliveryIncluded:
          bundle.freeDeliveryIncluded || activeSize.priceEgp >= 2000,
      },
      1,
      { openDrawer: false }
    );
    setJustAdded(true);
    window.setTimeout(() => setJustAdded(false), 1600);
  };

  return (
    <article className="liquid-card group flex flex-col hover:-translate-y-1">
      {/* Exact Native 16:10 Photo Frame (800x500 -> 0% Horizontal Crop) */}
      <Link
        href={`${base}/bundles/${bundle.slug}`}
        className="relative block aspect-[2/1] w-full overflow-hidden"
      >
        {src && (
          <img
            src={src}
            alt={bundle.nameAr}
            width={800}
            height={500}
            loading="lazy"
            decoding="async"
            className="h-full w-full object-cover object-center transition-transform duration-700 will-change-transform group-hover:scale-[1.04]"
          />
        )}

        <div className="luxury-photo-melt pointer-events-none absolute -bottom-px inset-x-0 top-0" />

        {/* Quiet Luxury Restraint: Max 2 Refined Architectural Badges */}
        <div className="absolute inset-x-0 top-0 z-10 flex items-center justify-between gap-2 p-3.5">
          <span
            className={`rounded-lg px-3 py-1 text-[11px] font-bold tracking-wide ${
              isMostPopular
                ? "bg-oxblood/90 text-[#FFF8F2] shadow-sm backdrop-blur-md"
                : "glass-pill-gold"
            }`}
          >
            {bundle.kickerAr}
          </span>

          {hasFreeDelivery && (
            <span className="glass-pill rounded-lg px-3 py-1 text-[10.5px] font-medium">
              {bundle.tier === "vip" ? (isEn ? "Free VIP delivery" : "شحن VIP مجاني") : isEn ? "Free delivery" : "شحن مجاني"}
            </span>
          )}
        </div>
      </Link>

      {/* Borderless Continuous Velvet Body (ZERO inner box border — pure unhurried Luxury) */}
      <div className="relative z-10 flex flex-1 flex-col justify-between px-4 pb-4 pt-2 sm:px-5 sm:pb-5">
        <div>
          <Link href={`${base}/bundles/${bundle.slug}`} className="group/title block">
            <h3
              className={`font-serif font-bold leading-snug text-[#FAF6EE] transition-colors group-hover/title:text-[#E2C584] ${
                large ? "text-xl sm:text-[23px]" : "text-lg sm:text-xl"
              }`}
            >
              {bundle.nameAr}
            </h3>
            <p className="mt-1 line-clamp-1 text-[11.5px] leading-relaxed text-[#CFC5B6]">
              {bundle.shortAr ?? bundle.summaryAr}
            </p>
          </Link>

          {/* Refined Architectural Size Switcher */}
          <div className="mt-3 flex flex-wrap gap-1.5">
            {bundle.sizes.map((s, idx) => {
              const selected = idx === sizeIdx;
              return (
                <button
                  key={s.sizeLabelAr}
                  type="button"
                  onClick={() => setSizeIdx(idx)}
                  aria-pressed={selected}
                  className={`min-h-[32px] rounded-lg border px-2.5 py-1 text-[11px] font-semibold transition-all ${
                    selected
                      ? "border-[#D8B66C]/80 bg-[#D8B66C]/18 text-[#F5DFA8] shadow-sm"
                      : "border-white/12 bg-white/[0.04] text-[#C8BEB0] hover:border-[#D8B66C]/45 hover:text-[#FAF6EE]"
                  }`}
                >
                  {s.sizeLabelAr}
                </button>
              );
            })}
          </div>
        </div>

        {/* Unhurried Editorial Price & Satin-Champagne Architectural CTA */}
        <div className="mt-3 border-t border-[#D8B66C]/15 pt-2.5">
          <div className="flex flex-wrap items-baseline gap-x-2 gap-y-1">
            <span className="tabular-price font-serif text-xl font-bold leading-none text-[#FAF6EE] sm:text-[23px]">
              {formatEGP(activeSize.priceEgp, locale)}
            </span>
            {savings.hasMeaningfulSavings && (
              <span className="tabular-price rounded-md border border-emerald-400/25 bg-emerald-500/12 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-300">
                {isEn ? "Save " : "وفّر "}{formatEGP(savings.savingsEgp, locale)}
              </span>
            )}
            <span className="tabular-price ms-auto text-[10.5px] font-medium text-[#A89D8E]">
              {formatWeightKg(totalKg, locale)} · {activeSize.items.length} {isEn ? "items" : "بنود"}
            </span>
          </div>

          <div className="mt-2.5 flex items-center gap-2">
            <button
              type="button"
              onClick={handleQuickAdd}
              className={`inline-flex h-9 flex-1 items-center justify-center gap-1.5 rounded-xl px-3 text-[11.5px] font-bold transition-all active:scale-[0.98] ${
                justAdded
                  ? "bg-emerald-600 text-white"
                  : qtyInCart > 0
                    ? "border border-[#D8B66C]/60 bg-[#D8B66C]/18 text-[#F5DFA8] hover:bg-[#D8B66C] hover:text-[#14100C]"
                    : "btn-champagne"
              }`}
            >
              {justAdded ? (
                <>
                  <Check className="h-3.5 w-3.5" />
                  <span>{isEn ? "Added ✓" : "تمت الإضافة ✓"}</span>
                </>
              ) : qtyInCart > 0 ? (
                <>
                  <Check className="h-3.5 w-3.5 text-[#D8B66C]" />
                  <span className="tabular-price">{isEn ? `In cart (${qtyInCart}) +` : `في السلة (${qtyInCart}) +`}</span>
                </>
              ) : (
                <>
                  <Plus className="h-3.5 w-3.5" />
                  <span>{t.shopAddToCart}</span>
                </>
              )}
            </button>

            <Link
              href={`${base}/bundles/${bundle.slug}`}
              aria-label={isEn ? `View contents of ${bundle.nameAr}` : `عرض تفاصيل ومكونات ${bundle.nameAr}`}
              className="inline-flex h-9 shrink-0 items-center justify-center gap-1 rounded-xl border border-white/15 bg-white/[0.04] px-3 text-[11px] font-medium text-[#EFE8DC] transition-colors hover:border-[#D8B66C]/50 hover:text-[#F5DFA8]"
            >
              <span>{isEn ? "Contents" : "المكونات"}</span>
              <ArrowLeft className="h-3.5 w-3.5" />
            </Link>
          </div>
        </div>
      </div>
    </article>
  );
}
