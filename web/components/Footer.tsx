"use client";
import Link from "next/link";
import { useI18n } from "@/lib/i18n";
import { LogoMark } from "./Logo";

export default function Footer() {
  const { t } = useI18n();
  return (
    <footer className="mt-16 border-t border-stone-200 bg-white">
      <div className="mx-auto flex max-w-6xl flex-col items-center gap-2 px-4 py-6 text-center text-xs text-stone-500">
        <div className="flex items-center gap-2">
          <LogoMark size={18} />
          <span className="font-medium text-stone-700">{t("brand.tagline")}</span>
        </div>
        <p className="font-semibold text-orange-700" data-testid="footer-demo">
          {t("footer.demo")}
        </p>
        <p className="max-w-2xl">{t("footer.credits")}</p>
        <p className="max-w-2xl">{t("footer.photos")}</p>
        <Link href="/point" className="font-medium text-stone-600 underline-offset-2 hover:underline" data-testid="footer-points">
          {t("footer.points")}
        </Link>
      </div>
    </footer>
  );
}
