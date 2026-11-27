"use client";
// Chhote reusable UI tukde
import { FOOD_TYPES } from "@/lib/format";

/** FSSAI jaisa square-dot food mark + label */
export function FoodDot({ type, withLabel = true }: { type: string; withLabel?: boolean }) {
  const ft = FOOD_TYPES[type] || FOOD_TYPES.veg;
  return (
    <span className="inline-flex items-center gap-1.5 text-xs font-medium text-stone-700">
      <span
        className="inline-flex h-3.5 w-3.5 items-center justify-center rounded-[3px] border-2"
        style={{ borderColor: ft.color }}
        aria-hidden
      >
        <span className="h-1.5 w-1.5 rounded-full" style={{ background: ft.color }} />
      </span>
      {withLabel && ft.label}
    </span>
  );
}

export function TrustBadge({ score, isNew }: { score: number; isNew: boolean }) {
  if (isNew) {
    return (
      <span className="rounded-full bg-sky-50 px-2 py-0.5 text-xs font-semibold text-sky-700" title="Nayi shop, abhi ratings nahi">
        New · Trust {Math.round(score)}
      </span>
    );
  }
  const tone = score >= 85 ? "bg-brand-light text-brand-dark" : score >= 70 ? "bg-amber-50 text-amber-700" : "bg-red-50 text-red-700";
  return (
    <span className={`rounded-full px-2 py-0.5 text-xs font-semibold ${tone}`} title="70% rating + 30% on-time">
      ★ Trust {Math.round(score)}
    </span>
  );
}

export function Loading({ text = "Load ho raha hai…" }: { text?: string }) {
  return (
    <div className="card animate-pulse text-center text-sm text-stone-500">
      {text}
      <p className="mt-1 text-xs">Free server so raha ho to pehli baar ~1 minute lag sakta hai.</p>
    </div>
  );
}

export function ErrorBox({ error, onRetry }: { error: string; onRetry?: () => void }) {
  return (
    <div className="rounded-2xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
      ⚠️ {error}
      {onRetry && (
        <button onClick={onRetry} className="ml-3 font-semibold underline">
          Dobara try karo
        </button>
      )}
    </div>
  );
}

export function DemoTag({ children = "DEMO" }: { children?: React.ReactNode }) {
  return <span className="rounded bg-accent-light px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wide text-orange-700">{children}</span>;
}
