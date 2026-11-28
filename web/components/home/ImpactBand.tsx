"use client";
// "Impact so far": totals from the backend (/stats/impact). Demo data is included, so it is labelled.
import { Cloud, HandHeart, IndianRupee, Scale, Utensils, type LucideIcon } from "lucide-react";
import { useEffect, useState } from "react";
import { api } from "@/lib/api";
import { rupee } from "@/lib/format";
import { useI18n } from "@/lib/i18n";
import { DemoBadge, Skeleton } from "../ui";

type Impact = { meals_saved: number; food_kg: number; co2_kg: number; customer_saved: number; donated_value: number };

function Metric({ icon: Icon, value, label }: { icon: LucideIcon; value: string; label: string }) {
  return (
    <div className="flex items-center gap-3 rounded-2xl bg-white p-4 ring-1 ring-stone-200">
      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-green-50 text-brand-dark">
        <Icon className="h-5 w-5" aria-hidden />
      </span>
      <div className="min-w-0">
        <p className="text-xl font-bold tracking-tight text-stone-900 tabular-nums">{value}</p>
        <p className="truncate text-xs text-stone-500">{label}</p>
      </div>
    </div>
  );
}

export default function ImpactBand({ refreshKey }: { refreshKey: number }) {
  const { t } = useI18n();
  const [d, setD] = useState<Impact | null>(null);
  useEffect(() => {
    api<Impact>("/stats/impact").then(setD).catch(() => {});
  }, [refreshKey]);

  return (
    <section className="space-y-3" data-testid="impact">
      <div className="flex flex-wrap items-baseline gap-2">
        <h2 className="text-xl font-semibold tracking-tight text-stone-900">{t("home.impactTitle")}</h2>
        <span className="text-sm text-stone-500">{t("home.impactSub")}</span>
        <DemoBadge />
      </div>
      <div className="grid grid-cols-2 gap-3 md:grid-cols-3 lg:grid-cols-5">
        {d ? (
          <>
            <Metric icon={Utensils} value={d.meals_saved.toLocaleString("en-IN")} label={t("home.impactMeals")} />
            <Metric icon={Scale} value={`${d.food_kg.toLocaleString("en-IN")} kg`} label={t("home.impactFood")} />
            <Metric icon={Cloud} value={`${d.co2_kg.toLocaleString("en-IN")} kg`} label={t("home.impactCo2")} />
            <Metric icon={IndianRupee} value={rupee(d.customer_saved)} label={t("home.impactSaved")} />
            <Metric icon={HandHeart} value={rupee(d.donated_value)} label={t("home.impactDonated")} />
          </>
        ) : (
          [0, 1, 2, 3, 4].map((i) => <Skeleton key={i} className="h-[76px] rounded-2xl" />)
        )}
      </div>
    </section>
  );
}
