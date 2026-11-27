"use client";
// Bag detail -> qty chuno -> mock UPI (DEMO) -> order + QR
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { DemoTag, ErrorBox, FoodDot, Loading, TrustBadge } from "@/components/bits";
import { api } from "@/lib/api";
import { useSession } from "@/lib/auth";
import { fmtTime, rupee } from "@/lib/format";
import type { Bag, Order } from "@/lib/types";

export default function BagPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const [session, ready] = useSession();
  const [bag, setBag] = useState<Bag | null>(null);
  const [error, setError] = useState("");
  const [qty, setQty] = useState(1);
  const [payOpen, setPayOpen] = useState(false);
  const [paying, setPaying] = useState(false);

  const load = useCallback(() => {
    api<Bag>(`/bags/${id}`)
      .then((b) => {
        setBag(b);
        setError("");
      })
      .catch((e) => setError(e.message));
  }, [id]);

  useEffect(() => {
    load();
    const t = setInterval(load, 30000);
    return () => clearInterval(t);
  }, [load]);

  if (error && !bag) return <ErrorBox error={error} onRetry={load} />;
  if (!bag) return <Loading />;

  const available = bag.status === "live" && bag.qty_left > 0 && new Date(bag.pickup_end) > new Date();
  const total = bag.current_price * qty;
  const saved = (bag.original_value - bag.current_price) * qty;

  const startBooking = () => {
    if (!ready) return;
    if (session?.role !== "customer") {
      router.push(`/login?role=customer&next=/bag/${bag.id}`);
      return;
    }
    setPayOpen(true);
  };

  const pay = async () => {
    setPaying(true);
    await new Promise((r) => setTimeout(r, 1200)); // "UPI processing" jaisa feel (demo)
    try {
      const o = await api<Order>("/orders", { body: { bag_id: bag.id, qty, customer_phone: session!.phone } });
      router.push(`/order/${o.id}?new=1`);
    } catch (e: any) {
      setError(e.message);
      setPaying(false);
      setPayOpen(false);
      load();
    }
  };

  return (
    <div className="mx-auto max-w-lg space-y-4">
      <Link href="/" className="text-sm text-stone-500 hover:text-brand">
        ← Saare bags
      </Link>

      <div className="card space-y-3">
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="text-sm font-medium text-stone-500">{bag.shop.name}</p>
            <h1 className="text-xl font-extrabold">{bag.title}</h1>
          </div>
          <span className="rounded-full bg-accent px-3 py-1 text-sm font-extrabold text-white">{bag.effective_off}% off</span>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <FoodDot type={bag.food_type} />
          <TrustBadge score={bag.shop.trust_score} isNew={bag.shop.trust_new} />
          <span className="text-xs text-stone-500">FSSAI: {bag.shop.fssai_no}</span>
        </div>
        <p className="text-sm text-stone-600">📍 {bag.shop.address}</p>

        <div className="grid grid-cols-3 gap-2 rounded-xl bg-stone-50 p-3 text-center text-xs">
          <div>
            <p className="text-stone-500">Pickup</p>
            <p className="font-bold">
              {fmtTime(bag.pickup_start)}–{fmtTime(bag.pickup_end)}
            </p>
          </div>
          <div>
            <p className="text-stone-500">Packed</p>
            <p className="font-bold">{fmtTime(bag.packed_at)}</p>
          </div>
          <div>
            <p className="text-stone-500">Bache</p>
            <p className="font-bold">
              {bag.qty_left}/{bag.qty_total}
            </p>
          </div>
        </div>

        <div className="rounded-xl border border-orange-200 bg-accent-light/40 p-3 text-sm">
          <p className="font-semibold text-orange-700">Price kaise girta hai?</p>
          <p className="mt-1 text-stone-600">
            Pickup window ke 3 hisse: 30% → 50% → 70% off (min {rupee(bag.min_price)}).{" "}
            {bag.next_drop_at ? (
              <b>
                Agla drop {fmtTime(bag.next_drop_at)} pe → {rupee(bag.next_price)}
              </b>
            ) : (
              <b>Ab sabse kam price hai.</b>
            )}
          </p>
        </div>

        {available ? (
          <>
            <div className="flex items-center justify-between">
              <span className="text-sm font-semibold">Kitne bag?</span>
              <div className="flex items-center gap-3">
                <button className="btn-ghost h-9 w-9 p-0" onClick={() => setQty(Math.max(1, qty - 1))} aria-label="kam">
                  −
                </button>
                <span className="w-6 text-center text-lg font-bold">{qty}</span>
                <button className="btn-ghost h-9 w-9 p-0" onClick={() => setQty(Math.min(bag.qty_left, 5, qty + 1))} aria-label="zyada">
                  +
                </button>
              </div>
            </div>
            <div className="flex items-end justify-between border-t pt-3">
              <div>
                <p className="text-3xl font-extrabold text-brand">{rupee(total)}</p>
                <p className="text-xs text-stone-500">
                  <span className="line-through">{rupee(bag.original_value * qty)}</span> · aapne {rupee(saved)} bachaye
                </p>
              </div>
              <button className="btn-accent px-6 py-3 text-base" onClick={startBooking}>
                Book karo
              </button>
            </div>
          </>
        ) : (
          <p className="rounded-xl bg-stone-100 p-3 text-center text-sm font-semibold text-stone-600">
            {bag.status === "donated" ? "Ye bag donate ho chuka hai 💚" : bag.status === "cancelled" ? "Shop ne ye bag cancel kiya" : "Sold out!"}
          </p>
        )}
        {error && <ErrorBox error={error} />}
      </div>

      {/* Mock UPI sheet */}
      {payOpen && (
        <div className="fixed inset-0 z-[2000] flex items-end justify-center bg-black/50 sm:items-center" onClick={() => !paying && setPayOpen(false)}>
          <div className="w-full max-w-sm rounded-t-3xl bg-white p-5 sm:rounded-3xl" onClick={(e) => e.stopPropagation()}>
            <div className="mb-3 flex items-center justify-between">
              <h2 className="text-lg font-extrabold">UPI se pay karo</h2>
              <DemoTag>Demo payment</DemoTag>
            </div>
            <div className="rounded-2xl bg-stone-50 p-4 text-center">
              <p className="text-xs text-stone-500">Pay to: zaayo.demo@upi</p>
              <p className="mt-1 text-4xl font-extrabold">{rupee(total)}</p>
              <p className="mt-1 text-xs text-stone-500">
                {qty} × {bag.title}
              </p>
            </div>
            <p className="mt-3 rounded-lg bg-amber-50 p-2 text-center text-xs text-amber-800">
              Ye demo hai. Koi asli paisa nahi katega.
            </p>
            <button className="btn-primary mt-4 w-full py-3 text-base" onClick={pay} disabled={paying}>
              {paying ? "Payment ho raha hai… (demo)" : `${rupee(total)} Pay karo (Demo)`}
            </button>
            <button className="mt-2 w-full text-sm text-stone-500" onClick={() => setPayOpen(false)} disabled={paying}>
              Cancel
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
