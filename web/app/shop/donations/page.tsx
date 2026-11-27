"use client";
// Auto-Donate: closing pe bache bags NGO (ya 12 ghante se purane -> gaushala)
import { useCallback, useEffect, useState } from "react";
import { DemoTag, ErrorBox, Loading } from "@/components/bits";
import { useRequireShop } from "@/components/useRequireShop";
import { api } from "@/lib/api";
import { fmtDate, fmtTime, rupee } from "@/lib/format";

type Don = { id: number; bag_title: string; route: string; route_label: string; ngo_name: string; qty: number; value: number; created_at: string };

export default function DonationsPage() {
  const session = useRequireShop();
  const [data, setData] = useState<{ donations: Don[]; total_value: number; total_qty: number } | null>(null);
  const [error, setError] = useState("");
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);

  const load = useCallback(() => {
    api("/shop/donations", { auth: true })
      .then(setData)
      .catch((e) => setError(e.message));
  }, []);

  useEffect(() => {
    if (session) load();
  }, [session, load]);

  if (!session) return <Loading />;

  const closing = async () => {
    setBusy(true);
    setMsg("");
    try {
      const r = await api<{ message: string }>("/donations/run-closing", { method: "POST", auth: true });
      setMsg(r.message);
      load();
    } catch (e: any) {
      setError(e.message);
    }
    setBusy(false);
  };

  return (
    <div className="mx-auto max-w-2xl space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold">Auto-Donate 💚</h1>
          <p className="text-sm text-stone-600">Pickup khatam hote hi bache bags apne aap sabse paas wale NGO ko (har 60 sec check).</p>
        </div>
        <button className="btn-accent" onClick={closing} disabled={busy}>
          {busy ? "Chal raha hai…" : "🌙 Closing abhi chalao (demo)"}
        </button>
      </div>
      {msg && <p className="rounded-xl bg-brand-light p-3 text-sm font-semibold text-brand-dark">{msg}</p>}
      {error && <ErrorBox error={error} />}

      <div className="rounded-2xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
        🛡️ Food safety rule: <b>12 ghante se purana</b> (packed_at) khana insaano ko nahi jaata. Wo sirf <b>animal feed (gaushala)</b> me jaata hai.
      </div>

      {!data && !error && <Loading />}
      {data && (
        <>
          <div className="grid grid-cols-2 gap-3">
            <div className="card">
              <p className="text-xs text-stone-500">Total donate (food value)</p>
              <p className="text-2xl font-extrabold text-sky-700">{rupee(data.total_value)}</p>
            </div>
            <div className="card">
              <p className="text-xs text-stone-500">Bags donate</p>
              <p className="text-2xl font-extrabold">{data.total_qty}</p>
            </div>
          </div>
          <div className="space-y-2">
            {data.donations.length === 0 && <p className="card text-sm text-stone-500">Abhi koi donation nahi.</p>}
            {data.donations.map((d) => (
              <div key={d.id} className="card flex items-center justify-between gap-3 py-3">
                <div className="min-w-0">
                  <p className="truncate font-semibold">
                    {d.qty} × {d.bag_title}
                  </p>
                  <p className="text-xs text-stone-500">
                    {fmtDate(d.created_at)} {fmtTime(d.created_at)} → {d.ngo_name}
                  </p>
                </div>
                <div className="shrink-0 text-right">
                  <span
                    className={`rounded-full px-2 py-0.5 text-xs font-semibold ${
                      d.route === "ngo" ? "bg-brand-light text-brand-dark" : "bg-amber-100 text-amber-800"
                    }`}
                  >
                    {d.route === "ngo" ? "🤝 " : "🐄 "}
                    {d.route_label}
                  </span>
                  <p className="mt-1 text-xs text-stone-500">{rupee(d.value)}</p>
                </div>
              </div>
            ))}
          </div>
          <p className="text-xs text-stone-500">
            <DemoTag /> NGO aur gaushala ke naam demo hain.
          </p>
        </>
      )}
    </div>
  );
}
