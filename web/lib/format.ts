// Chhote formatting helpers. Saare time India time (IST) me dikhaate hain.

export function fmtTime(iso?: string | null): string {
  if (!iso) return "—";
  return new Date(iso).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit", timeZone: "Asia/Kolkata" });
}

export function fmtDate(iso?: string | null): string {
  if (!iso) return "—";
  return new Date(iso).toLocaleDateString("en-IN", { day: "numeric", month: "short", timeZone: "Asia/Kolkata" });
}

export function rupee(n?: number | null): string {
  return "₹" + Math.round(n || 0).toLocaleString("en-IN");
}

export function minutesFromNow(iso?: string | null): number | null {
  if (!iso) return null;
  return Math.round((new Date(iso).getTime() - Date.now()) / 60000);
}

/** "IST HH:MM" + aaj ki date -> ISO string with +05:30 */
export function istTimeToIso(hhmm: string, dayOffset = 0): string {
  const now = new Date(Date.now() + 5.5 * 3600 * 1000 + dayOffset * 86400000); // IST "wall clock"
  const ymd = now.toISOString().slice(0, 10);
  return `${ymd}T${hhmm}:00+05:30`;
}

export const FOOD_TYPES: Record<string, { label: string; color: string }> = {
  veg: { label: "Veg", color: "#16a34a" },
  jain: { label: "Jain", color: "#0d9488" },
  egg: { label: "Egg", color: "#d97706" },
  nonveg: { label: "Non-veg", color: "#b91c1c" },
};
