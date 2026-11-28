"use client";
import { BadgeCheck, Bike, Clock, EyeOff, MapPin, Package, Timer } from "lucide-react";
import Link from "next/link";
import { fmtTime, rupee } from "@/lib/format";
import { useI18n } from "@/lib/i18n";
import { shopArea, shopTitle } from "@/lib/shop";
import type { Bag } from "@/lib/types";
import { formatDuration } from "@/lib/useNow";
import FoodMark from "./FoodMark";
import PriceTimeline from "./PriceTimeline";
import ShopTypeIcon from "./ShopTypeIcon";
import TrustBadge from "./TrustBadge";
import { Badge } from "./ui";

/** One line that changes every minute: next drop / starts in / ends in */
export function useCountdownText(bag: Bag, now: number) {
  const { t } = useI18n();
  const start = new Date(bag.pickup_start).getTime();
  const end = new Date(bag.pickup_end).getTime();
  if (now >= end) return t("countdown.ended");
  if (now < start) return t("countdown.startsIn", { t: formatDuration(start - now, t) });
  if (bag.next_drop_at) return t("countdown.dropIn", { t: formatDuration(new Date(bag.next_drop_at).getTime() - now, t) });
  return t("countdown.endsIn", { t: formatDuration(end - now, t) });
}

type Props = { bag: Bag; now: number; active?: boolean; onHover?: (id: number | null) => void; compact?: boolean };

export default function BagCard({ bag, now, active, onHover, compact }: Props) {
  const { t } = useI18n();
  const countdown = useCountdownText(bag, now);
  const low = bag.qty_left <= 2;

  if (compact) {
    return (
      <Link
        href={`/bag/${bag.id}`}
        data-testid="featured-card"
        className="flex w-64 shrink-0 snap-start flex-col rounded-2xl border border-stone-200 bg-white p-4 transition hover:border-stone-300 hover:shadow-md"
      >
        <div className="flex items-center gap-2 text-xs text-stone-500">
          <ShopTypeIcon type={bag.shop.type} className="h-4 w-4" />
          <span className="truncate">{shopTitle(bag.shop, t)}</span>
        </div>
        <p className="mt-1 line-clamp-1 font-semibold text-stone-900">{bag.title}</p>
        <div className="mt-2 flex items-baseline gap-2">
          <span className="text-xl font-bold text-brand-dark tabular-nums">{rupee(bag.current_price)}</span>
          <span className="text-xs text-stone-400 line-through">{rupee(bag.original_value)}</span>
          <Badge tone="orange" className="ml-auto">
            {t("bag.off", { n: bag.effective_off })}
          </Badge>
        </div>
        <p className="mt-2 flex items-center gap-1 text-xs font-medium text-orange-700">
          <Timer className="h-3.5 w-3.5" aria-hidden />
          {t("countdown.endsIn", { t: formatDuration(new Date(bag.pickup_end).getTime() - now, t) })}
        </p>
      </Link>
    );
  }

  return (
    <Link
      href={`/bag/${bag.id}`}
      data-testid="bag-card"
      id={`bag-${bag.id}`}
      onMouseEnter={() => onHover?.(bag.id)}
      onMouseLeave={() => onHover?.(null)}
      className={`flex flex-col overflow-hidden rounded-2xl border bg-white transition hover:border-stone-300 hover:shadow-md ${active ? "border-brand ring-1 ring-brand" : "border-stone-200"}`}
    >
      {/* Shop strip */}
      <div className="flex items-center gap-3 border-b border-stone-100 bg-stone-50/70 px-4 py-2.5">
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-white text-stone-600 ring-1 ring-stone-200">
          <ShopTypeIcon type={bag.shop.type} />
        </span>
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-medium text-stone-800" data-testid="card-shop">
            {shopTitle(bag.shop, t)}
          </p>
          <p className="flex items-center gap-1 truncate text-[11px] text-stone-500">
            {shopArea(bag.shop, t)}
            {bag.shop.fssai_verified && (
              <span className="inline-flex items-center gap-0.5 text-green-700">
                · <BadgeCheck className="h-3 w-3" aria-hidden />
                {t("mystery.fssaiVerified")}
              </span>
            )}
          </p>
        </div>
        {bag.distance_km !== undefined && (
          <span className="inline-flex shrink-0 items-center gap-0.5 text-xs text-stone-500" data-testid="bag-distance">
            <MapPin className="h-3.5 w-3.5" aria-hidden />
            {t("common.km", { n: bag.distance_km.toFixed(1) })}
          </span>
        )}
      </div>

      <div className="flex flex-1 flex-col gap-3 p-4">
        <div className="flex items-start justify-between gap-3">
          <h3 className="font-semibold leading-snug text-stone-900" data-testid="bag-title">
            {bag.title}
          </h3>
          <Badge tone="orange" className="shrink-0 !text-sm !font-semibold">
            {t("bag.off", { n: bag.effective_off })}
          </Badge>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <FoodMark type={bag.food_type} />
          <TrustBadge score={bag.shop.trust_score} isNew={bag.shop.trust_new} />
          {bag.delivery && (
            <Badge tone="blue">
              <span className="inline-flex items-center gap-1" data-testid="card-delivery">
                <Bike className="h-3 w-3" aria-hidden />
                {t("fulfil.badge")}
              </span>
            </Badge>
          )}
        </div>
        {bag.shop.anonymous && (
          <p className="-mt-1 flex items-center gap-1 text-xs text-stone-500" data-testid="mystery-label">
            <EyeOff className="h-3.5 w-3.5" aria-hidden />
            {t("mystery.label")}
          </p>
        )}

        <div className="flex items-end justify-between gap-2">
          <div>
            <span className="text-2xl font-bold tracking-tight text-brand-dark tabular-nums">{rupee(bag.current_price)}</span>
            <span className="ml-2 text-sm text-stone-400 line-through">{rupee(bag.original_value)}</span>
          </div>
          <p className={`text-sm font-medium ${low ? "text-red-600" : "text-stone-600"}`}>
            {low ? t("bag.leftLow", { n: bag.qty_left }) : t("bag.left", { n: bag.qty_left })}
          </p>
        </div>

        <PriceTimeline bag={bag} now={now} />

        <p className="flex items-center gap-1 text-xs font-medium text-orange-700" data-testid="countdown">
          <Timer className="h-3.5 w-3.5" aria-hidden />
          {countdown}
          {bag.next_drop_at && <span className="text-stone-500">· {rupee(bag.next_price)}</span>}
        </p>

        <div className="mt-auto flex flex-wrap items-center gap-x-4 gap-y-1 border-t border-stone-100 pt-3 text-xs text-stone-500">
          <span className="inline-flex items-center gap-1">
            <Clock className="h-3.5 w-3.5" aria-hidden />
            {t("bag.pickup", { start: fmtTime(bag.pickup_start), end: fmtTime(bag.pickup_end) })}
          </span>
          <span className="inline-flex items-center gap-1">
            <Package className="h-3.5 w-3.5" aria-hidden />
            {t("bag.packed", { time: fmtTime(bag.packed_at) })}
          </span>
        </div>
      </div>
    </Link>
  );
}
