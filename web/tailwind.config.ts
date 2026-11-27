import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./app/**/*.{ts,tsx}", "./components/**/*.{ts,tsx}", "./lib/**/*.{ts,tsx}"],
  theme: {
    extend: {
      fontFamily: {
        // Inter for Latin text, Noto Sans Devanagari only for Hindi glyphs
        sans: ["var(--font-inter)", "var(--font-deva)", "ui-sans-serif", "system-ui", "sans-serif"],
      },
      colors: {
        // Brand: green #16a34a primary, orange #f97316 accent
        brand: { DEFAULT: "#16a34a", dark: "#15803d", light: "#f0fdf4" },
        accent: { DEFAULT: "#f97316", light: "#fff7ed" },
      },
      keyframes: {
        ticker: { "0%": { transform: "translateX(0)" }, "100%": { transform: "translateX(-50%)" } },
      },
      animation: { ticker: "ticker 45s linear infinite" },
    },
  },
  plugins: [],
};
export default config;
