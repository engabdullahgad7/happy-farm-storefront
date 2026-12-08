"use client";

import { Moon, Sun } from "lucide-react";
import { useTheme } from "@/components/providers/ThemeProvider";
import { useIsEnglish } from "@/lib/i18n";

export function ThemeToggle({ hideLabel = false }: { hideLabel?: boolean } = {}) {
  const { theme, toggleTheme } = useTheme();
  const isEn = useIsEnglish();
  const isDark = theme === "dark";

  return (
    <button
      type="button"
      onClick={toggleTheme}
      aria-label={
        isDark
          ? isEn
            ? "Switch to light mode"
            : "التبديل إلى الوضع الفاتح"
          : isEn
            ? "Switch to dark mode"
            : "التبديل إلى الوضع الداكن"
      }
      className={`inline-flex min-h-[38px] items-center gap-2 rounded-full border border-border-hairline bg-surface text-xs font-medium text-ink transition-colors hover:border-ink/40 ${
        hideLabel ? "justify-center px-3" : "px-3.5"
      }`}
    >
      {isDark ? (
        <>
          <Sun className="h-3.5 w-3.5 text-accent" />
          {!hideLabel && <span>{isEn ? "Light" : "فاتح"}</span>}
        </>
      ) : (
        <>
          <Moon className="h-3.5 w-3.5 text-ink-secondary" />
          {!hideLabel && <span>{isEn ? "Dark" : "داكن"}</span>}
        </>
      )}
    </button>
  );
}
