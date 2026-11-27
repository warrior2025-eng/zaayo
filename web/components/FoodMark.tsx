"use client";
// Standard Indian food marks drawn as SVG:
// veg = green square + green dot, non-veg = brown square + brown triangle.
// Jain food is vegetarian (green mark); egg uses an amber square + dot.
import { useI18n } from "@/lib/i18n";

const COLORS: Record<string, string> = { veg: "#15803d", jain: "#15803d", egg: "#d97706", nonveg: "#7c2d12" };

export function FoodIcon({ type, size = 14 }: { type: string; size?: number }) {
  const c = COLORS[type] || COLORS.veg;
  return (
    <svg width={size} height={size} viewBox="0 0 16 16" aria-hidden className="shrink-0">
      <rect x="1" y="1" width="14" height="14" rx="2" fill="#fff" stroke={c} strokeWidth="1.6" />
      {type === "nonveg" ? <path d="M8 4.2 11.6 11H4.4z" fill={c} /> : <circle cx="8" cy="8" r="3.4" fill={c} />}
    </svg>
  );
}

export default function FoodMark({ type, withLabel = true, size = 14 }: { type: string; withLabel?: boolean; size?: number }) {
  const { t } = useI18n();
  const label = t(`food.${type}`);
  return (
    <span className="inline-flex items-center gap-1.5 text-xs font-medium text-stone-700" title={label}>
      <FoodIcon type={type} size={size} />
      {withLabel ? label : <span className="sr-only">{label}</span>}
    </span>
  );
}
