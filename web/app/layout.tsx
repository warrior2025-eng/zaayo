import type { Metadata, Viewport } from "next";
import "./globals.css";
import Footer from "@/components/Footer";
import Header from "@/components/Header";

export const metadata: Metadata = {
  title: "Zaayo · Kuch bhi zaaya nahi",
  description: "Bakery, mithai aur canteen ka bacha khana sasta khareedo. Demo app by Team StackVolt.",
};

export const viewport: Viewport = { width: "device-width", initialScale: 1, themeColor: "#16a34a" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className="flex min-h-screen flex-col">
        <Header />
        <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-5">{children}</main>
        <Footer />
      </body>
    </html>
  );
}
