"use client";
// Pickup / delivery building blocks: slot progress, money breakdown, rider timeline and the checkout picker.
import { Bike, Building2, Check, CircleCheck, CircleX, Home, LocateFixed, Store, Users } from "lucide-react";
import { fmtTime, rupee } from "@/lib/format";
import { useI18n } from "@/lib/i18n";
import type { FulfilmentQuote, Rider, Slot } from "@/lib/types";
import { Badge, Button, Field, Input } from "./ui";

export function SlotProgress({ slot }: { slot: Slot }) {
  const { t } = useI18n();
  const pct = Math.min(100, Math.round((slot.joined / slot.min_orders) * 100));
  return (
    <div className="space-y-1.5" data-testid="slot-progress">
      <div className="h-2 overflow-hidden rounded-full bg-stone-200">
        <div className={`h-full rounded-full ${slot.status === "failed" ? "bg-red-400" : slot.status === "confirmed" ? "bg-brand" : "bg-accent"}`} style={{ width: `${pct}%` }} />
      </div>
      <p className="flex items-center gap-1 text-xs font-medium">
        {slot.status === "confirmed" ? (
          <span className="inline-flex items-center gap-1 text-brand-dark">
            <CircleCheck className="h-3.5 w-3.5" aria-hidden />
            {t("fulfil.slotConfirmed")} · {t("fulfil.slotProgress", { joined: slot.joined, min: slot.min_orders })}
          </span>
        ) : slot.status === "failed" ? (
          <span className="inline-flex items-center gap-1 text-red-600">
            <CircleX className="h-3.5 w-3.5" aria-hidden />
            {t("fulfil.slotFailed")}
          </span>
        ) : (
          <span className="text-orange-700">{t("fulfil.slotProgress", { joined: slot.joined, min: slot.min_orders })}</span>
        )}
      </p>
    </div>
  );
}

export function MoneyBreakdown({ bag, fee }: { bag: number; fee: number }) {
  const { t } = useI18n();
  return (
    <dl className="space-y-1 text-sm" data-testid="money">
      <div className="flex justify-between text-stone-600">
        <dt>{t("fulfil.bagPrice")}</dt>
        <dd className="tabular-nums">{rupee(bag)}</dd>
      </div>
      {fee > 0 && (
        <div className="flex justify-between text-stone-600">
          <dt>{t("fulfil.deliveryFee")}</dt>
          <dd className="tabular-nums" data-testid="money-fee">
            {rupee(fee)}
          </dd>
        </div>
      )}
      <div className="flex justify-between border-t border-stone-200 pt-1 font-semibold text-stone-900">
        <dt>{t("fulfil.total")}</dt>
        <dd className="tabular-nums" data-testid="money-total">
          {rupee(bag + fee)}
        </dd>
      </div>
    </dl>
  );
}

const STEPS = ["assigned", "picked_up", "delivered"] as const;

export function RiderTimeline({ rider }: { rider: Rider | null }) {
  const { t } = useI18n();
  const idx = rider ? STEPS.indexOf(rider.status) : -1;
  const labels = [t("orderInfo.riderAssigned"), t("orderInfo.riderPicked"), t("orderInfo.riderDelivered")];
  return (
    <div className="space-y-2" data-testid="rider">
      <p className="flex items-center gap-1.5 text-sm font-medium text-stone-800">
        <Bike className="h-4 w-4 text-stone-500" aria-hidden />
        {t("orderInfo.riderTitle")}
        {rider ? <span className="text-xs font-normal text-stone-500">· {rider.name}</span> : <span className="text-xs font-normal text-stone-500">· {t("orderInfo.riderNone")}</span>}
      </p>
      <ol className="flex items-center gap-1">
        {STEPS.map((s, i) => (
          <li key={s} className="flex flex-1 items-center gap-1">
            <span className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-[11px] font-semibold ${i <= idx ? "bg-brand text-white" : "bg-stone-200 text-stone-500"}`}>
              {i <= idx ? <Check className="h-3.5 w-3.5" aria-hidden /> : i + 1}
            </span>
            <span className={`truncate text-xs ${i <= idx ? "font-medium text-stone-900" : "text-stone-500"}`} data-testid={i === idx ? "rider-status" : undefined}>
              {labels[i]}
            </span>
          </li>
        ))}
      </ol>
      <p className="text-[11px] text-stone-400">{t("fulfil.partner")}</p>
    </div>
  );
}

export type Choice = {
  mode: "pickup" | "direct" | "slot";
  address: string;
  room: string;
  slotId: number | null;
  fallback: "pickup" | "refund";
  coords: { lat: number; lng: number } | null;
};

/** Pickup / Delivery choice. Renders nothing extra when delivery is off for the area (pickup only). */
export function FulfilmentPicker({
  quote,
  choice,
  onChange,
  onLocate,
  pickupHint,
}: {
  quote: FulfilmentQuote | null;
  choice: Choice;
  onChange: (c: Choice) => void;
  onLocate: () => void;
  pickupHint?: string; // Mystery Shop: "Collect at <Zaayo Point>"
}) {
  const { t } = useI18n();
  if (!quote) return null;
  if (!quote.delivery_available)
    return (
      <p className="flex items-start gap-2 rounded-xl bg-stone-50 p-3 text-xs text-stone-600" data-testid="pickup-only">
        <Store className="mt-0.5 h-4 w-4 shrink-0 text-stone-400" aria-hidden />
        <span>
          <span className="font-medium text-stone-800">{pickupHint || t("fulfil.pickupHint")}</span> {t("fulfil.pickupOnly")}
        </span>
      </p>
    );
  const set = (p: Partial<Choice>) => onChange({ ...choice, ...p });
  const delivery = choice.mode !== "pickup";
  const openSlots = quote.slots.filter((s) => s.status !== "failed");

  const option = (active: boolean, onClick: () => void, Icon: typeof Store, title: string, sub: string, right: string, testId: string) => (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      data-testid={testId}
      className={`flex items-start gap-3 rounded-xl border p-3 text-left transition ${active ? "border-brand bg-green-50 ring-1 ring-brand" : "border-stone-200 bg-white hover:bg-stone-50"}`}
    >
      <Icon className="mt-0.5 h-5 w-5 shrink-0 text-stone-600" aria-hidden />
      <span className="min-w-0 flex-1">
        <span className="block text-sm font-semibold text-stone-900">{title}</span>
        <span className="block text-xs text-stone-500">{sub}</span>
      </span>
      <span className="shrink-0 text-sm font-semibold text-stone-800">{right}</span>
    </button>
  );

  return (
    <div className="space-y-3" data-testid="fulfilment">
      <p className="text-sm font-medium text-stone-800">{t("fulfil.title")}</p>
      <div className="grid gap-2 sm:grid-cols-2">
        {option(!delivery, () => set({ mode: "pickup" }), Store, t("fulfil.pickup"), pickupHint || t("fulfil.pickupHint"), t("fulfil.pickupFree"), "choose-pickup")}
        {option(delivery, () => set({ mode: openSlots.length ? "slot" : "direct" }), Bike, t("fulfil.delivery"), t("fulfil.deliveryHint"), `+${rupee(quote.fee)}`, "choose-delivery")}
      </div>

      {delivery && (
        <div className="space-y-3 rounded-xl border border-stone-200 bg-stone-50 p-3">
          {openSlots.length > 0 && (
            <div className="grid grid-cols-2 gap-1 rounded-lg bg-stone-200/70 p-1 text-sm font-medium" role="tablist">
              {(["slot", "direct"] as const).map((m) => (
                <button
                  key={m}
                  type="button"
                  role="tab"
                  aria-selected={choice.mode === m}
                  onClick={() => set({ mode: m })}
                  data-testid={`mode-${m}`}
                  className={`flex items-center justify-center gap-1.5 rounded-md py-1.5 ${choice.mode === m ? "bg-white text-stone-900 shadow-sm" : "text-stone-600"}`}
                >
                  {m === "slot" ? <Building2 className="h-4 w-4" aria-hidden /> : <Home className="h-4 w-4" aria-hidden />}
                  {t(m === "slot" ? "fulfil.slot" : "fulfil.direct")}
                </button>
              ))}
            </div>
          )}

          {choice.mode === "direct" && (
            <div className="space-y-2">
              <Field label={t("fulfil.address")} htmlFor="addr">
                <Input id="addr" value={choice.address} placeholder={t("fulfil.addressPlaceholder")} onChange={(e) => set({ address: e.target.value })} data-testid="delivery-address" />
              </Field>
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-stone-500">
                <Button type="button" variant="secondary" size="sm" icon={LocateFixed} onClick={onLocate}>
                  {t("fulfil.useLocation")}
                </Button>
                <span>{t("fulfil.distance", { km: quote.distance_km })}</span>
              </div>
              {!quote.in_range && <p className="text-xs font-medium text-red-600">{t("fulfil.tooFar", { km: quote.max_km })}</p>}
            </div>
          )}

          {choice.mode === "slot" && (
            <div className="space-y-2">
              <p className="text-xs font-medium text-stone-600">{t("fulfil.slotsTitle")}</p>
              {openSlots.map((s) => (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => set({ slotId: s.id })}
                  aria-pressed={choice.slotId === s.id}
                  data-testid="slot-option"
                  className={`w-full space-y-2 rounded-xl border bg-white p-3 text-left ${choice.slotId === s.id ? "border-brand ring-1 ring-brand" : "border-stone-200"}`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <span className="min-w-0">
                      <span className="flex items-center gap-1.5 text-sm font-semibold text-stone-900">
                        <Users className="h-4 w-4 text-stone-500" aria-hidden />
                        {s.name}
                      </span>
                      <span className="block text-xs text-stone-500">{t("fulfil.slotAt", { time: fmtTime(s.slot_at), cutoff: fmtTime(s.cutoff_at) })}</span>
                    </span>
                    {s.fee !== undefined && <Badge tone="neutral">+{rupee(s.fee)}</Badge>}
                  </div>
                  <SlotProgress slot={s} />
                </button>
              ))}
              <Field label={t("fulfil.roomLabel")} htmlFor="room">
                <Input id="room" value={choice.room} placeholder={t("fulfil.roomPlaceholder")} onChange={(e) => set({ room: e.target.value })} data-testid="slot-room" />
              </Field>
              {choice.slotId && (
                <fieldset className="space-y-1.5">
                  <legend className="text-xs font-medium text-stone-600">
                    {t("fulfil.fallbackTitle", { cutoff: fmtTime(openSlots.find((s) => s.id === choice.slotId)?.cutoff_at) })}
                  </legend>
                  {(["pickup", "refund"] as const).map((f) => (
                    <label key={f} className="flex items-center gap-2 text-sm text-stone-700">
                      <input type="radio" name="fallback" checked={choice.fallback === f} onChange={() => set({ fallback: f })} className="h-4 w-4 accent-green-600" data-testid={`fallback-${f}`} />
                      {t(f === "pickup" ? "fulfil.fallbackPickup" : "fulfil.fallbackRefund")}
                    </label>
                  ))}
                </fieldset>
              )}
            </div>
          )}
          <p className="text-[11px] text-stone-500">{t("fulfil.feeRule", { base: quote.base_fee, perKm: quote.per_km })}</p>
        </div>
      )}
    </div>
  );
}

/** Fee for the current choice (0 for pickup). */
export function feeFor(quote: FulfilmentQuote | null, choice: Choice): number {
  if (!quote || !quote.delivery_available || choice.mode === "pickup") return 0;
  if (choice.mode === "slot") return quote.slots.find((s) => s.id === choice.slotId)?.fee ?? 0;
  return quote.fee;
}
