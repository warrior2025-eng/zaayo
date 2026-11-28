"use client";
// Shows the 3 price steps (30% → 50% → 70% off) and where the bag is right now.
import { useI18n } from "@/lib/i18n";
import type { Bag } from "@/lib/types";

const STEPS = [30, 50, 70];

export default function PriceTimeline({ bag, now }: { bag: Bag; now: number }) {
  const { t } = useI18n();
  const start = new Date(bag.pickup_start).getTime();
  const end = new Date(bag.pickup_end).getTime();
  const progress = Math.min(1, Math.max(0, (now - start) / (end - start))); // 0..1 through the pickup window
  const started = now >= start;
  return (
    <div aria-label={t("timeline.label")}>
      <div className="relative flex gap-1">
        {STEPS.map((pct, i) => {
          const active = started && bag.window === i;
          const past = started && i < bag.window;
          return (
            <div key={pct} className="flex-1">
              <div className={`h-1.5 rounded-full ${active ? "bg-accent" : past ? "bg-orange-200" : "bg-stone-200"}`} />
              <p className={`mt-1 text-[10px] font-medium tabular-nums ${active ? "text-orange-700" : "text-stone-400"}`}>
                {t("bag.off", { n: pct })}
                {active && ` · ${t("timeline.now")}`}
              </p>
            </div>
          );
        })}
        {started && progress < 1 && (
          <span className="absolute -top-[3px] h-3 w-0.5 rounded bg-stone-900" style={{ left: `calc(${progress * 100}% - 1px)` }} aria-hidden />
        )}
      </div>
    </div>
  );
}
