"use client";
import { Languages, LogIn, LogOut } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { clearSession, useSession } from "@/lib/auth";
import { LOCALES, isLocale, useI18n } from "@/lib/i18n";
import Logo from "./Logo";
import { buttonClass } from "./ui";

export function LanguageSwitcher() {
  const { locale, setLocale, t } = useI18n();
  return (
    <label className="relative inline-flex h-9 items-center rounded-xl border border-stone-300 bg-white pl-2.5 pr-1 text-sm text-stone-700 hover:bg-stone-50">
      <Languages className="h-4 w-4 text-stone-500" aria-hidden />
      <span className="sr-only">{t("lang.label")}</span>
      <select
        data-testid="lang-switcher"
        value={locale}
        onChange={(e) => isLocale(e.target.value) && setLocale(e.target.value)}
        className="h-full cursor-pointer appearance-none bg-transparent pl-1.5 pr-1 font-medium focus:outline-none"
      >
        {LOCALES.map((l) => (
          <option key={l} value={l}>
            {t(`lang.${l}`)}
          </option>
        ))}
      </select>
    </label>
  );
}

export default function Navbar() {
  const [session] = useSession();
  const { t } = useI18n();
  const path = usePathname();

  const links =
    session?.role === "shop"
      ? [
          { href: "/shop", label: t("nav.dashboard") },
          { href: "/shop/new-bag", label: t("nav.newBag") },
          { href: "/shop/verify", label: t("nav.verify") },
          { href: "/shop/zaayo-sense", label: t("nav.sense") },
          { href: "/shop/donations", label: t("nav.donations") },
        ]
      : session?.role === "point"
      ? [{ href: "/point", label: t("nav.pointDesk") }]
      : [
          { href: "/", label: t("nav.bags") },
          { href: "/orders", label: t("nav.orders") },
          ...(session ? [] : [{ href: "/login?role=shop", label: t("nav.forShops") }]),
        ];
  const isActive = (href: string) => (href.includes("?") ? false : href === "/" || href === "/shop" ? path === href : path.startsWith(href));

  return (
    <header className="sticky top-0 z-[1000] border-b border-stone-200 bg-white/90 backdrop-blur">
      <div className="mx-auto flex h-14 max-w-6xl items-center gap-3 px-4">
        <Link href={session?.role === "shop" ? "/shop" : session?.role === "point" ? "/point" : "/"} aria-label="Zaayo" className="shrink-0">
          <Logo />
        </Link>
        <nav className="ml-4 hidden items-center gap-1 lg:flex" aria-label={t("nav.menu")}>
          {links.map((l) => (
            <Link
              key={l.href}
              href={l.href}
              className={`rounded-lg px-3 py-2 text-sm font-medium ${isActive(l.href) ? "bg-green-50 text-brand-dark" : "text-stone-600 hover:bg-stone-100 hover:text-stone-900"}`}
            >
              {l.label}
            </Link>
          ))}
        </nav>
        <div className="ml-auto flex items-center gap-2">
          <LanguageSwitcher />
          {session ? (
            <button
              data-testid="logout"
              className={buttonClass("secondary", "sm")}
              onClick={() => {
                // Full reload: avoids a race with shop-page guards that would redirect to /login
                clearSession();
                window.location.assign("/");
              }}
            >
              <LogOut className="h-4 w-4" aria-hidden />
              <span className="hidden sm:inline">{t("common.logout")}</span>
            </button>
          ) : (
            <Link href="/login" className={buttonClass("primary", "sm")}>
              <LogIn className="h-4 w-4" aria-hidden />
              <span className="hidden sm:inline">{t("common.login")}</span>
            </Link>
          )}
        </div>
      </div>
      {/* Mobile: links in a scrollable row */}
      <nav className="mx-auto flex max-w-6xl gap-1 overflow-x-auto px-3 pb-2 lg:hidden" aria-label={t("nav.menu")}>
        {links.map((l) => (
          <Link
            key={l.href}
            href={l.href}
            className={`whitespace-nowrap rounded-lg px-3 py-1.5 text-sm font-medium ${isActive(l.href) ? "bg-green-50 text-brand-dark" : "text-stone-600"}`}
          >
            {l.label}
          </Link>
        ))}
      </nav>
    </header>
  );
}
