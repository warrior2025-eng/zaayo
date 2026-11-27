"use client";
// Booking success: bada QR + order id. Shop pe ye QR dikhana hai.
import Link from "next/link";
import { useParams } from "next/navigation";
import { QRCodeSVG } from "qrcode.react";
import { useEffect, useState } from "react";
import { DemoTag, ErrorBox, Loading } from "@/components/bits";
import { api } from "@/lib/api";
import { fmtTime, rupee } from "@/lib/format";
import type { Order } from "@/lib/types";

export default function OrderPage() {
  const { id } = useParams<{ id: string }>();
  const [order, setOrder] = useState<Order | null>(null);
  const [error, setError] = useState("");
  const [isNew, setIsNew] = useState(false);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    setIsNew(new URLSearchParams(window.location.search).has("new"));
    const load = () =>
      api<Order>(`/orders/${id}`)
        .then(setOrder)
        .catch((e) => setError(e.message));
    load();
    const t = setInterval(load, 10000); // shop verify kare to status yahan bhi badle
    return () => clearInterval(t);
  }, [id]);

  if (error) return <ErrorBox error={error} />;
  if (!order) return <Loading />;

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(order.qr_token);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {}
  };

  return (
    <div className="mx-auto max-w-sm space-y-4 text-center">
      {isNew && order.status === "paid" && (
        <div className="rounded-2xl bg-brand-light p-3 font-bold text-brand-dark">✅ Payment successful! <DemoTag>Demo</DemoTag></div>
      )}
      <div className="card">
        <p className="text-sm text-stone-500">Order #{order.id}</p>
        <h1 className="text-lg font-extrabold">{order.bag?.title}</h1>
        <p className="text-sm text-stone-600">{order.shop?.name}</p>

        <div className={`mx-auto my-4 w-fit rounded-2xl border-4 p-3 ${order.status === "picked" ? "border-stone-300 opacity-40" : "border-brand"}`}>
          <QRCodeSVG value={order.qr_token} size={240} level="M" />
        </div>
        <button onClick={copy} className="font-mono text-2xl font-extrabold tracking-widest text-stone-800" title="Copy">
          {order.qr_token}
        </button>
        <p className="text-xs text-stone-400">{copied ? "Copied ✓" : "Tap karke copy karo"}</p>

        <div className="mt-4 grid grid-cols-3 gap-2 rounded-xl bg-stone-50 p-3 text-xs">
          <div>
            <p className="text-stone-500">Qty</p>
            <p className="font-bold">{order.qty}</p>
          </div>
          <div>
            <p className="text-stone-500">Paid</p>
            <p className="font-bold">{rupee(order.amount)}</p>
          </div>
          <div>
            <p className="text-stone-500">Pickup</p>
            <p className="font-bold">
              {fmtTime(order.bag?.pickup_start)}–{fmtTime(order.bag?.pickup_end)}
            </p>
          </div>
        </div>
        <p
          className={`mt-3 rounded-lg p-2 text-sm font-semibold ${
            order.status === "picked" ? "bg-brand-light text-brand-dark" : order.status === "refunded" ? "bg-red-50 text-red-700" : "bg-amber-50 text-amber-800"
          }`}
        >
          {order.status === "paid" ? "Shop pe ye QR dikhao 👆" : order.status_label}
        </p>
        <p className="mt-2 text-xs text-stone-500">📍 {order.shop?.address}</p>
      </div>
      <Link href="/orders" className="btn-ghost w-full">
        Mere orders {order.status === "picked" && !order.rating ? "→ rating do ⭐" : ""}
      </Link>
    </div>
  );
}
