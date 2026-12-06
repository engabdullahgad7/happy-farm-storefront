import type { Config } from "tailwindcss";

const config: Config = {
  darkMode: "class",
  content: [
    "./src/pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        canvas: "rgb(var(--bg-canvas-rgb) / <alpha-value>)",
        surface: "rgb(var(--bg-surface-rgb) / <alpha-value>)",
        subtle: "rgb(var(--bg-subtle-rgb) / <alpha-value>)",
        ink: "rgb(var(--ink-primary-rgb) / <alpha-value>)",
        "ink-secondary": "rgb(var(--ink-secondary-rgb) / <alpha-value>)",
        "ink-muted": "rgb(var(--ink-muted-rgb) / <alpha-value>)",
        accent: "rgb(var(--accent-primary-rgb) / <alpha-value>)",
        "accent-foreground": "rgb(var(--accent-foreground-rgb) / <alpha-value>)",
        oxblood: "rgb(var(--brand-oxblood-rgb) / <alpha-value>)",
        "border-hairline": "var(--border-hairline)",
      },
      fontFamily: {
        sans: ["var(--font-sans-ar)", "system-ui", "sans-serif"],
        serif: ["var(--font-serif-ar)", "Georgia", "serif"],
      },
      borderRadius: {
        card: "1.25rem",
      },
    },
  },
  plugins: [],
};

export default config;
