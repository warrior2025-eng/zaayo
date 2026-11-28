"use client";
// Zaayo Point desk (DEMO): a neutral partner spot. Mystery shops drop sealed bags here; the partner hands them over
// when the customer shows the QR. The partner sees only the shop code, never the customer's QR code.
import { CheckCircle2, Clock, MapPinned, PackageCheck, ScanLine } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import QrScanner from "@/components/QrScanner";
import { Alert, Badge, Button, Card, DemoBadge, EmptyState, Input, LoadingCards, PageTitle } from "@/components/ui";
import { api } from "@/lib/api";
import { setSession, useSession, type Session } from "@/lib/auth";
import { fmtTime } from "@/lib/format";
import { useErrorText, useI18n } from "@/lib/i18n";
import { shopTitle } from "@/lib/shop";
import type { Order, ZaayoPoint } from "@/lib/types";

type Desk = { point: ZaayoPoint; orders: Order[] };

function DemoPointLogin() {
  const { t } = useI18n();
  const errText = useErrorText();
  const [points, setPoints] = useState<ZaayoPoint[] | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState("");

  useEffect(() => {
    api<{ points: ZaayoPoint[] }>("/demo/points")
      .then((d) => setPoints(d.points))
      .catch((e) => setError(errText(e)));
  }, [errText]);

  const login = async (p: ZaayoPoint) => {
    setBusy(p.phone || "");
    try {
      setSession(await api<Session>("/auth/login", { body: { phone: p.phone, otp: "1234", role: "point" } }));
    } catch (e) {
      setError(errText(e));
    }
    setBusy("");
  };

  return (
    <div className="mx-auto max-w-md space-y-4">
      <PageTitle title={t("point.demoTitle")} subtitle={t("point.demoHint")} />
      <Card className="space-y-2 text-sm text-stone-600">
        <p>{t("point.why")}</p>
        <DemoBadge />
      </Card>
      {error && <Alert>{error}</Alert>}
      {!points && !error && <LoadingCards count={2} />}
      <div className="grid gap-2">
        {points?.map((p) => (
          <button
            key={p.id}
            type="button"
            onClick={() => login(p)}
            disabled={!!busy}
            data-testid="point-login"
            data-phone={p.phone}
            className="flex items-start gap-3 rounded-2xl border border-stone-200 bg-white p-3 text-left shadow-sm transition hover:border-brand disabled:opacity-60"
          >
            <MapPinned className="mt-0.5 h-5 w-5 shrink-0 text-brand" aria-hidden />
            <span className="min-w-0">
              <span className="block font-semibold text-stone-900">{p.name}</span>
              <span className="block text-xs text-stone-500">
                {p.area_name} · {t("point.hours", { hours: p.hours })}
              </span>
            </span>
          </button>
        ))}
      </div>
    </div>
  );
}

export default function PointDeskPage() {
  const [session, ready] = useSession();
  const { t } = useI18n();
  const errText = useErrorText();
  const [desk, setDesk] = useState<Desk | null>(null);
  const [token, setToken] = useState("");
  const [msg, setMsg] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState("");
  const isPoint = session?.role === "point";

  const load = useCallback(() => {
    api<Desk>("/point/me", { auth: true })
      .then((d) => {
        setDesk(d);
        setError("");
      })
      .catch((e) => setError(errText(e)));
  }, [errText]);

  useEffect(() => {
    if (!isPoint) return;
    load();
    const iv = setInterval(load, 15000); // shops drop bags, customers arrive
    return () => clearInterval(iv);
  }, [isPoint, load]);

  if (!ready) return <LoadingCards count={1} />;
  if (!isPoint) return <DemoPointLogin />;
  if (!desk) return error ? <Alert onRetry={load}>{error}</Alert> : <LoadingCards count={2} />;

  const handOver = async (code: string) => {
    if (!code.trim()) return;
    setBusy("verify");
    setMsg("");
    setError("");
    try {
      const r = await api<{ order: Order }>("/point/verify", { body: { token: code }, auth: true });
      setMsg(t("point.handedOk", { id: r.order.id }));
      setToken("");
      load();
    } catch (e) {
      setError(errText(e));
    }
    setBusy("");
  };
  const received = async (o: Order) => {
    setBusy(`recv-${o.id}`);
    try {
      await api(`/point/orders/${o.id}/received`, { method: "POST", auth: true });
      load();
    } catch (e) {
      setError(errText(e));
    }
    setBusy("");
  };

  const waiting = desk.orders.filter((o) => o.status === "paid");
  const done = desk.orders.filter((o) => o.status === "picked");

  return (
    <div className="mx-auto max-w-lg space-y-4">
      <PageTitle title={t("point.deskTitle")} subtitle={t("point.deskSub")} />
      <Card className="space-y-1" data-testid="point-desk">
        <p className="flex items-center gap-2 text-lg font-semibold text-stone-900">
          <MapPinned className="h-5 w-5 text-brand" aria-hidden />
          {desk.point.name}
        </p>
        <p className="text-sm text-stone-600">{desk.point.address}</p>
        <p className="flex items-center gap-1 text-xs text-stone-500">
          <Clock className="h-3.5 w-3.5" aria-hidden />
          {t("point.hours", { hours: desk.point.hours })}
        </p>
        <div className="pt-1">
          <DemoBadge />
        </div>
      </Card>

      <Card className="space-y-3">
        <p className="text-sm font-medium text-stone-800">{t("point.qrLabel")}</p>
        <QrScanner
          onResult={(code) => {
            setToken(code);
            handOver(code);
          }}
        />
        <form
          className="flex gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            handOver(token);
          }}
        >
          <Input
            className="h-11 flex-1 text-center font-mono uppercase tracking-widest"
            placeholder={t("verify.placeholder")}
            value={token}
            onChange={(e) => setToken(e.target.value)}
            aria-label={t("point.qrLabel")}
            data-testid="point-input"
          />
          <Button type="submit" icon={ScanLine} loading={busy === "verify"} disabled={!token.trim()} data-testid="point-submit">
            {t("point.handOver")}
          </Button>
        </form>
        <p className="text-xs text-stone-500">{t("point.privacy")}</p>
      </Card>
      {msg && (
        <Alert tone="green">
          <span className="inline-flex items-center gap-1.5" data-testid="point-ok">
            <CheckCircle2 className="h-4 w-4" aria-hidden />
            {msg}
          </span>
        </Alert>
      )}
      {error && <Alert>{error}</Alert>}

      <div className="space-y-2">
        {waiting.length === 0 && <EmptyState icon={PackageCheck} title={t("point.empty")} />}
        {[...waiting, ...done].map((o) => (
          <Card key={o.id} className="flex flex-col gap-2 !py-3 sm:flex-row sm:items-center sm:justify-between" data-testid="point-order">
            <div className="min-w-0">
              <p className="font-medium text-stone-900">
                {o.bag?.title} {o.shop && <span className="text-sm font-normal text-stone-500">· {shopTitle(o.shop, t)} ({o.shop.code})</span>}
              </p>
              <p className="text-xs text-stone-500">
                {t("point.row", { id: o.id, qty: o.qty, phone: o.customer_phone })}
                {o.bag && ` · ${fmtTime(o.bag.pickup_start)}–${fmtTime(o.bag.pickup_end)}`}
              </p>
            </div>
            <div className="flex shrink-0 items-center gap-2">
              {o.status === "picked" ? (
                <Badge tone="green">{t("point.handedOver")}</Badge>
              ) : o.dropped_at ? (
                <Badge tone="blue">{t("point.ready")}</Badge>
              ) : (
                <>
                  <Badge tone="amber">{t("point.arriving")}</Badge>
                  <Button size="sm" variant="secondary" onClick={() => received(o)} loading={busy === `recv-${o.id}`} data-testid="point-received">
                    {t("point.received")}
                  </Button>
                </>
              )}
            </div>
          </Card>
        ))}
      </div>
    </div>
  );
}
