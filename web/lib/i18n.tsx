"use client";
// Small i18n layer: English (default), Hinglish, Hindi.
// The choice is saved in a cookie (so the server renders the right language, no flicker) and in localStorage.
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import en from "@/messages/en";
import hi from "@/messages/hi";
import hinglish from "@/messages/hinglish";
import type { Messages } from "@/messages/en";
import { ApiError } from "./api";

import { LOCALE_COOKIE, htmlLang, isLocale, type Locale } from "./locale";

export { LOCALES, LOCALE_COOKIE, isLocale, type Locale } from "./locale";

const DICTS: Record<Locale, Messages> = { en, hinglish, hi };

type Params = Record<string, string | number>;
type TFn = (key: string, params?: Params) => string;

function lookup(dict: unknown, key: string): unknown {
  return key.split(".").reduce<unknown>((o, k) => (o && typeof o === "object" ? (o as Record<string, unknown>)[k] : undefined), dict);
}

function fill(s: string, params?: Params) {
  return params ? s.replace(/\{(\w+)\}/g, (m, k) => (k in params ? String(params[k]) : m)) : s;
}

type Ctx = { locale: Locale; setLocale: (l: Locale) => void; t: TFn; has: (key: string) => boolean };
const I18nContext = createContext<Ctx | null>(null);

export function I18nProvider({ initialLocale, children }: { initialLocale: Locale; children: React.ReactNode }) {
  const [locale, setLocaleState] = useState<Locale>(initialLocale);

  // Cookie na ho par localStorage me ho (purana browser) to wahan se lo
  useEffect(() => {
    const saved = localStorage.getItem(LOCALE_COOKIE);
    if (isLocale(saved) && saved !== initialLocale) setLocaleState(saved);
  }, [initialLocale]);

  useEffect(() => {
    document.documentElement.lang = htmlLang(locale);
  }, [locale]);

  const setLocale = useCallback((l: Locale) => {
    setLocaleState(l);
    localStorage.setItem(LOCALE_COOKIE, l);
    document.cookie = `${LOCALE_COOKIE}=${l}; path=/; max-age=31536000; samesite=lax`;
  }, []);

  const value = useMemo<Ctx>(() => {
    const dict = DICTS[locale];
    const t: TFn = (key, params) => {
      const v = lookup(dict, key) ?? lookup(en, key); // missing -> English fallback
      return typeof v === "string" ? fill(v, params) : key;
    };
    const has = (key: string) => typeof lookup(dict, key) === "string";
    return { locale, setLocale, t, has };
  }, [locale, setLocale]);

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

export function useI18n(): Ctx {
  const ctx = useContext(I18nContext);
  if (!ctx) throw new Error("useI18n must be used inside I18nProvider");
  return ctx;
}

/** Translate any thrown error: API error codes -> errors.<code>, network -> errors.network */
export function useErrorText() {
  const { t, has } = useI18n();
  return useCallback(
    (e: unknown): string => {
      if (e instanceof ApiError) {
        if (e.code && has(`errors.${e.code}`)) return t(`errors.${e.code}`, e.params);
        if (e.status === 0) return t("errors.network");
        return t("errors.generic", { status: e.status });
      }
      return t("errors.generic", { status: "?" });
    },
    [t, has],
  );
}
