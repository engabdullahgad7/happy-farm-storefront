"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, Search, X } from "lucide-react";
import { useIsEnglish } from "@/lib/i18n";
import { formatEGP } from "@/lib/format";
import { resolveMediaSrc } from "@/lib/media";
import { searchSite } from "@/lib/search";
import { useSearch } from "@/components/search/SearchProvider";

const KIND_LABEL = {
  ar: { product: "قطعية", bundle: "باقة", department: "قسم", page: "صفحة" },
  en: { product: "Cut", bundle: "Box", department: "Department", page: "Page" },
} as const;

const QUICK_AR = ["ستيك", "كفتة", "باقة", "زبدة", "عسل", "دجاج"];
const QUICK_EN = ["steak", "kofta", "box", "butter", "honey", "chicken"];

/** Full-site search: opens from the header on every page. */
export function GlobalSearchOverlay() {
  const { docs, isOpen, close } = useSearch();
  const isEn = useIsEnglish();
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [activeIndex, setActiveIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);

  const results = useMemo(() => searchSite(docs, query, isEn ? "en" : "ar", 8), [docs, query, isEn]);
  const quick = isEn ? QUICK_EN : QUICK_AR;

  useEffect(() => {
    if (!isOpen) return;
    setActiveIndex(0);
    const timer = window.setTimeout(() => inputRef.current?.focus(), 40);
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      window.clearTimeout(timer);
      document.body.style.overflow = previous;
    };
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        close();
        return;
      }
      if (event.key === "ArrowDown") {
        event.preventDefault();
        setActiveIndex((i) => Math.min(i + 1, Math.max(results.length - 1, 0)));
      }
      if (event.key === "ArrowUp") {
        event.preventDefault();
        setActiveIndex((i) => Math.max(i - 1, 0));
      }
      if (event.key === "Enter") {
        const hit = results[activeIndex];
        if (hit) {
          event.preventDefault();
          close();
          router.push(hit.href);
        }
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [isOpen, results, activeIndex, close, router]);

  if (!isOpen) return null;

  const heading = query.trim()
    ? results.length > 0
      ? isEn
        ? `${results.length} results`
        : `${results.length} نتيجة`
      : isEn
        ? "No matches"
        : "لا توجد نتائج مطابقة"
    : isEn
      ? "Search the whole farm"
      : "ابحث في كل المزرعة";

  return (
    <div className="fixed inset-0 z-[70]" role="dialog" aria-modal="true" aria-label={isEn ? "Site search" : "البحث في الموقع"}>
      <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={close} aria-hidden="true" />
      <div
        ref={panelRef}
        className="absolute inset-x-0 top-0 mx-auto flex max-h-[92dvh] w-full max-w-2xl flex-col overflow-hidden rounded-b-3xl border-b border-border-hairline bg-canvas shadow-2xl sm:top-6 sm:rounded-3xl sm:border"
      >
        <div className="flex items-center gap-2 border-b border-border-hairline px-3 py-2.5 sm:px-4">
          <Search className="h-4 w-4 shrink-0 text-accent" />
          <input
            ref={inputRef}
            type="search"
            name="site_search"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setActiveIndex(0);
            }}
            // البحث بيتتبعت بعد ما المستخدم يهدى ٧٠٠ مللي — إرسال
            // كل حرف معناه طلب لكل ضغطة، والنص النص-مكتوب مالوش فايدة
            // في التقارير ("ز" و"زب" و"زبد" مش تلات عمليات بحث).
            onBlur={() => {
              const term = query.trim();
              if (term.length < 2) return;
              window.dispatchEvent(
                new CustomEvent("hf:search", { detail: { query: term, results: results.length } })
              );
            }}
            placeholder={isEn ? "Search cuts, boxes, butter, honey…" : "ابحث عن صنف أو باقة أو زبدة أو عسل…"}
            aria-label={isEn ? "Search the site" : "ابحث في الموقع"}
            className="h-10 min-w-0 flex-1 bg-transparent text-[15px] text-ink placeholder:text-ink-muted focus:outline-none"
          />
          {query.length > 0 && (
            <button
              type="button"
              onClick={() => {
                setQuery("");
                inputRef.current?.focus();
              }}
              aria-label={isEn ? "Clear search" : "مسح البحث"}
              className="grid h-8 w-8 shrink-0 place-items-center rounded-full text-ink-muted hover:bg-subtle hover:text-ink"
            >
              <X className="h-4 w-4" />
            </button>
          )}
          <button
            type="button"
            onClick={close}
            className="shrink-0 rounded-full border border-border-hairline px-3 py-1.5 text-[11px] font-bold text-ink-secondary hover:border-accent/60 hover:text-accent"
          >
            {isEn ? "Close" : "إغلاق"}
          </button>
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto px-2 pb-4 pt-3 sm:px-3">
          <p className="px-2 pb-2 text-[10.5px] font-bold uppercase tracking-[0.16em] text-ink-muted">
            {heading}
          </p>

          {query.trim().length === 0 && (
            <div className="flex flex-wrap gap-1.5 px-2 pb-2">
              {quick.map((word) => (
                <button
                  key={word}
                  type="button"
                  onClick={() => {
                    setQuery(word);
                    setActiveIndex(0);
                    inputRef.current?.focus();
                  }}
                  className="rounded-full border border-border-hairline bg-surface px-3 py-1.5 text-[11.5px] font-semibold text-ink-secondary transition-colors hover:border-accent/60 hover:text-accent"
                >
                  {word}
                </button>
              ))}
            </div>
          )}

          {query.trim().length > 0 && results.length === 0 && (
            <p className="px-2 py-6 text-center text-[13px] leading-relaxed text-ink-muted">
              {isEn
                ? "Nothing matched that. Try “steak”, “box”, “butter” or the phone number in the footer."
                : "مفيش نتيجة مطابقة. جرّب «ستيك» أو «باقة» أو «زبدة»، أو تواصل معنا عبر الرقم أسفل الصفحة."}
            </p>
          )}

          <ul className="space-y-1">
            {results.map((hit, index) => (
              <li key={hit.id}>
                <Link
                  href={hit.href}
                  onClick={close}
                  onMouseEnter={() => setActiveIndex(index)}
                  className={`flex items-center gap-2.5 rounded-xl px-2 py-2 transition-colors ${
                    index === activeIndex ? "bg-subtle" : "hover:bg-subtle/70"
                  }`}
                >
                  {hit.imagePath ? (
                    <img
                      src={resolveMediaSrc(hit.imagePath) ?? undefined}
                      alt=""
                      aria-hidden="true"
                      className="h-10 w-10 shrink-0 rounded-lg object-cover"
                      loading="lazy"
                    />
                  ) : (
                    <span className="grid h-10 w-10 shrink-0 place-items-center rounded-lg border border-border-hairline bg-surface text-accent">
                      <Search className="h-4 w-4" />
                    </span>
                  )}
                  <span className="min-w-0 flex-1">
                    <span className="flex items-center gap-1.5">
                      <span className="truncate text-[13.5px] font-bold text-ink">{hit.titleText}</span>
                      <span className="shrink-0 rounded bg-accent/12 px-1 py-px text-[9px] font-bold text-accent">
                        {KIND_LABEL[isEn ? "en" : "ar"][hit.kind]}
                      </span>
                    </span>
                    <span className="mt-0.5 block truncate text-[11px] text-ink-muted">{hit.subtitleText}</span>
                  </span>
                  {typeof hit.priceEgp === "number" && (
                    <span className="tabular-price shrink-0 text-[12px] font-bold text-ink">
                      {formatEGP(hit.priceEgp, isEn ? "en" : "ar")}
                    </span>
                  )}
                  <ArrowLeft className={`h-3.5 w-3.5 shrink-0 text-ink-muted ${isEn ? "rotate-180" : ""}`} />
                </Link>
              </li>
            ))}
          </ul>

          {query.trim().length > 0 && (
            <Link
              href={`${isEn ? "/en" : ""}/shop?q=${encodeURIComponent(query.trim())}`}
              onClick={close}
              className="mt-2 flex items-center justify-between rounded-xl border border-dashed border-border-hairline px-3 py-2.5 text-[12px] font-semibold text-ink-secondary transition-colors hover:border-accent/60 hover:text-accent"
            >
              <span>{isEn ? "See all results in the main menu" : "شوف كل النتائج في المنيو الرئيسي"}</span>
              <ArrowLeft className={`h-3.5 w-3.5 ${isEn ? "rotate-180" : ""}`} />
            </Link>
          )}
        </div>
      </div>
    </div>
  );
}
