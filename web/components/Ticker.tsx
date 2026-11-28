"use client";
// "Samosa Sensex": every live bag's current discount, scrolling like a stock ticker. Refreshes every 30 s.
import { ArrowDownRight, ArrowUpRight, Minus } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";
import { api } from "@/lib/api";
import { fmtTime, rupee } from "@/lib/format";
import { useI18n } from "@/lib/i18n";
import { shopTitle } from "@/lib/shop";
import type { TickerItem } from "@/lib/types";

export default function Ticker() {
  const { t } = useI18n();
  const [items, setItems] = useState<TickerItem[]>([]);

  useEffect(() => {
    let alive = true;
    const load = () =>
      api<{ items: TickerItem[] }>("/ticker")
        .then((d) => alive && setItems(d.items))
        .catch(() => {});
    load();
    const id = setInterval(load, 30000);
    return () => {
      alive = false;
      clearInterval(id);
    };
  }, []);

  if (!items.length) return null;
  const row = [...items, ...items]; // twice, so the loop is seamless

  return (
    <section className="flex items-stretch overflow-hidden rounded-2xl border border-stone-200 bg-white" aria-label={t("ticker.title")} data-testid="ticker">
      <div className="z-10 flex shrink-0 flex-col justify-center border-r border-stone-200 bg-stone-900 px-3 py-2 text-white">
        <span className="text-xs font-bold uppercase tracking-wide">{t("ticker.title")}</span>
        <span className="text-[10px] text-stone-400">{t("common.demoData")}</span>
      </div>
      <div className="relative flex-1 overflow-hidden">
        <div className="flex w-max animate-ticker items-center gap-6 whitespace-nowrap py-2.5 pl-4 text-sm hover:[animation-play-state:paused]">
          {row.map((it, i) => (
            <Link key={i} href={`/bag/${it.bag_id}`} className="flex items-center gap-2" tabIndex={i >= items.length ? -1 : 0}>
              <span className="font-semibold text-stone-900">{it.item}</span>
              <span className="text-stone-400">{it.shop || `${shopTitle({ name: null, type: it.shop_type }, t)}${it.area_name ? ` · ${it.area_name}` : ""}`}</span>
              <span className={`inline-flex items-center gap-0.5 font-semibold ${it.trend === "up" ? "text-brand-dark" : "text-orange-600"}`}>
                {it.trend === "up" ? (
                  <ArrowUpRight className="h-3.5 w-3.5" aria-label={t("ticker.rising")} />
                ) : (
                  <Minus className="h-3.5 w-3.5" aria-label={t("ticker.steady")} />
                )}
                {t("ticker.off", { n: it.off })}
              </span>
              <span className="inline-flex items-center gap-0.5 text-stone-700">
                <ArrowDownRight className="h-3.5 w-3.5 text-brand" aria-hidden />
                {rupee(it.price)}
                <span className="ml-1 text-xs text-stone-400 line-through">{rupee(it.original)}</span>
              </span>
              {it.next_drop_at && <span className="text-xs text-stone-400">{t("ticker.nextDrop", { time: fmtTime(it.next_drop_at) })}</span>}
              <span className="text-stone-300" aria-hidden>
                |
              </span>
            </Link>
          ))}
        </div>
      </div>
    </section>
  );
}
