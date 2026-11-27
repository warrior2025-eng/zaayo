// Plain (server + client) locale constants. Kept out of i18n.tsx because that file is "use client".
export const LOCALES = ["en", "hinglish", "hi"] as const;
export type Locale = (typeof LOCALES)[number];
export const LOCALE_COOKIE = "zaayo_lang";

export function isLocale(v: unknown): v is Locale {
  return typeof v === "string" && (LOCALES as readonly string[]).includes(v);
}

export function htmlLang(l: Locale) {
  return l === "hi" ? "hi" : l === "hinglish" ? "hi-Latn" : "en";
}
