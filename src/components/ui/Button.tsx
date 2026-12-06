import React from "react";
import Link from "next/link";

type ButtonVariant = "primary" | "outline" | "ghost";
type ButtonSize = "sm" | "md" | "lg";

interface BaseProps {
  variant?: ButtonVariant;
  size?: ButtonSize;
  className?: string;
  children: React.ReactNode;
}

type AnchorProps = BaseProps &
  React.AnchorHTMLAttributes<HTMLAnchorElement> & {
    href: string;
  };

type NativeButtonProps = BaseProps &
  React.ButtonHTMLAttributes<HTMLButtonElement> & {
    href?: undefined;
  };

export type ButtonProps = AnchorProps | NativeButtonProps;

const VARIANT_STYLES: Record<ButtonVariant, string> = {
  primary: "btn-champagne border border-transparent font-bold",
  outline:
    "bg-surface/90 text-ink border border-border-hairline hover:border-accent/60 hover:bg-surface",
  ghost:
    "bg-transparent text-ink-secondary hover:text-ink border border-transparent",
};

const SIZE_STYLES: Record<ButtonSize, string> = {
  sm: "min-h-[38px] px-4 text-xs font-semibold",
  md: "min-h-[44px] px-6 text-sm font-semibold",
  lg: "min-h-[48px] px-7 text-sm font-semibold",
};

export function Button({
  variant = "primary",
  size = "md",
  className = "",
  children,
  ...rest
}: ButtonProps) {
  const classes = [
    "inline-flex items-center justify-center gap-2 rounded-xl transition-all duration-200 whitespace-nowrap select-none cursor-pointer",
    VARIANT_STYLES[variant],
    SIZE_STYLES[size],
    className,
  ].join(" ");

  if ("href" in rest && rest.href) {
    const { href, ...anchorRest } = rest;
    const isExternal = href.startsWith("http") || href.startsWith("tel:");
    if (isExternal) {
      return (
        <a href={href} className={classes} {...anchorRest}>
          {children}
        </a>
      );
    }
    return (
      <Link href={href} className={classes} {...anchorRest}>
        {children}
      </Link>
    );
  }

  return (
    <button
      className={classes}
      {...(rest as React.ButtonHTMLAttributes<HTMLButtonElement>)}
    >
      {children}
    </button>
  );
}
