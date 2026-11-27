import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./app/**/*.{ts,tsx}", "./components/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        // Zaayo brand: green #16a34a + orange #f97316 (Tailwind green-600 / orange-500)
        brand: { DEFAULT: "#16a34a", dark: "#166534", light: "#dcfce7" },
        accent: { DEFAULT: "#f97316", light: "#ffedd5" },
      },
      keyframes: {
        ticker: { "0%": { transform: "translateX(0)" }, "100%": { transform: "translateX(-50%)" } },
      },
      animation: { ticker: "ticker 40s linear infinite" },
    },
  },
  plugins: [],
};
export default config;
