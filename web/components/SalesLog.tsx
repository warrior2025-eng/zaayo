"use client";
// "Log today's sales": what the shop made and sold today. ZaayoSense learns from this history.
import { ClipboardList, Plus, Trash2 } from "lucide-react";
import { useEffect, useState } from "react";
import { api } from "@/lib/api";
import { useErrorText, useI18n } from "@/lib/i18n";
import { Alert, Button, Card, Input } from "./ui";

export type SalesSummary = { days: number; last_date: string | null; items: string[]; prices: Record<string, number>; enough: boolean };
type Row = { item: string; made: string; sold: string; price: string };

export default function SalesLog({ summary, onSaved }: { summary: SalesSummary | null; onSaved: (s: SalesSummary) => void }) {
  const { t, has } = useI18n();
  const errText = useErrorText();
  const label = (k: string) => (has(`sense.items.${k}`) ? t(`sense.items.${k}`) : k);
  const [rows, setRows] = useState<Row[]>([{ item: "", made: "", sold: "", price: "" }]);
  const [msg, setMsg] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  // Pre-fill the shop's known items + last prices once the summary arrives
  useEffect(() => {
    if (summary?.items.length) setRows(summary.items.slice(0, 8).map((i) => ({ item: label(i), made: "", sold: "", price: String(summary.prices[i] ?? "") })));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [summary?.items.join("|")]);

  const set = (i: number, k: keyof Row, v: string) => setRows((r) => r.map((row, j) => (j === i ? { ...row, [k]: v } : row)));

  const save = async () => {
    const filled = rows.filter((r) => r.item.trim() && r.made !== "");
    if (!filled.length) return;
    setBusy(true);
    setError("");
    setMsg("");
    try {
      const s = await api<SalesSummary & { saved: number }>("/shop/sales", {
        auth: true,
        body: { rows: filled.map((r) => ({ item: r.item.trim(), made_qty: Number(r.made) || 0, sold_qty: Number(r.sold) || 0, unit_price: Number(r.price) || 0 })) },
      });
      setMsg(t("sales.saved", { n: s.saved }));
      onSaved(s);
    } catch (e) {
      setError(errText(e));
    }
    setBusy(false);
  };

  return (
    <Card className="space-y-3" data-testid="sales-log">
      <div className="flex items-start gap-3">
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-stone-100 text-stone-600">
          <ClipboardList className="h-5 w-5" aria-hidden />
        </span>
        <div>
          <p className="font-semibold text-stone-900">{t("sales.title")}</p>
          <p className="text-sm text-stone-500">{t("sales.subtitle")}</p>
        </div>
      </div>
      <div className="space-y-2">
        <div className="hidden grid-cols-[1.6fr_1fr_1fr_1fr_auto] gap-2 px-1 text-xs font-medium text-stone-500 sm:grid">
          <span>{t("sales.item")}</span>
          <span>{t("sales.made")}</span>
          <span>{t("sales.sold")}</span>
          <span>{t("sales.price")}</span>
          <span className="w-9" />
        </div>
        {rows.map((r, i) => (
          <div key={i} className="grid grid-cols-3 gap-2 rounded-xl bg-stone-50 p-2 sm:grid-cols-[1.6fr_1fr_1fr_1fr_auto] sm:bg-transparent sm:p-0">
            <Input className="col-span-3 sm:col-span-1" placeholder={t("sales.item")} value={r.item} onChange={(e) => set(i, "item", e.target.value)} aria-label={t("sales.item")} data-testid="sales-item" />
            <Input type="number" min={0} placeholder={t("sales.made")} value={r.made} onChange={(e) => set(i, "made", e.target.value)} aria-label={t("sales.made")} data-testid="sales-made" />
            <Input type="number" min={0} placeholder={t("sales.sold")} value={r.sold} onChange={(e) => set(i, "sold", e.target.value)} aria-label={t("sales.sold")} data-testid="sales-sold" />
            <div className="flex gap-2">
              <Input type="number" min={0} placeholder={t("sales.price")} value={r.price} onChange={(e) => set(i, "price", e.target.value)} aria-label={t("sales.price")} data-testid="sales-price" />
              <Button variant="ghost" size="sm" className="!w-9 shrink-0 !px-0 sm:hidden" icon={Trash2} aria-label={t("sales.remove")} onClick={() => setRows((x) => x.filter((_, j) => j !== i))} />
            </div>
            <Button variant="ghost" size="sm" className="hidden !w-9 !px-0 sm:inline-flex" icon={Trash2} aria-label={t("sales.remove")} onClick={() => setRows((x) => x.filter((_, j) => j !== i))} />
          </div>
        ))}
      </div>
      <div className="flex flex-wrap gap-2">
        <Button variant="secondary" size="sm" icon={Plus} onClick={() => setRows((x) => [...x, { item: "", made: "", sold: "", price: "" }])}>
          {t("sales.add")}
        </Button>
        <Button size="sm" onClick={save} loading={busy} data-testid="sales-save">
          {t("sales.save")}
        </Button>
      </div>
      {msg && (
        <Alert tone="green">
          <span data-testid="sales-msg">{msg}</span>
        </Alert>
      )}
      {error && <Alert>{error}</Alert>}
    </Card>
  );
}
