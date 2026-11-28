"use client";
// Bag detail -> qty -> pickup or delivery -> mock UPI (DEMO) -> order + QR.
// Mystery Shops: only category, area, distance, trust, FSSAI-verified badge here; name/address after payment.
import { BadgeCheck, ChevronLeft, Clock, EyeOff, Info, MapPin, MapPinned, Minus, Package, PackageX, Plus, ShoppingBag, Wallet } from "lucide-react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { type Choice, FulfilmentPicker, MoneyBreakdown, feeFor } from "@/components/Delivery";
import FoodBanner from "@/components/FoodBanner";
import FoodMark from "@/components/FoodMark";
import ShopTypeIcon from "@/components/ShopTypeIcon";
import TrustBadge from "@/components/TrustBadge";
import { Alert, Badge, Button, ButtonLink, Card, DemoBadge, EmptyState, LoadingCards } from "@/components/ui";
import { ApiError, api } from "@/lib/api";
import { useSession } from "@/lib/auth";
import { fmtTime, rupee } from "@/lib/format";
import { useErrorText, useI18n } from "@/lib/i18n";
import { shopArea, shopTitle } from "@/lib/shop";
import type { Bag, FulfilmentQuote, Order } from "@/lib/types";

const EMPTY: Choice = { mode: "pickup", address: "", room: "", slotId: null, fallback: "pickup", coords: null };

export default function BagPage() {
  const { id } = useParams<{ id: string }>();
  const { t } = useI18n();
  const errText = useErrorText();
  const router = useRouter();
  const [session, ready] = useSession();
  const [bag, setBag] = useState<Bag | null>(null);
  const [quote, setQuote] = useState<FulfilmentQuote | null>(null);
  const [choice, setChoice] = useState<Choice>(EMPTY);
  const [error, setError] = useState("");
  const [gone, setGone] = useState(false);
  const [qty, setQty] = useState(1);
  const [payOpen, setPayOpen] = useState(false);
  const [paying, setPaying] = useState(false);

  const load = useCallback(() => {
    api<Bag>(`/bags/${id}`)
      .then((b) => {
        setBag(b);
        setError("");
      })
      .catch((e) => {
        if (e instanceof ApiError && e.status === 404) setGone(true);
        setError(errText(e));
      });
  }, [id, errText]);

  const loadQuote = useCallback(
    (coords: { lat: number; lng: number } | null) => {
      const q = coords ? `?lat=${coords.lat}&lng=${coords.lng}` : "";
      api<FulfilmentQuote>(`/bags/${id}/fulfilment${q}`)
        .then((d) => {
          setQuote(d);
          // pre-select the first open slot so the progress is visible right away
          if (d.delivery_available) setChoice((c) => (c.slotId || !d.slots.length ? c : { ...c, slotId: d.slots[0].id }));
        })
        .catch(() => setQuote({ delivery_available: false }));
    },
    [id],
  );

  useEffect(() => {
    load();
    loadQuote(null);
    const iv = setInterval(load, 30000);
    return () => clearInterval(iv);
  }, [load, loadQuote]);

  useEffect(() => {
    if (!payOpen) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && !paying && setPayOpen(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [payOpen, paying]);

  // Old link (bag sold out, deleted, or demo data reset): retry won't help, send them to fresh bags
  if (gone && !bag)
    return (
      <div data-testid="bag-gone">
        <EmptyState icon={PackageX} title={t("bag.goneTitle")} body={t("bag.goneBody")} action={<ButtonLink href="/">{t("bag.goneCta")}</ButtonLink>} />
      </div>
    );
  if (error && !bag) return <Alert onRetry={load}>{error}</Alert>;
  if (!bag) return <LoadingCards count={1} />;

  const available = bag.status === "live" && bag.qty_left > 0 && new Date(bag.pickup_end) > new Date();
  const maxQty = Math.min(bag.qty_left, 5);
  const bagTotal = bag.current_price * qty;
  const fee = feeFor(quote, choice);
  const saved = (bag.original_value - bag.current_price) * qty;
  const shop = bag.shop;

  const locate = () =>
    navigator.geolocation?.getCurrentPosition(
      (p) => {
        const coords = { lat: p.coords.latitude, lng: p.coords.longitude };
        setChoice((c) => ({ ...c, coords }));
        loadQuote(coords);
      },
      () => setError(t("home.locationDenied")),
      { timeout: 8000 },
    );

  const startBooking = () => {
    if (!ready) return;
    if (session?.role !== "customer") {
      router.push(`/login?role=customer&next=/bag/${bag.id}`);
      return;
    }
    setError("");
    if (choice.mode === "direct" && choice.address.trim().length < 5) return setError(t("errors.address_required"));
    setPayOpen(true);
  };

  const pay = async () => {
    setPaying(true);
    await new Promise((r) => setTimeout(r, 1000)); // feels like a UPI app (demo)
    try {
      const delivery = choice.mode !== "pickup";
      const o = await api<Order>("/orders", {
        body: {
          bag_id: bag.id,
          qty,
          customer_phone: session!.phone,
          fulfilment: delivery ? "delivery" : "pickup",
          address: choice.mode === "slot" ? choice.room : choice.mode === "direct" ? choice.address : undefined,
          lat: choice.mode === "direct" ? choice.coords?.lat : undefined,
          lng: choice.mode === "direct" ? choice.coords?.lng : undefined,
          slot_id: choice.mode === "slot" ? choice.slotId : undefined,
          slot_fallback: choice.mode === "slot" ? choice.fallback : undefined,
        },
      });
      router.push(`/order/${o.id}?new=1`);
    } catch (e) {
      setError(errText(e));
      setPaying(false);
      setPayOpen(false);
      load();
      loadQuote(choice.coords);
    }
  };

  const unavailableText = bag.status === "donated" ? t("bag.donated") : bag.status === "cancelled" ? t("bag.cancelled") : bag.status === "sold_out" ? t("bag.soldOut") : t("bag.unavailable");

  return (
    <div className="mx-auto max-w-xl space-y-4">
      <Link href="/" className="inline-flex items-center gap-1 text-sm text-stone-500 hover:text-stone-900">
        <ChevronLeft className="h-4 w-4" aria-hidden />
        {t("bag.allBags")}
      </Link>

      <Card className="space-y-4 overflow-hidden">
        <FoodBanner type={shop.type} foodType={bag.food_type} seed={bag.id} className="-mx-4 -mt-4 h-44 sm:-mx-5 sm:-mt-5 sm:h-56" sizes="(max-width: 640px) 100vw, 640px" priority>
          <span className="absolute bottom-2 right-3 rounded-full bg-black/45 px-2 py-0.5 text-[11px] font-medium text-white" data-testid="sample-photo">
            {t("bag.samplePhoto")}
          </span>
        </FoodBanner>
        <div className="flex items-start justify-between gap-3">
          <div className="flex min-w-0 items-center gap-3">
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-stone-100 text-stone-700">
              <ShopTypeIcon type={shop.type} />
            </span>
            <div className="min-w-0">
              <p className="truncate text-sm text-stone-500" data-testid="bag-shop">
                {shopTitle(shop, t)}
              </p>
              <h1 className="text-xl font-bold tracking-tight text-stone-900" data-testid="bag-name">
                {bag.title}
              </h1>
            </div>
          </div>
          <Badge tone="orange" className="!text-sm !font-semibold">
            {t("bag.off", { n: bag.effective_off })}
          </Badge>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <FoodMark type={bag.food_type} />
          <TrustBadge score={shop.trust_score} isNew={shop.trust_new} />
          {shop.fssai_verified && (
            <Badge tone="green">
              <BadgeCheck className="h-3 w-3" aria-hidden />
              {shop.fssai_no ? t("bag.fssai", { no: shop.fssai_no }) : t("mystery.fssaiVerified")}
            </Badge>
          )}
          <DemoBadge />
        </div>
        {shop.anonymous ? (
          <div className="space-y-2 rounded-xl bg-stone-50 p-3 text-sm text-stone-600" data-testid="mystery-note">
            <p className="flex items-start gap-2">
              <EyeOff className="mt-0.5 h-4 w-4 shrink-0 text-stone-400" aria-hidden />
              <span>
                <span className="font-medium text-stone-800">{t("mystery.label")}</span> {shopArea(shop, t)}
                {shop.code && <span className="text-stone-400"> · {t("point.shopCode", { code: shop.code })}</span>}
              </span>
            </p>
            {bag.pickup_point && (
              <p className="flex items-start gap-2" data-testid="bag-point">
                <MapPinned className="mt-0.5 h-4 w-4 shrink-0 text-brand" aria-hidden />
                <span>
                  <span className="font-medium text-stone-800">{t("point.pickupAt")}:</span> {bag.pickup_point.name}, {bag.pickup_point.address}
                </span>
              </p>
            )}
          </div>
        ) : (
          <p className="flex items-start gap-1.5 text-sm text-stone-600">
            <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-stone-400" aria-hidden />
            {shop.address}
          </p>
        )}

        <div className="grid grid-cols-3 divide-x divide-stone-200 rounded-xl bg-stone-50 py-3 text-center text-xs">
          <div className="px-2">
            <Clock className="mx-auto mb-1 h-4 w-4 text-stone-400" aria-hidden />
            <p className="text-stone-500">{t("bag.pickupLabel")}</p>
            <p className="font-semibold text-stone-900">
              {fmtTime(bag.pickup_start)}–{fmtTime(bag.pickup_end)}
            </p>
          </div>
          <div className="px-2">
            <Package className="mx-auto mb-1 h-4 w-4 text-stone-400" aria-hidden />
            <p className="text-stone-500">{t("bag.packedLabel")}</p>
            <p className="font-semibold text-stone-900">{fmtTime(bag.packed_at)}</p>
          </div>
          <div className="px-2">
            <ShoppingBag className="mx-auto mb-1 h-4 w-4 text-stone-400" aria-hidden />
            <p className="text-stone-500">{t("bag.leftLabel")}</p>
            <p className="font-semibold text-stone-900">
              {bag.qty_left}/{bag.qty_total}
            </p>
          </div>
        </div>

        <div className="flex gap-2 rounded-xl border border-orange-200 bg-orange-50/60 p-3 text-sm">
          <Info className="mt-0.5 h-4 w-4 shrink-0 text-orange-700" aria-hidden />
          <div>
            <p className="font-semibold text-orange-800">{t("bag.howTitle")}</p>
            <p className="mt-0.5 text-stone-700">
              {t("bag.howBody", { min: rupee(bag.min_price) })}{" "}
              <span className="font-medium">
                {bag.next_drop_at ? t("bag.nextLine", { time: fmtTime(bag.next_drop_at), price: rupee(bag.next_price) }) : t("bag.lowestLine")}
              </span>
            </p>
          </div>
        </div>

        {available ? (
          <>
            <div className="flex items-center justify-between">
              <span className="text-sm font-medium text-stone-800">{t("bag.qty")}</span>
              <div className="flex items-center gap-3">
                <Button variant="secondary" size="sm" className="!w-9 !px-0" onClick={() => setQty(Math.max(1, qty - 1))} aria-label={t("bag.less")} icon={Minus} />
                <span className="w-6 text-center text-lg font-semibold tabular-nums" data-testid="qty">
                  {qty}
                </span>
                <Button variant="secondary" size="sm" className="!w-9 !px-0" onClick={() => setQty(Math.min(maxQty, qty + 1))} aria-label={t("bag.more")} icon={Plus} data-testid="qty-plus" />
              </div>
            </div>

            <FulfilmentPicker
              quote={quote}
              choice={choice}
              onChange={setChoice}
              onLocate={locate}
              pickupHint={bag.pickup_point ? t("point.pickupHint", { name: bag.pickup_point.name }) : undefined}
            />

            <div className="space-y-3 border-t border-stone-100 pt-4">
              <MoneyBreakdown bag={bagTotal} fee={fee} />
              <div className="flex flex-wrap items-end justify-between gap-3">
                <p className="text-xs text-stone-500">
                  <span className="line-through">{rupee(bag.original_value * qty)}</span> · {t("bag.youSave", { amount: rupee(saved) })}
                </p>
                <Button
                  variant="accent"
                  size="lg"
                  onClick={startBooking}
                  disabled={choice.mode === "slot" && !choice.slotId}
                  data-testid="book"
                >
                  {t("bag.book")}
                </Button>
              </div>
            </div>
          </>
        ) : (
          <p className="rounded-xl bg-stone-100 p-3 text-center text-sm font-medium text-stone-600">{unavailableText}</p>
        )}
        {error && <Alert>{error}</Alert>}
      </Card>

      {/* Mock UPI sheet */}
      {payOpen && (
        <div className="fixed inset-0 z-[2000] flex items-end justify-center bg-black/40 sm:items-center" onClick={() => !paying && setPayOpen(false)}>
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="pay-title"
            className="w-full max-w-sm rounded-t-3xl bg-white p-5 shadow-xl sm:rounded-3xl"
            onClick={(e) => e.stopPropagation()}
            data-testid="pay-sheet"
          >
            <div className="mb-4 flex items-center justify-between">
              <h2 id="pay-title" className="flex items-center gap-2 text-lg font-semibold">
                <Wallet className="h-5 w-5 text-stone-500" aria-hidden />
                {t("pay.title")}
              </h2>
              <Badge tone="orange">{t("pay.demo")}</Badge>
            </div>
            <div className="space-y-3 rounded-2xl bg-stone-50 p-4">
              <div className="text-center">
                <p className="text-xs text-stone-500">{t("pay.payTo")}</p>
                <p className="mt-1 text-4xl font-bold tracking-tight tabular-nums">{rupee(bagTotal + fee)}</p>
                <p className="mt-1 text-xs text-stone-500">{t("pay.items", { qty, title: bag.title })}</p>
              </div>
              <MoneyBreakdown bag={bagTotal} fee={fee} />
            </div>
            <p className="mt-3 rounded-lg bg-amber-50 p-2 text-center text-xs text-amber-900">{t("pay.note")}</p>
            <Button className="mt-4 w-full" size="lg" onClick={pay} loading={paying} data-testid="pay">
              {paying ? t("pay.paying") : t("pay.pay", { amount: rupee(bagTotal + fee) })}
            </Button>
            <Button variant="ghost" className="mt-1 w-full" onClick={() => setPayOpen(false)} disabled={paying}>
              {t("common.cancel")}
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
