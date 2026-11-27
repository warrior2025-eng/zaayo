"use client";
import Link from "next/link";
import { fmtTime, rupee } from "@/lib/format";
import type { Bag } from "@/lib/types";
import { FoodDot, TrustBadge } from "./bits";

export default function BagCard({ bag, active, onHover }: { bag: Bag; active?: boolean; onHover?: (id: number | null) => void }) {
  const lowStock = bag.qty_left <= 2;
  return (
    <Link
      href={`/bag/${bag.id}`}
      onMouseEnter={() => onHover?.(bag.id)}
      onMouseLeave={() => onHover?.(null)}
      className={`card block transition hover:-translate-y-0.5 hover:shadow-md ${active ? "ring-2 ring-brand" : ""}`}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="truncate text-xs font-medium text-stone-500">{bag.shop.name}</p>
          <h3 className="mt-0.5 font-bold leading-snug">{bag.title}</h3>
        </div>
        <span className="shrink-0 rounded-full bg-accent px-2.5 py-1 text-xs font-extrabold text-white">{bag.effective_off}% off</span>
      </div>

      <div className="mt-2 flex flex-wrap items-center gap-2">
        <FoodDot type={bag.food_type} />
        <TrustBadge score={bag.shop.trust_score} isNew={bag.shop.trust_new} />
        <span className="text-[11px] text-stone-400">FSSAI {bag.shop.fssai_no}</span>
      </div>

      <div className="mt-3 flex items-end justify-between">
        <div>
          <span className="text-2xl font-extrabold text-brand">{rupee(bag.current_price)}</span>
          <span className="ml-2 text-sm text-stone-400 line-through">{rupee(bag.original_value)}</span>
          <p className="mt-0.5 text-xs font-medium text-orange-600">
            {bag.next_drop_at
              ? `Agla drop ${fmtTime(bag.next_drop_at)} → ${rupee(bag.next_price)}`
              : bag.at_min_price
                ? "Sabse kam price pe hai"
                : "Last price"}
          </p>
        </div>
        <div className="text-right text-xs text-stone-500">
          <p className={lowStock ? "font-bold text-red-600" : "font-semibold text-stone-700"}>
            {bag.qty_left} bag bache{lowStock ? " 🔥" : ""}
          </p>
          {bag.distance_km !== undefined && <p>{bag.distance_km} km</p>}
        </div>
      </div>

      <div className="mt-3 flex justify-between border-t border-dashed border-stone-200 pt-2 text-xs text-stone-500">
        <span>
          🕒 Pickup {fmtTime(bag.pickup_start)}–{fmtTime(bag.pickup_end)}
          {!bag.started && <span className="ml-1 font-semibold text-sky-700">(jald shuru)</span>}
        </span>
        <span>📦 Packed: {fmtTime(bag.packed_at)}</span>
      </div>
    </Link>
  );
}
