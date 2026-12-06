"use client";

import Link from "next/link";
import { ArrowLeft, Check, Plus, Sparkles } from "lucide-react";
import type { Bundle } from "@/types/store";
import { formatEGP } from "@/lib/format";
import { resolveMediaSrc } from "@/lib/media";
import { useLocale } from "@/lib/i18n";
import { computeBundleSavings } from "@/lib/savings";
import { localizeBundle } from "@/lib/locale";

interface BundleRailCardProps {
  bundle: Bundle;
  /** Highlight the family box as the entry point. */
  recommended?: boolean;
  /** Enlarge the flagship card on wide screens. */
  large?: boolean;
}

/**
 * Editorial horizontal rail card used on /bundles:
 *  - Native square studio photo (0% crop) on the logical start side
 *  - Every size rendered as its own priced row, so nothing is hidden behind a
 *    size switcher: price, weight, item count and savings are always visible
 *  - One shopper intent per button: "add this size" on the rows, "contents" on
 *    the card footer
 */
export function BundleRailCard({
  bundle: rawBundle,
  recommended = false,
  large = false,
}: BundleRailCardProps) {
  const locale = useLocale();
  const bundle = localizeBundle(rawBundle, locale);
  const isEn = locale === "en";
  const base = isEn ? "/en" : "";
  const src = resolveMediaSrc(bundle.imagePath);
  const detailHref = `${base}/bundles/${bundle.slug}`;
  const isVip = bundle.tier === "vip";

  return (
    <article
      className={`liquid-card group flex h-full flex-col overflow-hidden ${
        recommended ? "ring-1 ring-accent/45" : ""
      }`}
    >
      <div className="flex flex-1 flex-col">
        {/* Native 16:10 studio photo — 0% crop */}
        <Link
          href={detailHref}
          className="relative block w-full shrink-0 overflow-hidden"
          tabIndex={-1}
          aria-hidden={false}
        >
          <div className="aspect-[16/10] w-full">
            {src ? (
              <img
                src={src}
                alt={bundle.nameAr}
                width={800}
                height={500}
                loading="lazy"
                decoding="async"
                className="h-full w-full object-cover object-center transition-transform duration-700 will-change-transform group-hover:scale-[1.04]"
              />
            ) : (
              <div className="h-full w-full bg-[#15110D]" />
            )}
          </div>
          <div className="luxury-photo-melt pointer-events-none absolute -bottom-px inset-x-0 top-0" />

          <div className="absolute inset-x-0 top-0 z-10 flex items-start justify-between gap-2 p-3">
            {recommended ? (
              <span className="rounded-lg bg-oxblood/90 px-2.5 py-1 text-[10.5px] font-bold text-[#FFF8F2] backdrop-blur-md">
                {isEn ? "Most ordered" : "الأكثر طلباً"}
              </span>
            ) : (
              <span className="glass-pill-gold rounded-lg px-2.5 py-1 text-[10.5px] font-semibold">
                {bundle.kickerAr}
              </span>
            )}
            {isVip && (
              <span className="glass-pill rounded-lg px-2 py-1 text-[10px] font-medium">
                VIP
              </span>
            )}
          </div>
        </Link>

        {/* Body */}
        <div className="relative z-10 flex flex-1 flex-col justify-between px-4 pb-4 pt-1 sm:px-5 sm:pb-5">
          <div>
            <Link href={detailHref} className="group/title block">
              <h3
                className={`font-serif font-bold leading-snug text-[#FAF6EE] transition-colors group-hover/title:text-[#E2C584] ${
                  large ? "text-xl sm:text-[26px]" : "text-lg sm:text-xl"
                }`}
              >
                {bundle.nameAr}
              </h3>
            </Link>
            <p className="mt-1.5 line-clamp-2 text-xs leading-relaxed text-[#CFC5B6]">
              {bundle.summaryAr}
            </p>
          </div>

          {/* Every size as its own priced row — no hidden switcher */}
          <ul className="mt-4 space-y-2">
            {bundle.sizes.map((size) => {
              const totalKg = size.items.reduce((s, it) => s + it.weightKg, 0);
              const { hasMeaningfulSavings, savingsEgp } =
                computeBundleSavings(size);
              return (
                <li
                  key={size.sizeLabelAr}
                  className="flex items-center gap-3 rounded-xl border border-[#D8B66C]/18 bg-white/[0.03] px-3 py-2.5"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-baseline gap-x-2 gap-y-1">
                      <span className="tabular-price font-serif text-[19px] font-bold leading-none text-[#FAF6EE]">
                        {formatEGP(size.priceEgp, locale)}
                      </span>
                      {hasMeaningfulSavings && (
                        <span className="tabular-price rounded border border-emerald-400/25 bg-emerald-500/12 px-1.5 py-0.5 text-[9.5px] font-semibold text-emerald-300">
                          {isEn ? "Save " : "وفّر "}
                          {formatEGP(savingsEgp, locale)}
                        </span>
                      )}
                    </div>
                    <p className="mt-1 flex flex-wrap items-baseline gap-x-1.5 text-[11px] font-medium leading-snug text-[#C4BAAB]">
                      <span className="font-bold text-[#D8B66C]">
                        {size.sizeLabelAr}
                      </span>
                      {size.items.length > 0 && (
                        <span>
                          · {size.items.length} {isEn ? "items" : "بند"}
                        </span>
                      )}
                    </p>
                  </div>

                  <Link
                    href={detailHref}
                    className="inline-flex h-8 shrink-0 items-center gap-1 whitespace-nowrap rounded-lg bg-[#D8B66C] px-3 text-[11.5px] font-bold text-[#14100C] transition-colors hover:bg-[#E5C98A]"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    {isEn ? "Choose" : "اختر"}
                  </Link>
                </li>
              );
            })}
          </ul>

          <Link
            href={detailHref}
            className="mt-4 inline-flex items-center gap-1.5 self-start border-b border-white/20 pb-0.5 text-[11.5px] font-semibold text-[#EFE8DC] transition-colors hover:border-[#E2C584] hover:text-[#F5DFA8]"
          >
            <Sparkles className="h-3.5 w-3.5 text-[#D8B66C]" />
            {isEn ? "Full contents & cutting" : "المكونات الكاملة والتقطيع"}
            <ArrowLeft className="h-3 w-3" />
          </Link>
        </div>
      </div>
    </article>
  );
}

/** Dark, honest "nothing selected yet" hint card used inside a rail. */
export function BundleRailHint({
  title,
  body,
  href,
  cta,
}: {
  title: string;
  body: string;
  href: string;
  cta: string;
}) {
  return (
    <article className="liquid-card flex h-full flex-col justify-center p-6">
      <h3 className="font-serif text-lg font-bold text-[#FAF6EE]">{title}</h3>
      <p className="mt-2 text-xs leading-relaxed text-[#CFC5B6]">{body}</p>
      <Link
        href={href}
        className="mt-4 inline-flex items-center gap-1.5 self-start rounded-xl border border-[#D8B66C]/45 px-4 py-2 text-[11.5px] font-semibold text-[#F5DFA8] transition-colors hover:border-[#E2C584] hover:bg-[#D8B66C]/12"
      >
        <Check className="h-3.5 w-3.5" />
        {cta}
      </Link>
    </article>
  );
}
