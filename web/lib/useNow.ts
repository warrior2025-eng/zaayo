"use client";
// Current time that re-renders every `ms` (for live countdowns).
import { useEffect, useState } from "react";

export function useNow(ms = 30000) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), ms);
    return () => clearInterval(id);
  }, [ms]);
  return now;
}

/** ms -> "12 min" / "1 h 20 min" using the translation keys time.min / time.hm */
export function formatDuration(ms: number, t: (k: string, p?: Record<string, string | number>) => string) {
  const mins = Math.max(1, Math.round(ms / 60000));
  if (mins < 60) return t("time.min", { n: mins });
  return t("time.hm", { h: Math.floor(mins / 60), m: mins % 60 });
}
