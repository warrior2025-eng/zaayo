"use client";
// Customer home: hero + Try demo + Samosa Sensex + filters + map + nearby bags
import { LocateFixed, RefreshCw, SearchX, ShoppingBag, Store } from "lucide-react";
import dynamic from "next/dynamic";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import BagCard from "@/components/BagCard";
import { FoodIcon } from "@/components/FoodMark";
import Ticker from "@/components/Ticker";
import { Alert, Button, Card, DemoBadge, EmptyState, LoadingCards, Skeleton } from "@/components/ui";
import { api } from "@/lib/api";
import { useSession } from "@/lib/auth";
import { demoLogin } from "@/lib/demo";
import { useErrorText, useI18n } from "@/lib/i18n";
import type { Bag } from "@/lib/types";

// Leaflet works only in the browser
const BagMap = dynamic(() => import("@/components/BagMap"), {
  ssr: false,
  loading: () => <Skeleton className="h-72 w-full rounded-2xl md:h-[460px]" />,
});

const MEERUT = { lat: 28.9845, lng: 77.7064 }; // default centre (Meerut)
const FILTERS = ["all", "veg", "jain", "egg", "nonveg"] as const;

function TryDemo() {
  const { t } = useI18n();
  const errText = useErrorText();
  const router = useRouter();
  const [busy, setBusy] = useState<"" | "shop" | "customer">("");
  const [error, setError] = useState("");
  const go = async (kind: "shop" | "customer") => {
    setBusy(kind);
    setError("");
    try {
      await demoLogin(kind);
      router.push(kind === "shop" ? "/shop" : "/#bags");
    } catch (e) {
      setError(errText(e));
    }
    setBusy("");
  };
  return (
    <Card className="flex flex-col gap-3" data-testid="try-demo">
      <div>
        <p className="font-semibold text-stone-900">{t("demo.title")}</p>
        <p className="text-sm text-stone-500">{t("demo.subtitle")}</p>
      </div>
      <div className="grid gap-2 sm:grid-cols-2">
        <button
          data-testid="demo-shop"
          onClick={() => go("shop")}
          disabled={!!busy}
          className="flex items-center gap-3 rounded-xl border border-stone-200 p-3 text-left transition hover:border-brand hover:bg-green-50 disabled:opacity-60"
        >
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-green-50 text-brand-dark">
            <Store className="h-5 w-5" aria-hidden />
          </span>
          <span className="min-w-0">
            <span className="block text-sm font-semibold text-stone-900">{busy === "shop" ? t("demo.signingIn") : t("demo.shop")}</span>
            <span className="block text-xs text-stone-500">{t("demo.shopHint")}</span>
          </span>
        </button>
        <button
          data-testid="demo-customer"
          onClick={() => go("customer")}
          disabled={!!busy}
          className="flex items-center gap-3 rounded-xl border border-stone-200 p-3 text-left transition hover:border-accent hover:bg-orange-50 disabled:opacity-60"
        >
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-orange-50 text-orange-700">
            <ShoppingBag className="h-5 w-5" aria-hidden />
          </span>
          <span className="min-w-0">
            <span className="block text-sm font-semibold text-stone-900">{busy === "customer" ? t("demo.signingIn") : t("demo.customer")}</span>
            <span className="block text-xs text-stone-500">{t("demo.customerHint")}</span>
          </span>
        </button>
      </div>
      {error && <Alert>{error}</Alert>}
    </Card>
  );
}

export default function Home() {
  const { t } = useI18n();
  const errText = useErrorText();
  const [session] = useSession();
  const [filter, setFilter] = useState<(typeof FILTERS)[number]>("all");
  const [center, setCenter] = useState(MEERUT);
  const [usingMyLocation, setUsingMyLocation] = useState(false);
  const [bags, setBags] = useState<Bag[] | null>(null);
  const [error, setError] = useState("");
  const [hoverId, setHoverId] = useState<number | null>(null);
  const [notice, setNotice] = useState("");
  const [resetting, setResetting] = useState(false);

  const load = useCallback(async () => {
    try {
      const d = await api<{ bags: Bag[] }>(`/bags/nearby?lat=${center.lat}&lng=${center.lng}&food_type=${filter}`);
      setBags(d.bags);
      setError("");
    } catch (e) {
      setError(errText(e));
    }
  }, [center, filter, errText]);

  useEffect(() => {
    load();
    const id = setInterval(load, 30000); // prices drop live, so refresh
    return () => clearInterval(id);
  }, [load]);

  const myLocation = () => {
    if (!navigator.geolocation) return setNotice(t("home.locationUnsupported"));
    setNotice(t("home.locating"));
    navigator.geolocation.getCurrentPosition(
      (p) => {
        setCenter({ lat: p.coords.latitude, lng: p.coords.longitude });
        setUsingMyLocation(true);
        setNotice(t("home.locationOk"));
      },
      () => setNotice(t("home.locationDenied")),
      { timeout: 8000 },
    );
  };

  const showMeerut = () => {
    setCenter(MEERUT);
    setUsingMyLocation(false);
    setNotice("");
  };

  const resetDemo = async () => {
    if (!confirm(t("home.resetConfirm"))) return;
    setResetting(true);
    try {
      await api("/demo/reset", { method: "POST" });
      showMeerut();
      await load();
      setNotice(t("home.resetDone"));
    } catch (e) {
      setError(errText(e));
    }
    setResetting(false);
  };

  return (
    <div className="space-y-6">
      <section className={`grid gap-4 ${session ? "" : "lg:grid-cols-[1.4fr_1fr]"} lg:items-stretch`}>
        <div className="flex flex-col justify-center rounded-3xl border border-stone-200 bg-white p-6 sm:p-8">
          <div className="flex items-center gap-2">
            <span className="text-xs font-semibold uppercase tracking-wider text-brand-dark">{t("home.eyebrow")}</span>
            <DemoBadge />
          </div>
          <h1 className="mt-2 text-3xl font-bold leading-tight tracking-tight text-stone-900 sm:text-4xl">
            {t("home.title")} <span className="text-brand">{t("home.titleAccent")}</span>
          </h1>
          <p className="mt-3 max-w-xl text-stone-600">{t("home.subtitle")}</p>
        </div>
        {!session && <TryDemo />}
      </section>

      <Ticker />

      <section id="bags" className="scroll-mt-24 space-y-4">
        <div className="flex flex-wrap items-center gap-2">
          {FILTERS.map((f) => (
            <button
              key={f}
              data-testid={`filter-${f}`}
              onClick={() => setFilter(f)}
              aria-pressed={filter === f}
              className={`inline-flex h-9 items-center gap-1.5 rounded-full border px-3.5 text-sm font-medium transition ${
                filter === f ? "border-stone-900 bg-stone-900 text-white" : "border-stone-300 bg-white text-stone-700 hover:bg-stone-50"
              }`}
            >
              {f !== "all" && <FoodIcon type={f} />}
              {t(`food.${f}`)}
            </button>
          ))}
          <Button variant="secondary" size="sm" icon={LocateFixed} onClick={myLocation} className="ml-auto !rounded-full" data-testid="my-location">
            {t("home.myLocation")}
          </Button>
        </div>
        {notice && <p className="text-sm text-stone-500">{notice}</p>}
        {error && <Alert onRetry={load}>{error}</Alert>}

        <div className="grid gap-4 md:grid-cols-[1fr_1.1fr]">
          <div className="md:sticky md:top-20 md:self-start">
            <BagMap bags={bags || []} center={center} activeId={hoverId} />
          </div>
          <div className="space-y-3">
            <div className="flex items-baseline justify-between gap-2">
              <h2 className="text-lg font-semibold text-stone-900">{t("home.nearby")}</h2>
              {bags && <span className="text-sm text-stone-500">{t("home.count", { n: bags.length })}</span>}
            </div>
            <p className="-mt-2 text-xs text-stone-400">{usingMyLocation ? t("home.fromYou") : t("home.fromCentre")}</p>
            {bags === null && !error && <LoadingCards />}
            {bags?.length === 0 &&
              (usingMyLocation ? (
                <EmptyState icon={SearchX} title={t("home.emptyFar")} action={<Button variant="secondary" onClick={showMeerut}>{t("home.showMeerut")}</Button>} />
              ) : (
                <EmptyState icon={SearchX} title={t("home.empty")} />
              ))}
            {bags?.map((b) => <BagCard key={b.id} bag={b} active={hoverId === b.id} onHover={setHoverId} />)}
          </div>
        </div>
      </section>

      <div className="text-center">
        <Button variant="ghost" size="sm" icon={RefreshCw} onClick={resetDemo} loading={resetting} data-testid="reset-demo">
          {resetting ? t("home.resetting") : t("home.reset")}
        </Button>
      </div>
    </div>
  );
}
