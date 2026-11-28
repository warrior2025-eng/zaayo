"use client";
// Customer orders + rating after pickup (Trust Score comes from these ratings)
import { QrCode, ReceiptText, Star, XCircle } from "lucide-react";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { Alert, Badge, Button, ButtonLink, Card, EmptyState, LoadingCards, PageTitle } from "@/components/ui";
import { api } from "@/lib/api";
import { useSession } from "@/lib/auth";
import { fmtDate, fmtTime, rupee } from "@/lib/format";
import { useErrorText, useI18n } from "@/lib/i18n";
import { shopTitle } from "@/lib/shop";
import type { Order } from "@/lib/types";

function Stars({ value }: { value: number }) {
  return (
    <span className="inline-flex" aria-label={`${value}/5`}>
      {[1, 2, 3, 4, 5].map((n) => (
        <Star key={n} className={`h-4 w-4 ${n <= value ? "fill-amber-400 text-amber-400" : "text-stone-300"}`} aria-hidden />
      ))}
    </span>
  );
}

function RateBox({ order, phone, onDone }: { order: Order; phone: string; onDone: () => void }) {
  const { t } = useI18n();
  const errText = useErrorText();
  const [stars, setStars] = useState(5);
  const [onTime, setOnTime] = useState(true);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const submit = async () => {
    setBusy(true);
    try {
      await api(`/orders/${order.id}/rate`, { body: { rating: stars, on_time: onTime, customer_phone: phone } });
      onDone();
    } catch (e) {
      setErr(errText(e));
    }
    setBusy(false);
  };
  return (
    <div className="mt-3 space-y-2 rounded-xl bg-stone-50 p-3" data-testid="rate-box">
      <p className="text-sm font-medium">{t("orders.rateTitle")}</p>
      <div className="flex gap-1">
        {[1, 2, 3, 4, 5].map((n) => (
          <button key={n} onClick={() => setStars(n)} aria-label={t("orders.star", { n })} className="rounded p-0.5">
            <Star className={`h-6 w-6 ${n <= stars ? "fill-amber-400 text-amber-400" : "text-stone-300"}`} aria-hidden />
          </button>
        ))}
      </div>
      <label className="flex items-center gap-2 text-sm text-stone-700">
        <input type="checkbox" checked={onTime} onChange={(e) => setOnTime(e.target.checked)} className="h-4 w-4 accent-green-600" />
        {t("orders.onTime")}
      </label>
      {err && <Alert>{err}</Alert>}
      <Button size="sm" className="w-full" onClick={submit} loading={busy} data-testid="rate-submit">
        {t("orders.submit")}
      </Button>
    </div>
  );
}

export default function OrdersPage() {
  const [session, ready] = useSession();
  const { t, locale } = useI18n();
  const errText = useErrorText();
  const router = useRouter();
  const [orders, setOrders] = useState<Order[] | null>(null);
  const [error, setError] = useState("");
  const [msg, setMsg] = useState("");
  const [busyId, setBusyId] = useState<number | null>(null);

  useEffect(() => {
    if (ready && session?.role !== "customer") router.replace("/login?role=customer&next=/orders");
  }, [ready, session, router]);

  const load = useCallback(() => {
    if (!session || session.role !== "customer") return;
    api<{ orders: Order[] }>("/orders", { auth: true })
      .then((d) => setOrders(d.orders))
      .catch((e) => setError(errText(e)));
  }, [session, errText]);

  useEffect(() => {
    load();
    const iv = setInterval(load, 15000); // shop verifies -> status updates here
    return () => clearInterval(iv);
  }, [load]);

  const cancel = async (o: Order) => {
    if (!session || !confirm(t("cancelOrder.confirm"))) return;
    setBusyId(o.id);
    setMsg("");
    try {
      await api(`/orders/${o.id}/cancel`, { body: { customer_phone: session.phone } });
      setMsg(t("cancelOrder.done"));
      load();
    } catch (e) {
      setError(errText(e));
    }
    setBusyId(null);
  };

  if (!ready || session?.role !== "customer") return <LoadingCards count={2} />;

  return (
    <div className="mx-auto max-w-xl space-y-4">
      <PageTitle title={t("orders.title")} />
      {error && <Alert onRetry={load}>{error}</Alert>}
      {msg && (
        <Alert tone="green">
          <span data-testid="order-msg">{msg}</span>
        </Alert>
      )}
      {orders === null && !error && <LoadingCards count={2} />}
      {orders?.length === 0 && <EmptyState icon={ReceiptText} title={t("orders.empty")} action={<ButtonLink href="/">{t("orders.browse")}</ButtonLink>} />}
      {orders?.map((o) => (
        <Card key={o.id} data-testid="order-card">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <p className="text-xs text-stone-500">
                #{o.id} · {fmtDate(o.created_at, locale)} {fmtTime(o.created_at)}
                {o.shop && ` · ${o.shop.anonymous ? `${shopTitle(o.shop, t)} (${o.shop.code})` : o.shop.name}`}
              </p>
              <p className="font-semibold text-stone-900">
                {o.qty} × {o.bag?.title}
              </p>
              <p className="text-sm text-stone-600">
                {rupee(o.amount)}
                {o.delivery_fee > 0 && <span className="text-xs text-stone-500"> ({t("fulfil.deliveryFee")} {rupee(o.delivery_fee)})</span>}
              </p>
              <p className="mt-1 flex flex-wrap items-center gap-1.5 text-xs text-stone-500" data-testid="order-fulfil">
                <Badge tone={o.fulfilment === "delivery" ? "blue" : "neutral"}>
                  {t(o.fulfilment === "delivery" ? "fulfil.delivery" : o.handover === "point" ? "point.pickupAt" : "fulfil.pickup")}
                </Badge>
                {o.handover === "point" && o.point && <span data-testid="order-point">{o.point.name}</span>}
                {o.slot && <span>{o.slot.name} · {o.slot.status === "open" ? t("fulfil.slotProgress", { joined: o.slot.joined, min: o.slot.min_orders }) : t(o.slot.status === "confirmed" ? "fulfil.slotConfirmed" : "fulfil.slotFailed")}</span>}
                {o.rider && <span>· {t("orderInfo.riderTitle")}: {t(o.rider.status === "assigned" ? "orderInfo.riderAssigned" : o.rider.status === "picked_up" ? "orderInfo.riderPicked" : "orderInfo.riderDelivered")}</span>}
              </p>
            </div>
            <Badge tone={o.status === "picked" ? "green" : o.status === "refunded" ? "red" : "amber"}>{t(`status.${o.status}`)}</Badge>
          </div>
          {o.status === "paid" && (
            <div className="mt-3 grid gap-2 sm:grid-cols-[1fr_auto]">
              <ButtonLink href={`/order/${o.id}`} variant="secondary" size="sm" icon={QrCode}>
                {t("orders.showQr")} · <span className="font-mono">{o.qr_token}</span>
              </ButtonLink>
              {o.bag && new Date(o.bag.pickup_end) > new Date() && (
                <Button variant="danger" size="sm" icon={XCircle} onClick={() => cancel(o)} loading={busyId === o.id} data-testid="cancel-order">
                  {t("cancelOrder.button")}
                </Button>
              )}
            </div>
          )}
          {o.status === "picked" && o.rating === null && <RateBox order={o} phone={session.phone} onDone={load} />}
          {o.rating !== null && (
            <p className="mt-2 flex items-center gap-2 text-sm" data-testid="rated">
              <Stars value={o.rating} />
              <span className="text-xs text-stone-500">{o.on_time ? t("orders.onTimeYes") : t("orders.onTimeNo")}</span>
            </p>
          )}
        </Card>
      ))}
    </div>
  );
}
