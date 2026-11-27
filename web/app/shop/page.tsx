"use client";
// Shop Dashboard: "Barbadi ka Hisaab" + aaj ke bags & orders
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { DemoTag, ErrorBox, FoodDot, Loading, TrustBadge } from "@/components/bits";
import { useRequireShop } from "@/components/useRequireShop";
import { api } from "@/lib/api";
import { fmtTime, rupee } from "@/lib/format";
import type { Bag, Order, ShopInfo } from "@/lib/types";

type Dash = {
  shop: ShopInfo;
  period: string;
  hisaab: {
    wasted_before: number;
    recovered: number;
    donated_value: number;
    meals_saved: number;
    food_kg: number;
    co2_kg: number;
    bags_sold: number;
    bags_donated: number;
  };
  today_bags: Bag[];
  today_orders: Order[];
};

const STATUS: Record<string, string> = {
  live: "bg-brand-light text-brand-dark",
  sold_out: "bg-stone-200 text-stone-700",
  donated: "bg-sky-50 text-sky-700",
  cancelled: "bg-red-50 text-red-700",
};

export default function ShopDashboard() {
  const session = useRequireShop();
  const [d, setD] = useState<Dash | null>(null);
  const [error, setError] = useState("");
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState("");

  const load = useCallback(() => {
    api<Dash>("/shop/dashboard", { auth: true })
      .then((x) => {
        setD(x);
        setError("");
      })
      .catch((e) => setError(e.message));
  }, []);

  useEffect(() => {
    if (!session) return;
    load();
    const t = setInterval(load, 30000);
    return () => clearInterval(t);
  }, [session, load]);

  const act = async (key: string, fn: () => Promise<any>) => {
    setBusy(key);
    setMsg("");
    try {
      const r = await fn();
      setMsg(r?.message || "Ho gaya ✓");
      load();
    } catch (e: any) {
      setError(e.message);
    }
    setBusy("");
  };

  if (!session) return <Loading />;
  if (error && !d) return <ErrorBox error={error} onRetry={load} />;
  if (!d) return <Loading text="Hisaab ban raha hai…" />;

  const h = d.hisaab;
  const cards = [
    { label: "Zaayo se pehle barbadi", value: rupee(h.wasted_before), note: "Σ (bana − bika) × price", tone: "text-red-600" },
    { label: "Zaayo se wapas mila", value: rupee(h.recovered), note: `${h.bags_sold} bags bike`, tone: "text-brand" },
    { label: "Donate kiya (food value)", value: rupee(h.donated_value), note: `${h.bags_donated} bags NGO/gaushala`, tone: "text-sky-700" },
    { label: "Meals bachaye", value: h.meals_saved.toLocaleString("en-IN"), note: "1 bag ≈ 1 meal", tone: "text-accent" },
    { label: "CO₂ bachaya (estimate)", value: `${h.co2_kg} kg`, note: `${h.food_kg} kg khana × 2.5 kg CO₂e`, tone: "text-stone-800" },
  ];

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold">{d.shop.name}</h1>
          <div className="mt-1 flex items-center gap-2 text-xs text-stone-500">
            <TrustBadge score={d.shop.trust_score} isNew={d.shop.trust_new} />
            <span>FSSAI {d.shop.fssai_no}</span>
            <span>· {d.shop.ratings_count} ratings</span>
          </div>
        </div>
        <Link href="/shop/new-bag" className="btn-accent">
          🎙️ Naya bag daalo
        </Link>
      </div>

      <section>
        <div className="mb-2 flex items-center gap-2">
          <h2 className="text-lg font-extrabold">Barbadi ka Hisaab</h2>
          <span className="text-xs text-stone-500">({d.period})</span>
          <DemoTag>Sample data</DemoTag>
        </div>
        <div className="grid grid-cols-2 gap-3 md:grid-cols-5">
          {cards.map((c) => (
            <div key={c.label} className="card">
              <p className="text-xs font-medium text-stone-500">{c.label}</p>
              <p className={`mt-1 text-2xl font-extrabold ${c.tone}`}>{c.value}</p>
              <p className="mt-0.5 text-[11px] text-stone-400">{c.note}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="grid gap-3 sm:grid-cols-4">
        <Link href="/shop/verify" className="btn-ghost">📷 QR verify</Link>
        <Link href="/shop/zaayo-sense" className="btn-ghost">🤖 ZaayoSense</Link>
        <button
          className="btn-ghost border-sky-300 text-sky-700"
          disabled={!!busy}
          onClick={() => act("close", () => api("/donations/run-closing", { method: "POST", auth: true }))}
        >
          {busy === "close" ? "Chal raha hai…" : "🌙 Closing abhi chalao (demo)"}
        </button>
        <button
          className="btn-ghost text-stone-500"
          disabled={!!busy}
          onClick={() => confirm("Demo data reset karein?") && act("reset", () => api("/demo/reset", { method: "POST" }))}
        >
          {busy === "reset" ? "Reset…" : "↻ Reset demo data"}
        </button>
      </section>
      {msg && <p className="rounded-xl bg-brand-light p-3 text-sm font-semibold text-brand-dark">{msg}</p>}
      {error && <ErrorBox error={error} />}

      <section className="grid gap-4 md:grid-cols-2">
        <div>
          <h2 className="mb-2 text-lg font-extrabold">Aaj ke bags</h2>
          <div className="space-y-2">
            {d.today_bags.length === 0 && <p className="card text-sm text-stone-500">Aaj koi bag nahi. Upar se naya daalo.</p>}
            {d.today_bags.map((b) => (
              <div key={b.id} className="card flex items-center justify-between gap-3 py-3">
                <div className="min-w-0">
                  <p className="truncate font-semibold">{b.title}</p>
                  <p className="flex items-center gap-2 text-xs text-stone-500">
                    <FoodDot type={b.food_type} withLabel={false} />
                    {fmtTime(b.pickup_start)}–{fmtTime(b.pickup_end)} · {b.qty_left}/{b.qty_total} bache
                    {b.status === "live" && ` · abhi ${rupee(b.current_price)}`}
                  </p>
                </div>
                <div className="flex shrink-0 items-center gap-2">
                  <span className={`rounded-full px-2 py-0.5 text-xs font-semibold ${STATUS[b.status] || ""}`}>{b.status}</span>
                  {(b.status === "live" || b.status === "sold_out") && (
                    <button
                      className="text-xs font-semibold text-red-600 underline"
                      disabled={!!busy}
                      onClick={() =>
                        confirm("Ye bag cancel karein? Paid orders ka refund (demo) shuru hoga.") &&
                        act(`c${b.id}`, () => api(`/shop/bags/${b.id}/cancel`, { method: "POST", auth: true }))
                      }
                    >
                      Cancel
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
        <div>
          <h2 className="mb-2 text-lg font-extrabold">Aaj ke orders</h2>
          <div className="space-y-2">
            {d.today_orders.length === 0 && <p className="card text-sm text-stone-500">Aaj abhi koi order nahi.</p>}
            {d.today_orders.map((o) => (
              <div key={o.id} className="card flex items-center justify-between gap-3 py-3">
                <div className="min-w-0">
                  <p className="truncate font-semibold">
                    #{o.id} · {o.qty} × {o.bag?.title}
                  </p>
                  <p className="text-xs text-stone-500">
                    {fmtTime(o.created_at)} · 📱 ••••{o.customer_phone.slice(-4)} · {rupee(o.amount)} ·{" "}
                    <span className="font-mono">{o.qr_token}</span>
                  </p>
                </div>
                <span
                  className={`shrink-0 rounded-full px-2 py-0.5 text-xs font-semibold ${
                    o.status === "picked" ? "bg-brand-light text-brand-dark" : o.status === "refunded" ? "bg-red-50 text-red-700" : "bg-amber-50 text-amber-800"
                  }`}
                >
                  {o.status_label}
                </span>
              </div>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
}
