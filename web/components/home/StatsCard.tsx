"use client";
// "Tonight near you": live numbers for the current area, or a clear empty state with the nearest bag.
import { ArrowRight, Clock, MapPinOff, Package, Percent, ShoppingBag, Timer, TrendingDown, type LucideIcon } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { fmtTime, rupee } from "@/lib/format";
import { useI18n } from "@/lib/i18n";
import type { Bag } from "@/lib/types";
import { shopTitle } from "@/lib/shop";
import { formatDuration } from "@/lib/useNow";

export type Nearest = { distance_km: number; shop_name: string | null; shop_type: string; area_name: string | null; lat: number; lng: number; bag_id: number } | null;

export function nearestLabel(n: NonNullable<Nearest>, t: (k: string, p?: Record<string, string | number>) => string) {
  const title = shopTitle({ name: n.shop_name, type: n.shop_type }, t);
  return n.area_name && !n.shop_name ? `${title} (${n.area_name})` : title;
}

function Stat({ icon: Icon, label, value }: { icon: LucideIcon; label: string; value: string }) {
  return (
    <div className="flex h-full flex-col justify-between gap-3 rounded-2xl bg-white/10 p-4 ring-1 ring-inset ring-white/10">
      <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-white/15">
        <Icon className="h-4 w-4 text-white" aria-hidden />
      </span>
      <div>
        <p className="text-xl font-bold leading-tight tracking-tight text-white tabular-nums sm:text-2xl lg:text-3xl">{value}</p>
        <p className="mt-0.5 text-xs text-green-100">{label}</p>
      </div>
    </div>
  );
}

type Props = {
  bags: Bag[] | null; // all bags in the area (unfiltered); null = loading
  nearest: Nearest;
  radius: number;
  now: number;
  area: string;
  onGoTo: (lat: number, lng: number) => void;
};

export default function StatsCard({ bags, nearest, radius, now, area, onGoTo }: Props) {
  const { t } = useI18n();
  const ending = bags?.length ? [...bags].sort((a, b) => +new Date(a.pickup_end) - +new Date(b.pickup_end))[0] : null;
  const drops = (bags || []).map((b) => (b.next_drop_at ? +new Date(b.next_drop_at) - now : Infinity)).filter((x) => x > 0);
  const nextDrop = drops.length ? Math.min(...drops) : Infinity;

  return (
    <div className="relative flex min-h-[340px] flex-col gap-4 overflow-hidden rounded-3xl bg-brand-dark p-5 text-white shadow-sm sm:p-6" data-testid="home-stats">
      {/* real food photo under a deep green fade: richer, but the white numbers stay readable */}
      <Image src="/food/mithai-2.jpg" alt="" fill sizes="(max-width: 1024px) 100vw, 40vw" className="object-cover" />
      <div aria-hidden className="pointer-events-none absolute inset-0 bg-gradient-to-br from-brand-dark/95 via-brand-dark/85 to-emerald-950/75" />
      <div aria-hidden className="food-pattern-light pointer-events-none absolute inset-0 opacity-60" />
      <div className="relative flex items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="text-lg font-semibold">{t("home.statsTitle")}</p>
          <p className="mt-0.5 flex flex-wrap items-center gap-x-1 text-xs text-green-100">
            <Clock className="h-3.5 w-3.5" aria-hidden />
            <span data-testid="stats-area">{area}</span>
            {/* time differs between server render and browser: no hydration error */}
            <span suppressHydrationWarning>· {t("home.statsUpdated", { time: fmtTime(new Date(now).toISOString()) })}</span>
          </p>
        </div>
        <span className="shrink-0 rounded-full bg-white/15 px-2 py-0.5 text-xs font-medium text-white">{t("common.demoData")}</span>
      </div>

      {bags === null && (
        <div className="relative grid flex-1 grid-cols-2 gap-2">
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="h-24 animate-pulse rounded-2xl bg-white/10" />
          ))}
        </div>
      )}

      {bags && bags.length === 0 && (
        <div className="relative flex flex-1 flex-col items-start justify-center gap-3 rounded-2xl bg-white/10 p-5 ring-1 ring-inset ring-white/10" data-testid="stats-empty">
          <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-white/15">
            <MapPinOff className="h-5 w-5" aria-hidden />
          </span>
          <p className="text-lg font-semibold">{t("home.statsEmptyTitle", { km: radius })}</p>
          <p className="text-sm text-green-100">
            {nearest ? t("home.statsEmptyNearest", { shop: nearestLabel(nearest, t), km: Math.round(nearest.distance_km) }) : t("home.statsEmptyNone")}
          </p>
          {nearest && (
            <button
              onClick={() => onGoTo(nearest.lat, nearest.lng)}
              className="inline-flex h-10 items-center gap-2 rounded-xl bg-white px-4 text-sm font-semibold text-brand-dark hover:bg-green-50"
              data-testid="show-there"
            >
              {t("home.showThere")}
              <ArrowRight className="h-4 w-4" aria-hidden />
            </button>
          )}
        </div>
      )}

      {bags && bags.length > 0 && (
        <>
          <div className="relative grid flex-1 grid-cols-2 grid-rows-2 gap-2">
            <Stat icon={ShoppingBag} label={t("home.statLive")} value={String(bags.length)} />
            <Stat icon={Percent} label={t("home.statAvgOff")} value={`${Math.round(bags.reduce((s, b) => s + b.effective_off, 0) / bags.length)}%`} />
            <Stat icon={TrendingDown} label={t("home.statNextDrop")} value={Number.isFinite(nextDrop) ? formatDuration(nextDrop, t) : "—"} />
            <Stat icon={Package} label={t("home.statLeft")} value={String(bags.reduce((s, b) => s + b.qty_left, 0))} />
          </div>
          {ending && (
            <Link
              href={`/bag/${ending.id}`}
              className="relative flex items-center gap-3 rounded-2xl bg-white p-3 text-stone-900 shadow-sm transition hover:bg-orange-50"
              data-testid="stats-ending"
            >
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-orange-50 text-orange-600">
                <Timer className="h-5 w-5" aria-hidden />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-xs font-medium text-orange-700">
                  {t("home.endingSoon")} · {t("countdown.endsIn", { t: formatDuration(+new Date(ending.pickup_end) - now, t) })}
                </span>
                <span className="block truncate text-sm font-semibold">{ending.title}</span>
              </span>
              <span className="shrink-0 text-lg font-bold text-brand-dark tabular-nums">{rupee(ending.current_price)}</span>
              <ArrowRight className="h-4 w-4 shrink-0 text-stone-400" aria-hidden />
            </Link>
          )}
        </>
      )}
    </div>
  );
}
