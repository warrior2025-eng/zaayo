"use client";
// "Samosa Sensex": live bags ka % off, stock-ticker jaisa scroll. Har 30 sec refresh.
import Link from "next/link";
import { useEffect, useState } from "react";
import { api } from "@/lib/api";
import { fmtTime } from "@/lib/format";
import type { TickerItem } from "@/lib/types";

export default function Ticker() {
  const [items, setItems] = useState<TickerItem[]>([]);

  useEffect(() => {
    let alive = true;
    const load = () =>
      api<{ items: TickerItem[] }>("/ticker")
        .then((d) => alive && setItems(d.items))
        .catch(() => {});
    load();
    const t = setInterval(load, 30000);
    return () => {
      alive = false;
      clearInterval(t);
    };
  }, []);

  if (!items.length) return null;
  const row = [...items, ...items]; // do baar, taaki loop smooth chale

  return (
    <div className="overflow-hidden rounded-2xl bg-stone-900 text-white">
      <div className="flex items-center">
        <div className="z-10 shrink-0 bg-accent px-3 py-2 text-xs font-extrabold uppercase tracking-wide">
          Samosa Sensex 📈
        </div>
        <div className="relative flex-1 overflow-hidden">
          <div className="flex w-max animate-ticker gap-8 whitespace-nowrap py-2 pl-4 text-sm hover:[animation-play-state:paused]">
            {row.map((it, i) => (
              <Link key={i} href={`/bag/${it.bag_id}`} className="flex items-center gap-2">
                <span className="font-semibold">{it.item}</span>
                <span className="text-stone-400">· {it.shop}</span>
                <span className={it.trend === "up" ? "font-bold text-green-400" : "font-bold text-amber-300"}>
                  {it.trend === "up" ? "▲" : "●"} {it.off}% off
                </span>
                <span className="text-stone-300">
                  ₹{it.price} <span className="text-green-400">↓</span>
                  <span className="ml-1 text-xs text-stone-500 line-through">₹{it.original}</span>
                </span>
                {it.next_drop_at && <span className="text-xs text-stone-400">agla drop {fmtTime(it.next_drop_at)}</span>}
              </Link>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
