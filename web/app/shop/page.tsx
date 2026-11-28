"use client";
// Shop dashboard: "Barbadi ka Hisaab" + today's bags & orders
import { Bike, Cloud, EyeOff, HandHeart, IndianRupee, MapPinned, Moon, Plus, QrCode, RefreshCw, Store, Trash2, TrendingDown, Utensils, Wallet } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import FoodMark from "@/components/FoodMark";
import TrustBadge from "@/components/TrustBadge";
import { Alert, Badge, Button, ButtonLink, Card, DemoBadge, LoadingCards, StatCard } from "@/components/ui";
import DemoDeliveryPanel from "@/components/DemoDeliveryPanel";
import { useRequireShop } from "@/components/useRequireShop";
import { api } from "@/lib/api";
import { fmtTime, rupee } from "@/lib/format";
import { useErrorText, useI18n } from "@/lib/i18n";
import type { Bag, Order, ShopInfo } from "@/lib/types";

type Dash = {
  shop: ShopInfo;
  period_days: number;
  hisaab: { wasted_before: number; recovered: number; donated_value: number; meals_saved: number; food_kg: number; co2_kg: number; bags_sold: number; bags_donated: number };
  today_bags: Bag[];
  today_orders: Order[];
};

const STATUS_TONE: Record<string, "green" | "neutral" | "blue" | "red" | "amber"> = {
  live: "green", sold_out: "neutral", donated: "blue", cancelled: "red", paid: "amber", picked: "green", refunded: "red",
};

export default function ShopDashboard() {
  const session = useRequireShop();
  const { t } = useI18n();
  const errText = useErrorText();
  const [d, setD] = useState<Dash | null>(null);
  const [error, setError] = useState("");
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState("");

  const load = useCallback(() => {
    api<Dash>("/shop/dashboard", { auth: true })
      .then((x) => {
        setD(x);
        setError("");
      })
      .catch((e) => setError(errText(e)));
  }, [errText]);

  useEffect(() => {
    if (!session) return;
    load();
    const iv = setInterval(load, 30000);
    return () => clearInterval(iv);
  }, [session, load]);

  const act = async (key: string, fn: () => Promise<string>) => {
    setBusy(key);
    setMsg("");
    try {
      setMsg(await fn());
      load();
    } catch (e) {
      setError(errText(e));
    }
    setBusy("");
  };

  const toggleName = (on: boolean) =>
    act("name", async () => {
      await api("/shop/settings", { body: { show_name: on }, auth: true });
      return t(on ? "shopPrivacy.showName" : "mystery.label");
    });

  const runClosing = () =>
    act("close", async () => {
      const r = await api<{ donated: number }>("/donations/run-closing", { method: "POST", auth: true });
      return r.donated ? t("shop.closingDone", { n: r.donated }) : t("shop.closingNone");
    });
  const resetDemo = () => {
    if (!confirm(t("home.resetConfirm"))) return;
    act("reset", async () => {
      await api("/demo/reset", { method: "POST" });
      return t("home.resetDone");
    });
  };
  const cancelBag = (id: number) => {
    if (!confirm(t("shop.cancelConfirm"))) return;
    act(`c${id}`, async () => {
      const r = await api<{ refunded_orders: number }>(`/shop/bags/${id}/cancel`, { method: "POST", auth: true });
      return t("shop.cancelled", { n: r.refunded_orders });
    });
  };

  if (!session) return <LoadingCards count={2} />;
  if (error && !d) return <Alert onRetry={load}>{error}</Alert>;
  if (!d) return <LoadingCards count={3} />;

  const h = d.hisaab;
  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="min-w-0">
          <h1 className="text-2xl font-bold tracking-tight text-stone-900">{d.shop.name}</h1>
          <div className="mt-1.5 flex flex-wrap items-center gap-2 text-xs text-stone-500">
            <TrustBadge score={d.shop.trust_score} isNew={d.shop.trust_new} />
            <span>{t("bag.fssai", { no: d.shop.fssai_no ?? "" })}</span>
            <span>· {t("trust.ratings", { n: d.shop.ratings_count })}</span>
          </div>
        </div>
        <ButtonLink href="/shop/new-bag" variant="accent" icon={Plus}>
          {t("shop.addBag")}
        </ButtonLink>
      </div>

      <Card className="flex items-start justify-between gap-4" data-testid="privacy-card">
        <div className="flex items-start gap-3">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-stone-100 text-stone-600">
            <EyeOff className="h-5 w-5" aria-hidden />
          </span>
          <div>
            <p className="font-semibold text-stone-900">{t("shopPrivacy.showName")}</p>
            <p className="text-sm text-stone-500">{t("shopPrivacy.showNameHint")}</p>
          </div>
        </div>
        <button
          type="button"
          role="switch"
          aria-checked={!!d.shop.show_name}
          aria-label={t("shopPrivacy.showName")}
          onClick={() => toggleName(!d.shop.show_name)}
          disabled={!!busy}
          className={`relative mt-1 h-6 w-11 shrink-0 rounded-full transition ${d.shop.show_name ? "bg-brand" : "bg-stone-300"}`}
          data-testid="show-name-toggle"
        >
          <span className={`absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition-all ${d.shop.show_name ? "left-[22px]" : "left-0.5"}`} />
        </button>
      </Card>

      <section className="space-y-3">
        <div className="flex flex-wrap items-baseline gap-2">
          <h2 className="text-lg font-semibold text-stone-900">{t("shop.hisaab")}</h2>
          <span className="text-sm text-stone-500">{t("shop.hisaabSub", { n: d.period_days })}</span>
          <DemoBadge />
        </div>
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-5" data-testid="hisaab">
          <StatCard label={t("shop.wasted")} value={rupee(h.wasted_before)} note={t("shop.wastedNote")} icon={Trash2} tone="red" testId="stat-wasted" />
          <StatCard label={t("shop.recovered")} value={rupee(h.recovered)} note={t("shop.recoveredNote", { n: h.bags_sold })} icon={IndianRupee} tone="green" testId="stat-recovered" />
          <StatCard label={t("shop.donated")} value={rupee(h.donated_value)} note={t("shop.donatedNote", { n: h.bags_donated })} icon={HandHeart} tone="blue" />
          <StatCard label={t("shop.meals")} value={h.meals_saved.toLocaleString("en-IN")} note={t("shop.mealsNote")} icon={Utensils} tone="orange" />
          <StatCard label={t("shop.co2")} value={`${h.co2_kg} kg`} note={t("shop.co2Note", { kg: h.food_kg })} icon={Cloud} />
        </div>
      </section>

      <section className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        <ButtonLink href="/shop/verify" variant="secondary" icon={QrCode}>
          {t("nav.verify")}
        </ButtonLink>
        <ButtonLink href="/shop/zaayo-sense" variant="secondary" icon={TrendingDown}>
          {t("nav.sense")}
        </ButtonLink>
        <Button variant="secondary" icon={Moon} onClick={runClosing} loading={busy === "close"} disabled={!!busy} data-testid="run-closing">
          {busy === "close" ? t("shop.running") : t("shop.runClosing")}
        </Button>
        <Button variant="ghost" icon={RefreshCw} onClick={resetDemo} loading={busy === "reset"} disabled={!!busy}>
          {t("home.reset")}
        </Button>
      </section>
      {msg && (
        <Alert tone="green">
          <span data-testid="action-msg">{msg}</span>
        </Alert>
      )}
      {error && <Alert>{error}</Alert>}

      <section className="grid gap-4 md:grid-cols-2">
        <div className="space-y-2">
          <h2 className="text-lg font-semibold text-stone-900">{t("shop.todayBags")}</h2>
          {d.today_bags.length === 0 && <Card className="text-sm text-stone-500">{t("shop.noBags")}</Card>}
          {d.today_bags.map((b) => (
            <Card key={b.id} className="flex flex-col gap-2 !py-3 sm:flex-row sm:items-center sm:justify-between sm:gap-3" data-testid="today-bag">
              <div className="min-w-0">
                <p className="truncate font-medium text-stone-900">{b.title}</p>
                <p className="flex flex-wrap items-center gap-x-2 text-xs text-stone-500">
                  <FoodMark type={b.food_type} withLabel={false} />
                  {t("shop.bagLine", { start: fmtTime(b.pickup_start), end: fmtTime(b.pickup_end), left: b.qty_left, total: b.qty_total })}
                  {b.status === "live" && <span className="font-medium text-brand-dark">{t("shop.nowPrice", { price: rupee(b.current_price) })}</span>}
                </p>
              </div>
              <div className="flex shrink-0 items-center gap-2">
                <Badge tone={STATUS_TONE[b.status]}>{t(`status.${b.status}`)}</Badge>
                {(b.status === "live" || b.status === "sold_out") && (
                  <Button variant="danger" size="sm" onClick={() => cancelBag(b.id)} disabled={!!busy} data-testid="cancel-bag">
                    {t("shop.cancelBag")}
                  </Button>
                )}
              </div>
            </Card>
          ))}
        </div>
        <div className="space-y-2">
          <h2 className="text-lg font-semibold text-stone-900">{t("shop.todayOrders")}</h2>
          {d.today_orders.length === 0 && <Card className="text-sm text-stone-500">{t("shop.noOrders")}</Card>}
          {d.today_orders.map((o) => (
            <Card key={o.id} className="flex flex-col gap-2 !py-3 sm:flex-row sm:items-center sm:justify-between sm:gap-3">
              <div className="min-w-0">
                <p className="truncate font-medium text-stone-900">
                  #{o.id} · {o.qty} × {o.bag?.title}
                </p>
                <p className="flex flex-wrap items-center gap-1.5 text-xs" data-testid="shop-order-fulfil">
                  <Badge tone={o.fulfilment === "delivery" ? "blue" : "neutral"}>
                    {o.fulfilment === "delivery" ? (
                      <Bike className="h-3 w-3" aria-hidden />
                    ) : o.handover === "point" ? (
                      <MapPinned className="h-3 w-3" aria-hidden />
                    ) : (
                      <Store className="h-3 w-3" aria-hidden />
                    )}
                    {t(o.fulfilment === "delivery" ? "fulfil.delivery" : o.handover === "point" ? "point.pickupAt" : "fulfil.pickup")}
                  </Badge>
                  {o.slot && <span className="text-stone-500">{t("shopPrivacy.slotLabel", { name: `${o.slot.name} · ${fmtTime(o.slot.slot_at)}` })}</span>}
                </p>
                {o.handover === "point" && o.point && (
                  <p className="text-xs text-stone-600" data-testid="shop-order-point">
                    <span className="font-medium text-stone-800">{t("point.dropAt", { name: o.point.name })}</span>
                    {o.status === "paid" && !o.dropped_at && o.bag && <span> · {t("point.dropBy", { time: fmtTime(o.bag.pickup_start) })}</span>}
                  </p>
                )}
                <p className="flex items-center gap-1 text-xs text-stone-500">
                  <Wallet className="h-3.5 w-3.5" aria-hidden />
                  {t("shop.orderLine", { time: fmtTime(o.created_at), phone: `••••${o.customer_phone.slice(-4)}`, amount: rupee(o.amount) })}
                  <span className="whitespace-nowrap font-mono">· {o.qr_token}</span>
                </p>
              </div>
              <div className="flex shrink-0 flex-wrap items-center gap-2">
                {o.handover === "point" && o.status === "paid" &&
                  (o.dropped_at ? (
                    <Badge tone="green">{t("point.dropped")}</Badge>
                  ) : (
                    <Button
                      size="sm"
                      variant="secondary"
                      icon={MapPinned}
                      loading={busy === `drop-${o.id}`}
                      data-testid="mark-dropped"
                      onClick={() =>
                        act(`drop-${o.id}`, async () => {
                          await api(`/shop/orders/${o.id}/dropped`, { method: "POST", auth: true });
                          return t("point.stepDropped");
                        })
                      }
                    >
                      {t("point.markDropped")}
                    </Button>
                  ))}
                <Badge tone={STATUS_TONE[o.status]}>{t(`status.${o.status}`)}</Badge>
              </div>
            </Card>
          ))}
        </div>
      </section>

      <DemoDeliveryPanel />
    </div>
  );
}
