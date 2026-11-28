"use client";
// Shops near the current area, from /shops (trust score, live bags, starting price).
import { MapPin } from "lucide-react";
import Link from "next/link";
import { rupee } from "@/lib/format";
import { useI18n } from "@/lib/i18n";
import { shopArea, shopTitle } from "@/lib/shop";
import type { ShopInfo } from "@/lib/types";
import ShopTypeIcon from "../ShopTypeIcon";
import TrustBadge from "../TrustBadge";

export type ShopRow = ShopInfo & { distance_km: number; live_bags: number; from_price: number | null; cheapest_bag_id: number | null };

export default function ShopsRow({ shops }: { shops: ShopRow[] | null }) {
  const { t } = useI18n();
  if (!shops) return null;
  return (
    <section className="space-y-3" data-testid="shops-row">
      <div>
        <h2 className="text-xl font-semibold tracking-tight text-stone-900">{t("home.shopsTitle")}</h2>
        <p className="text-sm text-stone-500">{t("home.shopsSub")}</p>
      </div>
      {shops.length === 0 ? (
        <p className="rounded-2xl border border-dashed border-stone-300 bg-white p-4 text-sm text-stone-500">{t("home.shopsEmpty")}</p>
      ) : (
        <div className="-mx-4 flex snap-x gap-3 overflow-x-auto px-4 pb-2">
          {shops.map((s) => {
            const body = (
              <>
                <div className="flex items-center gap-3">
                  <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-stone-100 text-stone-700">
                    <ShopTypeIcon type={s.type} />
                  </span>
                  <div className="min-w-0">
                    <p className="truncate font-semibold text-stone-900">{shopTitle(s, t)}</p>
                    <p className="truncate text-xs text-stone-500">
                      {t(`shopType.${s.type}`)} · {shopArea(s, t)}
                    </p>
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <TrustBadge score={s.trust_score} isNew={s.trust_new} />
                  <span className="inline-flex items-center gap-0.5 text-xs text-stone-500">
                    <MapPin className="h-3.5 w-3.5" aria-hidden />
                    {t("common.km", { n: s.distance_km.toFixed(1) })}
                  </span>
                </div>
                <div className="mt-auto flex items-end justify-between border-t border-stone-100 pt-3 text-sm">
                  <span className={s.live_bags ? "font-medium text-stone-800" : "text-stone-400"}>
                    {s.live_bags ? t("home.shopLive", { n: s.live_bags }) : t("home.shopNone")}
                  </span>
                  {s.from_price !== null && <span className="font-bold text-brand-dark">{t("home.shopFrom", { price: rupee(s.from_price) })}</span>}
                </div>
              </>
            );
            const cls = "flex w-64 shrink-0 snap-start flex-col gap-3 rounded-2xl border border-stone-200 bg-white p-4";
            return s.cheapest_bag_id ? (
              <Link key={s.id} href={`/bag/${s.cheapest_bag_id}`} className={`${cls} transition hover:border-stone-300 hover:shadow-md`} data-testid="shop-card">
                {body}
              </Link>
            ) : (
              <div key={s.id} className={cls} data-testid="shop-card">
                {body}
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
