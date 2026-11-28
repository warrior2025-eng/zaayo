"use client";
// Demo admin panel: delivery pilot on/off for the hostel area, batch slots with progress and a "run cut-off" button.
import { Bike, Info, Timer } from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { api } from "@/lib/api";
import { fmtTime } from "@/lib/format";
import { useErrorText, useI18n } from "@/lib/i18n";
import type { Slot } from "@/lib/types";
import { SlotProgress } from "./Delivery";
import { Alert, Button, Card, DemoBadge } from "./ui";

type State = { area: { id: number; name: string; delivery_enabled: boolean } | null; slots: Slot[]; bag_id: number | null };

export default function DemoDeliveryPanel() {
  const { t } = useI18n();
  const errText = useErrorText();
  const [s, setS] = useState<State | null>(null);
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");

  const load = useCallback(() => {
    api<State>("/demo/delivery").then(setS).catch((e) => setError(errText(e)));
  }, [errText]);
  useEffect(() => {
    load();
    const iv = setInterval(load, 15000);
    return () => clearInterval(iv);
  }, [load]);

  const run = async (key: string, fn: () => Promise<unknown>) => {
    setBusy(key);
    setError("");
    try {
      await fn();
      load();
    } catch (e) {
      setError(errText(e));
    }
    setBusy("");
  };

  if (!s?.area) return null;
  const on = s.area.delivery_enabled;
  const area = s.area.name;

  return (
    <Card className="space-y-4" data-testid="demo-delivery">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-start gap-3">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-sky-50 text-sky-700">
            <Bike className="h-5 w-5" aria-hidden />
          </span>
          <div>
            <p className="flex items-center gap-2 font-semibold text-stone-900">
              {t("demoDelivery.title")} <DemoBadge />
            </p>
            <p className="text-sm text-stone-500" data-testid="delivery-state">
              {on ? t("demoDelivery.on", { area }) : t("demoDelivery.off")}
            </p>
          </div>
        </div>
        <Button
          variant={on ? "secondary" : "primary"}
          size="sm"
          onClick={() => run("toggle", () => api("/demo/delivery", { body: { enabled: !on } }))}
          loading={busy === "toggle"}
          data-testid="delivery-toggle"
        >
          {on ? t("demoDelivery.disable") : t("demoDelivery.enable")}
        </Button>
      </div>
      <p className="text-sm text-stone-600">{t("demoDelivery.body", { area })}</p>
      <p className="flex items-start gap-1.5 text-xs text-stone-500">
        <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden />
        {t("demoDelivery.rule")}
      </p>
      {on && (
        <div className="space-y-2">
          {s.slots.map((slot) => (
            <div key={slot.id} className="space-y-2 rounded-xl border border-stone-200 p-3" data-testid="demo-slot">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <p className="text-sm font-semibold text-stone-900">{slot.name}</p>
                  <p className="flex items-center gap-1 text-xs text-stone-500">
                    <Timer className="h-3.5 w-3.5" aria-hidden />
                    {t("fulfil.slotAt", { time: fmtTime(slot.slot_at), cutoff: fmtTime(slot.cutoff_at) })}
                  </p>
                </div>
                {slot.status === "open" && (
                  <Button variant="secondary" size="sm" onClick={() => run(`c${slot.id}`, () => api(`/demo/slots/${slot.id}/cutoff`, { method: "POST" }))} loading={busy === `c${slot.id}`} data-testid="slot-cutoff">
                    {t("demoDelivery.cutoff")}
                  </Button>
                )}
              </div>
              <SlotProgress slot={slot} />
            </div>
          ))}
          {s.bag_id && (
            <Link href={`/bag/${s.bag_id}`} className="inline-block text-sm font-medium text-brand-dark underline underline-offset-2" data-testid="demo-book-link">
              {t("demoDelivery.book", { area })}
            </Link>
          )}
        </div>
      )}
      {error && <Alert>{error}</Alert>}
    </Card>
  );
}
