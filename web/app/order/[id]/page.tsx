"use client";
// After payment: the shop is revealed (name, address, pin, directions), the QR, money breakdown,
// and for delivery the batch slot status and the partner rider steps.
import { Bike, CheckCircle2, Copy, Navigation, SearchX, Store } from "lucide-react";
import dynamic from "next/dynamic";
import { useParams } from "next/navigation";
import { QRCodeSVG } from "qrcode.react";
import { useCallback, useEffect, useState } from "react";
import { MoneyBreakdown, RiderTimeline, SlotProgress } from "@/components/Delivery";
import { Alert, Badge, Button, ButtonLink, Card, EmptyState, LoadingCards, Skeleton } from "@/components/ui";
import { ApiError, api } from "@/lib/api";
import { fmtTime } from "@/lib/format";
import { useErrorText, useI18n } from "@/lib/i18n";
import type { Order } from "@/lib/types";

const PinMap = dynamic(() => import("@/components/PinMap"), { ssr: false, loading: () => <Skeleton className="h-40 w-full rounded-xl" /> });

export default function OrderPage() {
  const { id } = useParams<{ id: string }>();
  const { t } = useI18n();
  const errText = useErrorText();
  const [order, setOrder] = useState<Order | null>(null);
  const [error, setError] = useState("");
  const [gone, setGone] = useState(false);
  const [isNew, setIsNew] = useState(false);
  const [copied, setCopied] = useState(false);
  const [busy, setBusy] = useState(false);

  const load = useCallback(() => {
    api<Order>(`/orders/${id}`, { auth: true })
      .then(setOrder)
      .catch((e) => {
        if (e instanceof ApiError && e.status === 404) setGone(true);
        setError(errText(e));
      });
  }, [id, errText]);

  useEffect(() => {
    setIsNew(new URLSearchParams(window.location.search).has("new"));
    load();
    const iv = setInterval(load, 10000); // shop verifies / slot fills -> updates here too
    return () => clearInterval(iv);
  }, [load]);

  if (gone && !order)
    return (
      <div data-testid="order-gone">
        <EmptyState icon={SearchX} title={t("order.goneTitle")} body={t("order.goneBody")} action={<ButtonLink href="/orders">{t("order.myOrders")}</ButtonLink>} />
      </div>
    );
  if (error && !order) return <Alert>{error}</Alert>;
  if (!order) return <LoadingCards count={1} />;

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(order.qr_token);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      /* clipboard blocked: the code is still visible */
    }
  };
  const nextRider = async () => {
    setBusy(true);
    try {
      setOrder(await api<Order>(`/orders/${order.id}/rider/next`, { method: "POST", auth: true }));
    } catch (e) {
      setError(errText(e));
    }
    setBusy(false);
  };

  const tone = order.status === "picked" ? "green" : order.status === "refunded" ? "red" : "amber";
  const slotFailed = order.slot?.status === "failed";
  const shop = order.shop;

  return (
    <div className="mx-auto max-w-sm space-y-4">
      {isNew && order.status === "paid" && (
        <div className="flex items-center justify-center gap-2 rounded-2xl border border-green-200 bg-green-50 p-3 font-semibold text-green-800" data-testid="pay-success">
          <CheckCircle2 className="h-5 w-5" aria-hidden />
          {t("order.success")}
          <Badge tone="orange">{t("pay.demo")}</Badge>
        </div>
      )}

      <Card className="text-center">
        <p className="text-sm text-stone-500" data-testid="order-number">
          {t("order.number", { id: order.id })}
        </p>
        <h1 className="text-lg font-semibold text-stone-900">{order.bag?.title}</h1>
        <div className="mt-1 flex justify-center">
          <Badge tone={order.fulfilment === "delivery" ? "blue" : "neutral"}>
            {order.fulfilment === "delivery" ? <Bike className="h-3 w-3" aria-hidden /> : <Store className="h-3 w-3" aria-hidden />}
            <span data-testid="order-fulfilment">{t(order.fulfilment === "delivery" ? "fulfil.delivery" : "fulfil.pickup")}</span>
          </Badge>
        </div>

        <div className={`mx-auto my-5 w-fit rounded-2xl border-2 bg-white p-3 ${order.status === "picked" ? "border-stone-200 opacity-40" : "border-brand"}`}>
          <QRCodeSVG value={order.qr_token} size={220} level="M" />
        </div>
        <button onClick={copy} className="inline-flex items-center gap-2 font-mono text-2xl font-bold tracking-widest text-stone-900" data-testid="qr-token">
          {order.qr_token}
          <Copy className="h-4 w-4 text-stone-400" aria-hidden />
        </button>
        <p className="text-xs text-stone-400">{copied ? t("common.copied") : t("common.tapToCopy")}</p>
        <div className="mt-3">
          <Badge tone={tone} className="!px-3 !py-1 !text-sm">
            <span data-testid="order-status">{order.status === "paid" ? t("order.showQr") : t(`status.${order.status}`)}</span>
          </Badge>
        </div>
      </Card>

      {/* Shop revealed after payment */}
      {shop && (
        <Card className="space-y-3" data-testid="shop-reveal">
          <div>
            <p className="text-xs font-medium uppercase tracking-wide text-stone-500">{t("orderInfo.yourShop")}</p>
            <p className="text-lg font-semibold text-stone-900" data-testid="revealed-name">
              {shop.name}
            </p>
            <p className="text-sm text-stone-600">{shop.address}</p>
            <p className="text-xs text-stone-500">{t("bag.fssai", { no: shop.fssai_no })}</p>
          </div>
          <PinMap lat={shop.lat} lng={shop.lng} />
          <a
            href={`https://www.openstreetmap.org/directions?to=${shop.lat}%2C${shop.lng}`}
            target="_blank"
            rel="noreferrer"
            className="inline-flex h-10 w-full items-center justify-center gap-2 rounded-xl border border-stone-300 bg-white text-sm font-semibold text-stone-800 hover:bg-stone-50"
          >
            <Navigation className="h-4 w-4" aria-hidden />
            {t("orderInfo.directions")}
          </a>
          <p className="text-xs text-stone-500">
            {t("order.pickup")}: {fmtTime(order.bag?.pickup_start)}–{fmtTime(order.bag?.pickup_end)}
          </p>
        </Card>
      )}

      <Card className="space-y-3">
        <MoneyBreakdown bag={order.bag_amount} fee={order.delivery_fee} />
        {order.fulfilment === "delivery" && order.delivery_address && (
          <p className="text-sm text-stone-600">
            <span className="font-medium text-stone-800">{t("orderInfo.deliverTo")}:</span> {order.delivery_address}
          </p>
        )}
        {order.slot && (
          <div className="space-y-2 rounded-xl bg-stone-50 p-3">
            <p className="text-sm font-medium text-stone-800">
              {order.slot.name} · {fmtTime(order.slot.slot_at)}
            </p>
            <SlotProgress slot={order.slot} />
            {order.slot.status === "open" && <p className="text-xs text-stone-500">{t("orderInfo.slotPending")}</p>}
            {slotFailed && (
              <Alert tone="amber">
                <span data-testid="slot-fallback">{order.slot_fallback === "refund" ? t("orderInfo.fellBackRefund") : t("orderInfo.fellBackPickup")}</span>
              </Alert>
            )}
          </div>
        )}
        {order.fulfilment === "delivery" && (
          <>
            <RiderTimeline rider={order.rider} />
            {order.rider && order.rider.status !== "delivered" && (
              <Button variant="secondary" size="sm" className="w-full" icon={Bike} onClick={nextRider} loading={busy} data-testid="rider-next">
                {t("orderInfo.riderNext")}
              </Button>
            )}
          </>
        )}
      </Card>
      {error && <Alert>{error}</Alert>}

      <ButtonLink href="/orders" variant="secondary" className="w-full">
        {order.status === "picked" && !order.rating ? `${t("order.myOrders")} · ${t("order.rateHint")}` : t("order.myOrders")}
      </ButtonLink>
    </div>
  );
}
