"use client";

import { useEffect, useState } from "react";
import { Clock } from "lucide-react";
import { useIsEnglish } from "@/lib/i18n";

interface CairoCutoffBadgeProps {
  compact?: boolean;
  className?: string;
}

interface CutoffState {
  isSameDayOpen: boolean;
  labelAr: string;
}

const SAME_DAY_CUTOFF_HOUR = 16; // 4:00 PM Cairo time

function computeCairoCutoff(isEn: boolean): CutoffState {
  const now = new Date();
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Africa/Cairo",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).formatToParts(now);

  const hour = Number(parts.find((p) => p.type === "hour")?.value ?? 12);
  const minute = Number(parts.find((p) => p.type === "minute")?.value ?? 0);

  if (hour < SAME_DAY_CUTOFF_HOUR) {
    const remainingMin = (SAME_DAY_CUTOFF_HOUR - hour) * 60 - minute;
    const h = Math.floor(remainingMin / 60);
    const m = remainingMin % 60;
    const timeText = isEn
      ? h > 0 && m > 0
        ? `${h} hr ${m} min`
        : h > 0
          ? `${h} hr`
          : `${m} min`
      : h > 0 && m > 0
        ? `${h} ساعة و${m} دقيقة`
        : h > 0
          ? `${h} ساعة`
          : `${m} دقيقة`;
    return {
      isSameDayOpen: true,
      labelAr: isEn
        ? `Order within ${timeText} for today's chilled evening delivery`
        : `اطلب خلال ${timeText} ليصلك ذبح اليوم مبرداً مساءً`,
    };
  }

  return {
    isSameDayOpen: false,
    labelAr: isEn
      ? "Booking is open now for tomorrow's fresh morning slaughter batch (chilled delivery)"
      : "الحجز مفتوح الآن لدفعة ذبح الغد الصباحية الطازجة (توصيل مبرد)",
  };
}

export function CairoCutoffBadge({
  compact = false,
  className = "",
}: CairoCutoffBadgeProps) {
  const isEn = useIsEnglish();
  const [state, setState] = useState<CutoffState | null>(null);

  useEffect(() => {
    setState(computeCairoCutoff(isEn));
    const id = window.setInterval(
      () => setState(computeCairoCutoff(isEn)),
      60000
    );
    return () => window.clearInterval(id);
  }, [isEn]);

  if (!state) return null;

  return (
    <div
      className={`inline-flex items-center gap-2 rounded-xl border border-oxblood/25 bg-oxblood/[0.06] text-ink ${
        compact ? "px-3 py-1.5 text-[11px]" : "px-3.5 py-2.5 text-xs"
      } ${className}`}
    >
      <span className="relative flex h-2 w-2 shrink-0">
        <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-oxblood opacity-70" />
        <span className="relative inline-flex h-2 w-2 rounded-full bg-oxblood" />
      </span>
      <Clock className="h-3.5 w-3.5 shrink-0 text-oxblood" />
      <span className="font-medium leading-snug">{state.labelAr}</span>
    </div>
  );
}
