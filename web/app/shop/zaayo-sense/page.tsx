"use client";
// ZaayoSense: how much LESS to make tomorrow. Sample data or CSV upload, festival toggle, chart + table.
import { Database, FileDown, Info, LineChart, Upload } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { Alert, Button, Card, DemoBadge, EmptyState, LoadingCards, PageTitle, Skeleton, buttonClass } from "@/components/ui";
import SalesLog, { type SalesSummary } from "@/components/SalesLog";
import { useRequireShop } from "@/components/useRequireShop";
import { API_BASE, api } from "@/lib/api";
import { rupee } from "@/lib/format";
import { useErrorText, useI18n } from "@/lib/i18n";

type Item = {
  item: string;
  weeks_used: number;
  same_weekday_avg: number;
  festival_factor: number;
  recommend: number;
  avg_made_7d: number;
  reduce_by: number;
  monthly_saving: number;
};
type Result = { weekday_index: number; festival: boolean; items: Item[]; total_monthly_saving: number; source: "sample" | "csv" | "history"; saved_rows?: number };

// Validated colour-blind-safe pair: brand orange = made now, dark green = ZaayoSense suggestion
const MADE = "#f97316";
const REC = "#166534";

export default function ZaayoSensePage() {
  const session = useRequireShop();
  const { t, has } = useI18n();
  const errText = useErrorText();
  const [festival, setFestival] = useState(false);
  const [csv, setCsv] = useState<{ name: string; text: string } | null>(null);
  const [res, setRes] = useState<Result | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [summary, setSummary] = useState<SalesSummary | null>(null);
  const [saveCsv, setSaveCsv] = useState(false);
  const [msg, setMsg] = useState("");

  const loadSummary = useCallback(() => {
    api<SalesSummary>("/shop/sales/summary", { auth: true }).then(setSummary).catch(() => {});
  }, []);
  useEffect(() => {
    if (session) loadSummary();
  }, [session, loadSummary]);

  if (!session) return <LoadingCards count={1} />;

  const run = async (useSample: boolean, fest = festival, file = csv) => {
    setBusy(true);
    setError("");
    try {
      const r = await api<Result>("/zaayo-sense/predict", { auth: true, body: { use_sample: useSample, csv_text: useSample ? null : file?.text, festival: fest, save_csv: !useSample && saveCsv } });
      setRes(r);
      setMsg(r.saved_rows ? t("sales.savedRows", { n: r.saved_rows }) : "");
      if (r.saved_rows) loadSummary();
    } catch (e) {
      setError(errText(e));
    }
    setBusy(false);
  };

  const onFile = async (f: File | undefined) => {
    if (!f) return;
    const file = { name: f.name, text: await f.text() };
    setCsv(file);
    run(false, festival, file);
  };

  const toggleFestival = () => {
    const next = !festival;
    setFestival(next);
    if (res) run(res.source !== "csv", next);
  };

  const itemName = (k: string) => (has(`sense.items.${k}`) ? t(`sense.items.${k}`) : k);
  const day = res ? t(`sense.weekdays.${res.weekday_index}`) : "";
  const reason = (i: Item) => {
    const p = { n: i.weeks_used, day, sold: Math.round(i.same_weekday_avg), made: Math.round(i.avg_made_7d), rec: i.recommend, f: i.festival_factor.toFixed(1) };
    const base = res?.festival ? t("sense.reasonFestival", p) : t("sense.reason", p);
    return i.reduce_by < 0 ? `${base} ${t("sense.reasonMore")}` : base;
  };
  const chartData = res?.items.map((i) => ({ item: itemName(i.item), made: Math.round(i.avg_made_7d), rec: i.recommend }));

  return (
    <div className="space-y-5">
      <PageTitle title={t("sense.title")} subtitle={t("sense.subtitle")} />

      <Card className="flex flex-wrap items-center gap-3">
        <Button icon={Database} onClick={() => run(true)} loading={busy && !csv} data-testid="sense-sample">
          {summary?.enough ? t("sales.useMine") : t("sense.sample")}
        </Button>
        <label className={buttonClass("secondary", "md", "cursor-pointer")}>
          <Upload className="h-4 w-4" aria-hidden />
          {t("sense.upload")}
          <input type="file" accept=".csv,text/csv" className="sr-only" onChange={(e) => onFile(e.target.files?.[0])} data-testid="sense-upload" />
        </label>
        <a href={`${API_BASE}/zaayo-sense/sample.csv`} className="inline-flex items-center gap-1 text-xs text-stone-500 underline underline-offset-2" target="_blank" rel="noreferrer">
          <FileDown className="h-3.5 w-3.5" aria-hidden />
          {t("sense.format")}
        </a>
        <div className="ml-auto flex items-center gap-2">
          <span id="fest-label" className="text-sm font-medium text-stone-800">
            {t("sense.festival")}
          </span>
          <button
            type="button"
            role="switch"
            aria-checked={festival}
            aria-labelledby="fest-label"
            onClick={toggleFestival}
            className={`relative h-6 w-11 rounded-full transition ${festival ? "bg-accent" : "bg-stone-300"}`}
            data-testid="sense-festival"
          >
            <span className={`absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition-all ${festival ? "left-[22px]" : "left-0.5"}`} />
          </button>
        </div>
      </Card>
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-stone-500">
        <label className="flex items-center gap-2">
          <input type="checkbox" checked={saveCsv} onChange={(e) => setSaveCsv(e.target.checked)} className="h-4 w-4 accent-green-600" data-testid="save-csv" />
          {t("sales.saveCsv")}
        </label>
        {summary && summary.days > 0 && <span data-testid="sales-status">{t("sales.status", { n: summary.days })}</span>}
      </div>
      {summary && !summary.enough && <p className="text-xs text-stone-500">{t("sales.need")}</p>}
      {csv && <p className="text-xs text-stone-500">{t("sense.file", { name: csv.name })}</p>}
      {msg && <Alert tone="green">{msg}</Alert>}
      {error && <Alert>{error}</Alert>}

      {busy && (
        <div className="space-y-3" aria-live="polite">
          <p className="text-sm text-stone-500">{t("sense.thinking")}</p>
          <Skeleton className="h-32 w-full rounded-3xl" />
          <Skeleton className="h-64 w-full rounded-2xl" />
        </div>
      )}

      {!res && !busy && <EmptyState icon={LineChart} title={t("sense.emptyTitle")} body={t("sense.emptyBody")} />}

      {res && !busy && (
        <>
          <section className="rounded-3xl bg-brand-dark p-6 text-center text-white sm:p-8" data-testid="sense-headline">
            <p className="text-sm text-green-100">{res.festival ? t("sense.basisFestival", { day }) : t("sense.basis", { day })}</p>
            <p className="mt-1 text-3xl font-bold tracking-tight sm:text-5xl">{t("sense.headline", { amount: rupee(res.total_monthly_saving) })}</p>
            <p className="mx-auto mt-2 max-w-xl text-xs text-green-100">
              {t("sense.estimate", { source: res.source === "csv" ? t("sense.sourceCsv") : res.source === "history" ? t("sales.sourceHistory") : t("sense.sourceSample") })}
            </p>
          </section>

          <Card>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="font-semibold text-stone-900">{t("sense.chartTitle")}</h2>
              {res.source === "sample" && <DemoBadge />}
            </div>
            <p className="mb-3 text-xs text-stone-500">{t("sense.chartSub")}</p>
            <div className="h-72">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={chartData} barGap={2} barCategoryGap="25%" margin={{ top: 8, right: 8, left: -12, bottom: 0 }}>
                  <CartesianGrid vertical={false} stroke="#e7e5e4" />
                  <XAxis dataKey="item" tick={{ fontSize: 12, fill: "#57534e" }} tickLine={false} axisLine={{ stroke: "#d6d3d1" }} interval={0} />
                  <YAxis tick={{ fontSize: 12, fill: "#57534e" }} tickLine={false} axisLine={false} />
                  <Tooltip cursor={{ fill: "#f5f5f4" }} contentStyle={{ borderRadius: 12, fontSize: 12 }} />
                  <Legend wrapperStyle={{ fontSize: 12 }} />
                  <Bar dataKey="made" name={t("sense.seriesMade")} fill={MADE} radius={[4, 4, 0, 0]} maxBarSize={36} isAnimationActive={false} />
                  <Bar dataKey="rec" name={t("sense.seriesRec")} fill={REC} radius={[4, 4, 0, 0]} maxBarSize={36} isAnimationActive={false} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </Card>

          <Card className="overflow-x-auto !p-0">
            <table className="w-full text-sm" data-testid="sense-table">
              <thead className="bg-stone-50 text-left text-xs text-stone-500">
                <tr>
                  <th className="px-4 py-2.5 font-medium">{t("sense.colItem")}</th>
                  <th className="hidden px-2 py-2.5 text-right font-medium sm:table-cell">{t("sense.colNow")}</th>
                  <th className="hidden px-2 py-2.5 text-right font-medium sm:table-cell">{t("sense.colTomorrow")}</th>
                  <th className="hidden px-2 py-2.5 text-right font-medium sm:table-cell">{t("sense.colChange")}</th>
                  <th className="hidden px-4 py-2.5 text-right font-medium sm:table-cell">{t("sense.colSaving")}</th>
                </tr>
              </thead>
              <tbody>
                {res.items.map((i) => (
                  <tr key={i.item} className="border-t border-stone-100 align-top">
                    <td className="px-4 py-3">
                      <p className="font-medium text-stone-900">{itemName(i.item)}</p>
                      <p className="mt-0.5 text-xs text-stone-500">{reason(i)}</p>
                      {/* Mobile: numbers in one line instead of extra columns */}
                      <p className="mt-1.5 text-xs font-medium text-stone-700 sm:hidden">
                        {t("sense.colNow")} {Math.round(i.avg_made_7d)} → {t("sense.colTomorrow")} <span className="text-brand-dark">{i.recommend}</span> · {rupee(i.monthly_saving)}
                      </p>
                    </td>
                    <td className="hidden px-2 py-3 text-right tabular-nums sm:table-cell">{Math.round(i.avg_made_7d)}</td>
                    <td className="hidden px-2 py-3 text-right font-semibold text-brand-dark tabular-nums sm:table-cell">{i.recommend}</td>
                    <td className={`hidden px-2 py-3 text-right font-medium tabular-nums sm:table-cell ${i.reduce_by > 0 ? "text-orange-700" : "text-stone-500"}`}>
                      {i.reduce_by > 0 ? `−${i.reduce_by}` : i.reduce_by < 0 ? `+${-i.reduce_by}` : "0"}
                    </td>
                    <td className="hidden px-4 py-3 text-right font-semibold tabular-nums sm:table-cell">{rupee(i.monthly_saving)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </Card>
          <p className="flex items-start gap-1.5 text-xs text-stone-500">
            <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden />
            <span>
              <span className="font-medium text-stone-700">{t("sense.howTitle")}</span> {t("sense.howBody")}
            </span>
          </p>
        </>
      )}
      <SalesLog summary={summary} onSaved={setSummary} />
    </div>
  );
}
