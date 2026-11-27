"use client";
// ZaayoSense: kal kitna KAM banana hai. Sample data ya CSV upload.
import { useState } from "react";
import { Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { DemoTag, ErrorBox, Loading } from "@/components/bits";
import { useRequireShop } from "@/components/useRequireShop";
import { api, API_BASE } from "@/lib/api";
import { rupee } from "@/lib/format";

type Item = {
  item: string;
  weeks_used: number;
  same_weekday_avg: number;
  festival_factor: number;
  predicted: number;
  recommend: number;
  avg_made_7d: number;
  reduce_by: number;
  unit_price: number;
  monthly_saving: number;
  reason: string;
};
type Result = { target_date: string; weekday: string; festival: boolean; items: Item[]; total_monthly_saving: number; source: string };

// Colorblind-safe pair (validated): orange = abhi kitna banate ho, dark green = ZaayoSense suggestion
const MADE = "#f97316";
const REC = "#166534";

export default function ZaayoSensePage() {
  const session = useRequireShop();
  const [festival, setFestival] = useState(false);
  const [csv, setCsv] = useState<{ name: string; text: string } | null>(null);
  const [res, setRes] = useState<Result | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  if (!session) return <Loading />;

  const run = async (useSample: boolean, fest = festival, file = csv) => {
    setBusy(true);
    setError("");
    try {
      setRes(
        await api<Result>("/zaayo-sense/predict", {
          auth: true,
          body: { use_sample: useSample, csv_text: useSample ? null : file?.text, festival: fest },
        }),
      );
    } catch (e: any) {
      setError(e.message);
    }
    setBusy(false);
  };

  const onFile = async (f: File | undefined) => {
    if (!f) return;
    const text = await f.text();
    const file = { name: f.name, text };
    setCsv(file);
    run(false, festival, file);
  };

  const toggleFestival = () => {
    const v = !festival;
    setFestival(v);
    if (res) run(res.source === "sample", v);
  };

  const chartData = res?.items.map((i) => ({ item: i.item, "Abhi banate ho (7 din avg)": i.avg_made_7d, "ZaayoSense: kal banao": i.recommend }));

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-2xl font-extrabold">ZaayoSense 🤖</h1>
        <p className="text-sm text-stone-600">Pichhli bikri dekh ke batata hai kal kitna kam banana hai, taaki barbadi hi na ho.</p>
      </div>

      <div className="card flex flex-wrap items-center gap-3">
        <button className="btn-primary" onClick={() => run(true)} disabled={busy}>
          📊 Sample data use karo
        </button>
        <label className="btn-ghost cursor-pointer">
          ⬆️ CSV upload
          <input type="file" accept=".csv,text/csv" className="hidden" onChange={(e) => onFile(e.target.files?.[0])} />
        </label>
        <a href={`${API_BASE}/zaayo-sense/sample.csv`} className="text-xs text-stone-500 underline" target="_blank" rel="noreferrer">
          Sample CSV format
        </a>
        <label className="ml-auto flex cursor-pointer items-center gap-2 text-sm font-semibold">
          <span>🪔 Kal tyohaar hai?</span>
          <button
            type="button"
            role="switch"
            aria-checked={festival}
            onClick={toggleFestival}
            className={`relative h-6 w-11 rounded-full transition ${festival ? "bg-accent" : "bg-stone-300"}`}
          >
            <span className={`absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition ${festival ? "left-[22px]" : "left-0.5"}`} />
          </button>
        </label>
      </div>
      {csv && <p className="text-xs text-stone-500">File: {csv.name}</p>}
      {error && <ErrorBox error={error} />}
      {busy && <Loading text="ZaayoSense soch raha hai…" />}

      {res && !busy && (
        <>
          <div className="rounded-3xl bg-gradient-to-br from-brand to-brand-dark p-6 text-center text-white">
            <p className="text-sm text-green-100">
              Kal ({res.weekday}){res.festival ? " · tyohaar 🪔" : ""} ke hisaab se
            </p>
            <p className="mt-1 text-4xl font-extrabold sm:text-5xl">Har mahine {rupee(res.total_monthly_saving)} bachao</p>
            <p className="mt-2 text-xs text-green-100">
              Estimate: normal din me roz kam banao × price × 30 din · {res.source === "csv" ? "aapki CSV" : "DEMO sample data"} se
            </p>
          </div>

          <div className="card">
            <h2 className="mb-1 font-extrabold">Abhi kitna banate ho vs kal kitna banao</h2>
            <p className="mb-3 text-xs text-stone-500">Har item ke 2 bar: pehla abhi ka, doosra ZaayoSense ka suggestion</p>
            <div className="h-72">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={chartData} barGap={2} barCategoryGap="25%" margin={{ top: 8, right: 8, left: -12, bottom: 0 }}>
                  <CartesianGrid vertical={false} stroke="#e7e5e4" />
                  <XAxis dataKey="item" tick={{ fontSize: 12, fill: "#57534e" }} tickLine={false} axisLine={{ stroke: "#d6d3d1" }} />
                  <YAxis tick={{ fontSize: 12, fill: "#57534e" }} tickLine={false} axisLine={false} />
                  <Tooltip cursor={{ fill: "#f5f5f4" }} contentStyle={{ borderRadius: 12, fontSize: 12 }} />
                  <Legend wrapperStyle={{ fontSize: 12 }} />
                  <Bar dataKey="Abhi banate ho (7 din avg)" fill={MADE} radius={[4, 4, 0, 0]} maxBarSize={36} isAnimationActive={false} />
                  <Bar dataKey="ZaayoSense: kal banao" fill={REC} radius={[4, 4, 0, 0]} maxBarSize={36} isAnimationActive={false} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="card overflow-x-auto p-0">
            <table className="w-full text-sm">
              <thead className="bg-stone-50 text-left text-xs uppercase text-stone-500">
                <tr>
                  <th className="px-4 py-2">Item</th>
                  <th className="px-2 py-2 text-right">Abhi banate</th>
                  <th className="px-2 py-2 text-right">Kal banao</th>
                  <th className="px-2 py-2 text-right">Kam karo</th>
                  <th className="px-4 py-2 text-right">Bachat/mahina</th>
                </tr>
              </thead>
              <tbody>
                {res.items.map((i) => (
                  <tr key={i.item} className="border-t border-stone-100 align-top">
                    <td className="px-4 py-3">
                      <p className="font-semibold capitalize">{i.item}</p>
                      <p className="mt-0.5 text-xs text-stone-500">{i.reason}</p>
                    </td>
                    <td className="px-2 py-3 text-right">{Math.round(i.avg_made_7d)}</td>
                    <td className="px-2 py-3 text-right font-bold text-brand-dark">{i.recommend}</td>
                    <td className={`px-2 py-3 text-right font-semibold ${i.reduce_by > 0 ? "text-orange-600" : "text-stone-500"}`}>
                      {i.reduce_by > 0 ? `−${i.reduce_by}` : i.reduce_by < 0 ? `+${-i.reduce_by}` : "0"}
                    </td>
                    <td className="px-4 py-3 text-right font-bold">{rupee(i.monthly_saving)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="text-xs text-stone-500">
            <DemoTag>Kaise?</DemoTag> Pichhle 4 same-din (jaise 4 Ravivaar) ki bikri ka weighted average (0.4/0.3/0.2/0.1), tyohaar ho to festival factor, phir 5% buffer.
          </p>
        </>
      )}
    </div>
  );
}
