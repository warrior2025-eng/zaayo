"use client";
// Customer ke orders + pickup ke baad rating (Trust Score isi se banta hai)
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { ErrorBox, Loading } from "@/components/bits";
import { api } from "@/lib/api";
import { useSession } from "@/lib/auth";
import { fmtDate, fmtTime, rupee } from "@/lib/format";
import type { Order } from "@/lib/types";

function RateBox({ order, phone, onDone }: { order: Order; phone: string; onDone: () => void }) {
  const [stars, setStars] = useState(5);
  const [onTime, setOnTime] = useState(true);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const submit = async () => {
    setBusy(true);
    try {
      await api(`/orders/${order.id}/rate`, { body: { rating: stars, on_time: onTime, customer_phone: phone } });
      onDone();
    } catch (e: any) {
      setErr(e.message);
    }
    setBusy(false);
  };
  return (
    <div className="mt-3 rounded-xl bg-amber-50 p-3">
      <p className="text-sm font-semibold">Khana kaisa tha?</p>
      <div className="my-1 flex gap-1 text-2xl">
        {[1, 2, 3, 4, 5].map((n) => (
          <button key={n} onClick={() => setStars(n)} aria-label={`${n} star`} className={n <= stars ? "text-amber-500" : "text-stone-300"}>
            ★
          </button>
        ))}
      </div>
      <label className="flex items-center gap-2 text-sm">
        <input type="checkbox" checked={onTime} onChange={(e) => setOnTime(e.target.checked)} className="h-4 w-4 accent-green-600" />
        Shop ne time pe diya
      </label>
      {err && <p className="mt-1 text-xs text-red-600">{err}</p>}
      <button className="btn-primary mt-2 w-full py-2" onClick={submit} disabled={busy}>
        Rating bhejo
      </button>
    </div>
  );
}

export default function OrdersPage() {
  const [session, ready] = useSession();
  const router = useRouter();
  const [orders, setOrders] = useState<Order[] | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    if (ready && session?.role !== "customer") router.replace("/login?role=customer&next=/orders");
  }, [ready, session, router]);

  const load = useCallback(() => {
    if (!session || session.role !== "customer") return;
    api<{ orders: Order[] }>(`/orders?phone=${session.phone}`)
      .then((d) => setOrders(d.orders))
      .catch((e) => setError(e.message));
  }, [session]);

  useEffect(() => {
    load();
  }, [load]);

  if (!ready || session?.role !== "customer") return <Loading />;

  return (
    <div className="mx-auto max-w-lg space-y-3">
      <h1 className="text-2xl font-extrabold">Mere orders</h1>
      {error && <ErrorBox error={error} onRetry={load} />}
      {orders === null && !error && <Loading />}
      {orders?.length === 0 && (
        <div className="card text-center text-sm text-stone-600">
          Abhi koi order nahi.{" "}
          <Link href="/" className="font-semibold text-brand underline">
            Bags dekho
          </Link>
        </div>
      )}
      {orders?.map((o) => (
        <div key={o.id} className="card">
          <div className="flex items-start justify-between gap-2">
            <div>
              <p className="text-xs text-stone-500">
                #{o.id} · {fmtDate(o.created_at)} {fmtTime(o.created_at)} · {o.shop?.name}
              </p>
              <p className="font-bold">
                {o.qty} × {o.bag?.title}
              </p>
              <p className="text-sm text-stone-600">{rupee(o.amount)}</p>
            </div>
            <span
              className={`shrink-0 rounded-full px-2 py-1 text-xs font-semibold ${
                o.status === "picked" ? "bg-brand-light text-brand-dark" : o.status === "refunded" ? "bg-red-50 text-red-700" : "bg-amber-50 text-amber-800"
              }`}
            >
              {o.status_label}
            </span>
          </div>
          {o.status === "paid" && (
            <Link href={`/order/${o.id}`} className="btn-ghost mt-3 w-full py-2">
              QR dikhao ({o.qr_token})
            </Link>
          )}
          {o.status === "picked" && o.rating === null && <RateBox order={o} phone={session.phone} onDone={load} />}
          {o.rating !== null && (
            <p className="mt-2 text-sm text-amber-600">
              {"★".repeat(o.rating)}
              <span className="text-stone-300">{"★".repeat(5 - o.rating)}</span>
              <span className="ml-2 text-xs text-stone-500">{o.on_time ? "Time pe mila" : "Late mila"}</span>
            </p>
          )}
        </div>
      ))}
    </div>
  );
}
