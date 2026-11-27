"use client";
// Booking success: big QR + order id. The customer shows this at the shop.
import { CheckCircle2, Copy, MapPin } from "lucide-react";
import { useParams } from "next/navigation";
import { QRCodeSVG } from "qrcode.react";
import { useEffect, useState } from "react";
import { Alert, Badge, ButtonLink, Card, LoadingCards } from "@/components/ui";
import { api } from "@/lib/api";
import { fmtTime, rupee } from "@/lib/format";
import { useErrorText, useI18n } from "@/lib/i18n";
import type { Order } from "@/lib/types";

export default function OrderPage() {
  const { id } = useParams<{ id: string }>();
  const { t } = useI18n();
  const errText = useErrorText();
  const [order, setOrder] = useState<Order | null>(null);
  const [error, setError] = useState("");
  const [isNew, setIsNew] = useState(false);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    setIsNew(new URLSearchParams(window.location.search).has("new"));
    const load = () =>
      api<Order>(`/orders/${id}`)
        .then(setOrder)
        .catch((e) => setError(errText(e)));
    load();
    const iv = setInterval(load, 10000); // shop verifies -> status updates here too
    return () => clearInterval(iv);
  }, [id, errText]);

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
  const tone = order.status === "picked" ? "green" : order.status === "refunded" ? "red" : "amber";

  return (
    <div className="mx-auto max-w-sm space-y-4 text-center">
      {isNew && order.status === "paid" && (
        <div className="flex items-center justify-center gap-2 rounded-2xl border border-green-200 bg-green-50 p-3 font-semibold text-green-800" data-testid="pay-success">
          <CheckCircle2 className="h-5 w-5" aria-hidden />
          {t("order.success")}
          <Badge tone="orange">{t("pay.demo")}</Badge>
        </div>
      )}
      <Card>
        <p className="text-sm text-stone-500" data-testid="order-number">
          {t("order.number", { id: order.id })}
        </p>
        <h1 className="text-lg font-semibold text-stone-900">{order.bag?.title}</h1>
        <p className="text-sm text-stone-500">{order.shop?.name}</p>

        <div className={`mx-auto my-5 w-fit rounded-2xl border-2 bg-white p-3 ${order.status === "picked" ? "border-stone-200 opacity-40" : "border-brand"}`}>
          <QRCodeSVG value={order.qr_token} size={232} level="M" />
        </div>
        <button onClick={copy} className="inline-flex items-center gap-2 font-mono text-2xl font-bold tracking-widest text-stone-900" data-testid="qr-token">
          {order.qr_token}
          <Copy className="h-4 w-4 text-stone-400" aria-hidden />
        </button>
        <p className="text-xs text-stone-400">{copied ? t("common.copied") : t("common.tapToCopy")}</p>

        <div className="mt-4 grid grid-cols-3 divide-x divide-stone-200 rounded-xl bg-stone-50 py-3 text-xs">
          <div>
            <p className="text-stone-500">{t("order.qty")}</p>
            <p className="font-semibold">{order.qty}</p>
          </div>
          <div>
            <p className="text-stone-500">{t("order.paid")}</p>
            <p className="font-semibold">{rupee(order.amount)}</p>
          </div>
          <div>
            <p className="text-stone-500">{t("order.pickup")}</p>
            <p className="font-semibold">
              {fmtTime(order.bag?.pickup_start)}–{fmtTime(order.bag?.pickup_end)}
            </p>
          </div>
        </div>
        <div className="mt-3">
          <Badge tone={tone} className="!px-3 !py-1 !text-sm" >
            <span data-testid="order-status">{order.status === "paid" ? t("order.showQr") : t(`status.${order.status}`)}</span>
          </Badge>
        </div>
        <p className="mt-3 flex items-center justify-center gap-1 text-xs text-stone-500">
          <MapPin className="h-3.5 w-3.5" aria-hidden />
          {order.shop?.address}
        </p>
      </Card>
      <ButtonLink href="/orders" variant="secondary" className="w-full">
        {order.status === "picked" && !order.rating ? `${t("order.myOrders")} · ${t("order.rateHint")}` : t("order.myOrders")}
      </ButtonLink>
    </div>
  );
}
