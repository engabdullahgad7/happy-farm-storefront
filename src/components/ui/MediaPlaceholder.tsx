import { resolveMediaSrc } from "@/lib/media";

interface MediaPlaceholderProps {
  /** Aspect ratio class e.g. aspect-[16/10] or aspect-[4/3] */
  aspectClass?: string;
  labelAr: string;
  fileHint: string;
  className?: string;
  priority?: boolean;
}

/**
 * Progressive authentic-photography frame with Apple Liquid-Glass polish.
 */
export function MediaPlaceholder({
  aspectClass = "aspect-[16/10]",
  labelAr,
  fileHint,
  className = "",
  priority = false,
}: MediaPlaceholderProps) {
  const resolvedSrc = resolveMediaSrc(fileHint);

  if (resolvedSrc) {
    return (
      <div
        className={[
          "relative w-full overflow-hidden rounded-[24px] border border-border-hairline bg-[#171310] shadow-[0_14px_34px_-12px_rgba(15,12,9,0.22)]",
          aspectClass,
          className,
        ].join(" ")}
      >
        <img
          src={resolvedSrc}
          alt={labelAr}
          loading={priority ? "eager" : "lazy"}
          decoding="async"
          className="h-full w-full object-cover transition-transform duration-500 hover:scale-[1.02]"
        />
        <div className="pointer-events-none absolute inset-0 rounded-[24px] ring-1 ring-inset ring-white/15" />
      </div>
    );
  }

  return (
    <div
      className={[
        "relative flex w-full flex-col items-center justify-center overflow-hidden rounded-[24px] border border-white/10 bg-gradient-to-br from-[#231d19] via-[#191512] to-[#120f0d] px-6 py-8 text-center",
        aspectClass,
        className,
      ].join(" ")}
    >
      <img
        src="/images/brand/happy-farm-logo-dark.png"
        alt=""
        aria-hidden="true"
        className="mb-3 h-10 w-auto opacity-50"
      />
      <p className="max-w-xs text-sm font-semibold leading-snug text-[#F5EFE6]">
        {labelAr}
      </p>
      <p className="mt-1.5 text-[11px] font-medium text-[#C9A65C]/80">
        تجهيز جزارة المزرعة — تصوير حي قريباً
      </p>
    </div>
  );
}
