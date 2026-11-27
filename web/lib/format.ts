// Formatting helpers. Times are always shown in India time (IST).

export function fmtTime(iso?: string | null): string {
  if (!iso) return "—";
  return new Date(iso).toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit", hour12: true, timeZone: "Asia/Kolkata" });
}

/** 24h "HH:MM" in IST, for <input type="time"> */
export function hhmm(iso?: string | null): string {
  if (!iso) return "";
  return new Date(iso).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit", hour12: false, timeZone: "Asia/Kolkata" });
}

export function fmtDate(iso: string | null | undefined, locale: string): string {
  if (!iso) return "—";
  return new Date(iso).toLocaleDateString(locale === "hi" ? "hi-IN" : "en-IN", { day: "numeric", month: "short", timeZone: "Asia/Kolkata" });
}

export function rupee(n?: number | null): string {
  return "₹" + Math.round(n || 0).toLocaleString("en-IN");
}

/** "HH:MM" (IST) on today's IST date (+dayOffset) -> ISO string with +05:30 */
export function istTimeToIso(time: string, dayOffset = 0): string {
  const istNow = new Date(Date.now() + 5.5 * 3600 * 1000 + dayOffset * 86400000); // IST wall clock
  return `${istNow.toISOString().slice(0, 10)}T${time}:00+05:30`;
}

export const FOOD_TYPE_KEYS = ["veg", "jain", "egg", "nonveg"] as const;
export type FoodType = (typeof FOOD_TYPE_KEYS)[number];
