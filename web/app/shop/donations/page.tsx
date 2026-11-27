"use client";
// Auto-donate: unsold bags go to the nearest NGO; food packed >12 h ago goes to animal feed only.
import { HandHeart, Moon, PawPrint, ShieldAlert, Users } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { Alert, Badge, Button, Card, DemoBadge, EmptyState, LoadingCards, PageTitle, StatCard } from "@/components/ui";
import { useRequireShop } from "@/components/useRequireShop";
import { api } from "@/lib/api";
import { fmtDate, fmtTime, rupee } from "@/lib/format";
import { useErrorText, useI18n } from "@/lib/i18n";

type Don = { id: number; bag_title: string; route: "ngo" | "animal_feed"; ngo_name: string; qty: number; value: number; created_at: string };

export default function DonationsPage() {
  const session = useRequireShop();
  const { t, locale } = useI18n();
  const errText = useErrorText();
  const [data, setData] = useState<{ donations: Don[]; total_value: number; total_qty: number } | null>(null);
  const [error, setError] = useState("");
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);

  const load = useCallback(() => {
    api("/shop/donations", { auth: true })
      .then(setData)
      .catch((e) => setError(errText(e)));
  }, [errText]);

  useEffect(() => {
    if (session) load();
  }, [session, load]);

  if (!session) return <LoadingCards count={2} />;

  const closing = async () => {
    setBusy(true);
    setMsg("");
    try {
      const r = await api<{ donated: number }>("/donations/run-closing", { method: "POST", auth: true });
      setMsg(r.donated ? t("shop.closingDone", { n: r.donated }) : t("shop.closingNone"));
      load();
    } catch (e) {
      setError(errText(e));
    }
    setBusy(false);
  };

  return (
    <div className="mx-auto max-w-3xl space-y-4">
      <PageTitle
        title={t("donations.title")}
        subtitle={t("donations.subtitle")}
        action={
          <Button variant="accent" icon={Moon} onClick={closing} loading={busy} data-testid="run-closing">
            {busy ? t("shop.running") : t("shop.runClosing")}
          </Button>
        }
      />
      {msg && (
        <Alert tone="green">
          <span data-testid="action-msg">{msg}</span>
        </Alert>
      )}
      {error && <Alert>{error}</Alert>}
      <div className="flex gap-2 rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">
        <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
        {t("donations.rule")}
      </div>

      {!data && !error && <LoadingCards count={2} />}
      {data && (
        <>
          <div className="grid grid-cols-2 gap-3">
            <StatCard label={t("donations.total")} value={rupee(data.total_value)} icon={HandHeart} tone="blue" />
            <StatCard label={t("donations.bags")} value={String(data.total_qty)} />
          </div>
          {data.donations.length === 0 && <EmptyState icon={HandHeart} title={t("donations.empty")} />}
          <div className="space-y-2">
            {data.donations.map((d) => (
              <Card key={d.id} className="flex items-center justify-between gap-3 !py-3" data-testid="donation">
                <div className="min-w-0">
                  <p className="truncate font-medium text-stone-900">
                    {d.qty} × {d.bag_title}
                  </p>
                  <p className="text-xs text-stone-500">{t("donations.line", { date: fmtDate(d.created_at, locale), time: fmtTime(d.created_at), ngo: d.ngo_name })}</p>
                </div>
                <div className="shrink-0 text-right">
                  <Badge tone={d.route === "ngo" ? "green" : "amber"}>
                    {d.route === "ngo" ? <Users className="h-3 w-3" aria-hidden /> : <PawPrint className="h-3 w-3" aria-hidden />}
                    <span data-testid="donation-route">{d.route === "ngo" ? t("donations.ngo") : t("donations.animal")}</span>
                  </Badge>
                  <p className="mt-1 text-xs text-stone-500">{rupee(d.value)}</p>
                </div>
              </Card>
            ))}
          </div>
          <p className="flex items-center gap-2 text-xs text-stone-500">
            <DemoBadge /> {t("donations.note")}
          </p>
        </>
      )}
    </div>
  );
}
