import type { Metadata, Viewport } from "next";
import { Inter, Noto_Sans_Devanagari } from "next/font/google";
import { cookies } from "next/headers";
import "./globals.css";
import Footer from "@/components/Footer";
import Navbar from "@/components/Navbar";
import { I18nProvider } from "@/lib/i18n";
import { LOCALE_COOKIE, htmlLang, isLocale } from "@/lib/locale";

// One UI font (Inter). Devanagari glyphs fall back to Noto Sans Devanagari so Hindi renders cleanly.
const inter = Inter({ subsets: ["latin"], variable: "--font-inter", display: "swap" });
const deva = Noto_Sans_Devanagari({ subsets: ["devanagari"], weight: ["400", "500", "600", "700"], variable: "--font-deva", display: "swap" });

export const metadata: Metadata = {
  title: "Zaayo · Surplus food, less waste",
  description: "Buy surplus food from bakeries, sweet shops and canteens at a discount. Demo app by Team StackVolt (sample data, mock payment).",
};

export const viewport: Viewport = { width: "device-width", initialScale: 1, themeColor: "#ffffff" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  const saved = cookies().get(LOCALE_COOKIE)?.value;
  const locale = isLocale(saved) ? saved : "en";
  return (
    <html lang={htmlLang(locale)} className={`${inter.variable} ${deva.variable}`}>
      <body className="flex min-h-screen flex-col">
        <I18nProvider initialLocale={locale}>
          <Navbar />
          <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6">{children}</main>
          <Footer />
        </I18nProvider>
      </body>
    </html>
  );
}
