"use client";
import { Clock, MapPin, Package, TrendingDown } from "lucide-react";
import Link from "next/link";
import { fmtTime, rupee } from "@/lib/format";
import { useI18n } from "@/lib/i18n";
import type { Bag } from "@/lib/types";
import FoodMark from "./FoodMark";
import TrustBadge from "./TrustBadge";
import { Badge } from "./ui";

export default function BagCard({ bag, active, onHover }: { bag: Bag; active?: boolean; onHover?: (id: number | null) => void }) {
  const { t } = useI18n();
  const low = bag.qty_left <= 2;
  return (
    <Link
      href={`/bag/${bag.id}`}
      data-testid="bag-card"
      onMouseEnter={() => onHover?.(bag.id)}
      onMouseLeave={() => onHover?.(null)}
      className={`block rounded-2xl border bg-white p-4 transition hover:border-stone-300 hover:shadow-md ${active ? "border-brand ring-1 ring-brand" : "border-stone-200"}`}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="truncate text-xs font-medium text-stone-500">{bag.shop.name}</p>
          <h3 className="mt-0.5 font-semibold leading-snug text-stone-900" data-testid="bag-title">
            {bag.title}
          </h3>
        </div>
        <Badge tone="orange" className="shrink-0 !text-sm !font-semibold">
          {t("bag.off", { n: bag.effective_off })}
        </Badge>
      </div>

      <div className="mt-2 flex flex-wrap items-center gap-2">
        <FoodMark type={bag.food_type} />
        <TrustBadge score={bag.shop.trust_score} isNew={bag.shop.trust_new} />
        <span className="text-[11px] text-stone-400">{t("bag.fssai", { no: bag.shop.fssai_no })}</span>
      </div>

      <div className="mt-3 flex flex-wrap items-end justify-between gap-2">
        <div>
          <span className="text-2xl font-bold tracking-tight text-brand-dark tabular-nums">{rupee(bag.current_price)}</span>
          <span className="ml-2 text-sm text-stone-400 line-through">{rupee(bag.original_value)}</span>
          <p className="mt-0.5 flex items-center gap-1 text-xs font-medium text-orange-700">
            <TrendingDown className="h-3.5 w-3.5" aria-hidden />
            {bag.next_drop_at
              ? t("bag.nextDrop", { time: fmtTime(bag.next_drop_at), price: rupee(bag.next_price) })
              : bag.at_min_price
                ? t("bag.atMin")
                : t("bag.finalPrice")}
          </p>
        </div>
        <p className={`text-sm font-medium ${low ? "text-red-600" : "text-stone-700"}`}>
          {low ? t("bag.leftLow", { n: bag.qty_left }) : t("bag.left", { n: bag.qty_left })}
        </p>
      </div>

      <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 border-t border-stone-100 pt-3 text-xs text-stone-500">
        <span className="inline-flex items-center gap-1">
          <Clock className="h-3.5 w-3.5" aria-hidden />
          {t("bag.pickup", { start: fmtTime(bag.pickup_start), end: fmtTime(bag.pickup_end) })}
          {!bag.started && <span className="font-medium text-sky-700">· {t("bag.startsSoon")}</span>}
        </span>
        <span className="inline-flex items-center gap-1">
          <Package className="h-3.5 w-3.5" aria-hidden />
          {t("bag.packed", { time: fmtTime(bag.packed_at) })}
        </span>
        {bag.distance_km !== undefined && (
          <span className="inline-flex items-center gap-1" data-testid="bag-distance">
            <MapPin className="h-3.5 w-3.5" aria-hidden />
            {t("common.km", { n: bag.distance_km.toFixed(1) })}
          </span>
        )}
      </div>
    </Link>
  );
}
