"use client";
// Customer home: hero + live stats + Samosa Sensex + "ending soon" row + big map + bag grid + how it works
import { ArrowDown, ArrowRight, Clock, HandHeart, List, LocateFixed, Map as MapIcon, Package, Percent, RefreshCw, SearchX, ShoppingBag, Store, Timer, TrendingDown, type LucideIcon } from "lucide-react";
import Link from "next/link";
import dynamic from "next/dynamic";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useState } from "react";
import BagCard from "@/components/BagCard";
import { FoodIcon } from "@/components/FoodMark";
import Ticker from "@/components/Ticker";
import { Alert, Button, Card, DemoBadge, EmptyState, Skeleton, SkeletonCard, buttonClass } from "@/components/ui";
import { api } from "@/lib/api";
import { useSession } from "@/lib/auth";
import { demoLogin } from "@/lib/demo";
import { useErrorText, useI18n } from "@/lib/i18n";
import { fmtTime, rupee } from "@/lib/format";
import type { Bag } from "@/lib/types";
import { formatDuration, useNow } from "@/lib/useNow";

// Leaflet works only in the browser
const BagMap = dynamic(() => import("@/components/BagMap"), {
  ssr: false,
  loading: () => <Skeleton className="h-[60vh] w-full rounded-2xl lg:h-[440px]" />,
});

const MEERUT = { lat: 28.9845, lng: 77.7064 }; // default centre (Meerut)
const FILTERS = ["all", "veg", "jain", "egg", "nonveg"] as const;
const SORTS = ["nearest", "discount", "ending", "price"] as const;
type Sort = (typeof SORTS)[number];

function sortBags(bags: Bag[], sort: Sort) {
  const copy = [...bags];
  if (sort === "discount") copy.sort((a, b) => b.effective_off - a.effective_off);
  else if (sort === "ending") copy.sort((a, b) => +new Date(a.pickup_end) - +new Date(b.pickup_end));
  else if (sort === "price") copy.sort((a, b) => a.current_price - b.current_price);
  else copy.sort((a, b) => (a.distance_km ?? 0) - (b.distance_km ?? 0));
  return copy;
}

function DemoButtons() {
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
      if (kind === "shop") router.push("/shop");
      else document.getElementById("bags")?.scrollIntoView({ behavior: "smooth" });
    } catch (e) {
      setError(errText(e));
    }
    setBusy("");
  };
  return (
    <div className="space-y-2" data-testid="try-demo">
      <p className="text-xs font-medium uppercase tracking-wide text-stone-500">{t("demo.title")}</p>
      <div className="flex flex-wrap gap-2">
        <Button variant="secondary" icon={Store} onClick={() => go("shop")} loading={busy === "shop"} disabled={!!busy} data-testid="demo-shop">
          {t("demo.shop")}
        </Button>
        <Button variant="secondary" icon={ShoppingBag} onClick={() => go("customer")} loading={busy === "customer"} disabled={!!busy} data-testid="demo-customer">
          {t("demo.customer")}
        </Button>
      </div>
      <p className="text-xs text-stone-500">{t("demo.subtitle")}</p>
      {error && <Alert>{error}</Alert>}
    </div>
  );
}

function Stat({ icon: Icon, label, value }: { icon: LucideIcon; label: string; value: string }) {
  return (
    <div className="flex h-full flex-col justify-between gap-3 rounded-2xl bg-white/10 p-4 ring-1 ring-inset ring-white/10">
      <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-white/15">
        <Icon className="h-4 w-4 text-white" aria-hidden />
      </span>
      <div>
        <p className="text-xl font-bold leading-tight tracking-tight text-white tabular-nums sm:text-2xl lg:text-3xl">{value}</p>
        <p className="mt-0.5 text-xs text-green-100">{label}</p>
      </div>
    </div>
  );
}

export default function Home() {
  const { t } = useI18n();
  const errText = useErrorText();
  const [session, ready] = useSession();
  const now = useNow(30000);
  const [filter, setFilter] = useState<(typeof FILTERS)[number]>("all");
  const [sort, setSort] = useState<Sort>("nearest");
  const [view, setView] = useState<"list" | "map">("list"); // mobile only
  const [center, setCenter] = useState(MEERUT);
  const [usingMyLocation, setUsingMyLocation] = useState(false);
  const [bags, setBags] = useState<Bag[] | null>(null);
  const [allBags, setAllBags] = useState<Bag[] | null>(null); // unfiltered, for stats + ending soon
  const [error, setError] = useState("");
  const [activeId, setActiveId] = useState<number | null>(null);
  const [notice, setNotice] = useState("");
  const [resetting, setResetting] = useState(false);

  const load = useCallback(async () => {
    try {
      const q = `lat=${center.lat}&lng=${center.lng}`;
      const [filtered, all] = await Promise.all([
        api<{ bags: Bag[] }>(`/bags/nearby?${q}&food_type=${filter}`),
        filter === "all" ? null : api<{ bags: Bag[] }>(`/bags/nearby?${q}`),
      ]);
      setBags(filtered.bags);
      setAllBags((all || filtered).bags);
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

  const sorted = useMemo(() => (bags ? sortBags(bags, sort) : null), [bags, sort]);
  const endingSoon = useMemo(() => (allBags ? sortBags(allBags, "ending").slice(0, 6) : []), [allBags]); // pickups that close first
  const stats = useMemo(() => {
    if (!allBags?.length) return null;
    const drops = allBags.map((b) => (b.next_drop_at ? +new Date(b.next_drop_at) - now : Infinity)).filter((x) => x > 0);
    const nextDrop = Math.min(...drops);
    return {
      live: allBags.length,
      avgOff: Math.round(allBags.reduce((s, b) => s + b.effective_off, 0) / allBags.length),
      nextDrop: Number.isFinite(nextDrop) ? formatDuration(nextDrop, t) : "—",
      left: allBags.reduce((s, b) => s + b.qty_left, 0),
    };
  }, [allBags, now, t]);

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

  const selectFromMap = (id: number) => {
    setActiveId(id);
    document.getElementById(`bag-${id}`)?.scrollIntoView({ behavior: "smooth", block: "center" });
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

  const map = (cls: string) => <BagMap bags={sorted || []} center={center} activeId={activeId} onSelect={selectFromMap} className={cls} />;

  return (
    <div className="space-y-10">
      {/* Hero */}
      <section className="grid gap-4 lg:grid-cols-[1.25fr_1fr]">
        <div className="relative overflow-hidden rounded-3xl border border-orange-100 bg-[#fffaf3] p-6 sm:p-8" data-testid="hero">
          <div aria-hidden className="food-hero-pattern pointer-events-none absolute inset-0 opacity-40" />
          <div className="relative flex h-full flex-col justify-center gap-5">
          <div className="flex items-center gap-2">
            <span className="text-xs font-semibold uppercase tracking-wider text-brand-dark">{t("home.eyebrow")}</span>
            <DemoBadge />
          </div>
          <div>
            <h1 className="text-3xl font-bold leading-tight tracking-tight text-stone-900 sm:text-5xl">
              {t("home.title")} <span className="text-brand">{t("home.titleAccent")}</span>
            </h1>
            <p className="mt-3 max-w-xl text-stone-600">{t("home.subtitle")}</p>
          </div>
          <div>
            <a href="#bags" className={buttonClass("primary", "lg")}>
              <ArrowDown className="h-4 w-4" aria-hidden />
              {t("home.ctaBrowse")}
            </a>
          </div>
          {ready && !session && <DemoButtons />}
          </div>
        </div>

        <div className="relative flex flex-col gap-4 overflow-hidden rounded-3xl bg-brand-dark p-5 text-white shadow-sm sm:p-6" data-testid="home-stats">
          <div aria-hidden className="food-pattern-light pointer-events-none absolute inset-0" />
          <div className="relative flex items-start justify-between gap-2">
            <div>
              <p className="text-lg font-semibold">{t("home.statsTitle")}</p>
              <p className="mt-0.5 flex items-center gap-1 text-xs text-green-100">
                <Clock className="h-3.5 w-3.5" aria-hidden />
                {t("home.statsUpdated", { time: fmtTime(new Date(now).toISOString()) })}
              </p>
            </div>
            <span className="rounded-full bg-white/15 px-2 py-0.5 text-xs font-medium text-white">{t("common.demoData")}</span>
          </div>
          {stats ? (
            <div className="relative grid flex-1 grid-cols-2 grid-rows-2 gap-2">
              <Stat icon={ShoppingBag} label={t("home.statLive")} value={String(stats.live)} />
              <Stat icon={Percent} label={t("home.statAvgOff")} value={`${stats.avgOff}%`} />
              <Stat icon={TrendingDown} label={t("home.statNextDrop")} value={stats.nextDrop} />
              <Stat icon={Package} label={t("home.statLeft")} value={String(stats.left)} />
            </div>
          ) : (
            <div className="relative grid flex-1 grid-cols-2 gap-2">
              {[0, 1, 2, 3].map((i) => (
                <div key={i} className="h-24 animate-pulse rounded-2xl bg-white/10" />
              ))}
            </div>
          )}
          {endingSoon[0] && (
            <Link
              href={`/bag/${endingSoon[0].id}`}
              className="relative flex items-center gap-3 rounded-2xl bg-white p-3 text-stone-900 shadow-sm transition hover:bg-orange-50"
              data-testid="stats-ending"
            >
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-orange-50 text-orange-600">
                <Timer className="h-5 w-5" aria-hidden />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-xs font-medium text-orange-700">
                  {t("home.endingSoon")} · {t("countdown.endsIn", { t: formatDuration(+new Date(endingSoon[0].pickup_end) - now, t) })}
                </span>
                <span className="block truncate text-sm font-semibold">{endingSoon[0].title}</span>
              </span>
              <span className="shrink-0 text-lg font-bold text-brand-dark tabular-nums">{rupee(endingSoon[0].current_price)}</span>
              <ArrowRight className="h-4 w-4 shrink-0 text-stone-400" aria-hidden />
            </Link>
          )}
        </div>
      </section>

      <Ticker />

      {/* Ending soon */}
      {endingSoon.length > 0 && (
        <section className="space-y-3">
          <div>
            <h2 className="text-xl font-semibold tracking-tight text-stone-900">{t("home.endingSoon")}</h2>
            <p className="text-sm text-stone-500">{t("home.endingSoonSub")}</p>
          </div>
          <div className="-mx-4 flex snap-x gap-3 overflow-x-auto px-4 pb-2">
            {endingSoon.map((b) => (
              <BagCard key={b.id} bag={b} now={now} compact />
            ))}
          </div>
        </section>
      )}

      {/* Browse */}
      <section id="bags" className="scroll-mt-24 space-y-4">
        <div className="flex flex-wrap items-end justify-between gap-2">
          <div>
            <h2 className="text-xl font-semibold tracking-tight text-stone-900">{t("home.browseTitle")}</h2>
            <p className="text-sm text-stone-500">
              {bags ? `${t("home.count", { n: bags.length })} · ` : ""}
              {usingMyLocation ? t("home.fromYou") : t("home.fromCentre")}
            </p>
          </div>
          <div className="flex items-center gap-2">
            <label className="flex h-9 items-center gap-1.5 rounded-xl border border-stone-300 bg-white px-2.5 text-sm text-stone-700">
              <span className="text-stone-500">{t("home.sort")}</span>
              <select value={sort} onChange={(e) => setSort(e.target.value as Sort)} className="bg-transparent font-medium focus:outline-none" data-testid="sort">
                {SORTS.map((s) => (
                  <option key={s} value={s}>
                    {t(`home.sort${s[0].toUpperCase()}${s.slice(1)}`)}
                  </option>
                ))}
              </select>
            </label>
            <Button variant="secondary" size="sm" icon={LocateFixed} onClick={myLocation} data-testid="my-location">
              <span className="hidden sm:inline">{t("home.myLocation")}</span>
            </Button>
          </div>
        </div>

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
          {/* Mobile: list or map */}
          <div className="ml-auto flex rounded-xl border border-stone-300 bg-white p-0.5 lg:hidden" role="tablist">
            {(["list", "map"] as const).map((v) => (
              <button
                key={v}
                role="tab"
                aria-selected={view === v}
                onClick={() => setView(v)}
                data-testid={`view-${v}`}
                className={`inline-flex h-8 items-center gap-1 rounded-lg px-2.5 text-sm font-medium ${view === v ? "bg-stone-900 text-white" : "text-stone-600"}`}
              >
                {v === "list" ? <List className="h-4 w-4" aria-hidden /> : <MapIcon className="h-4 w-4" aria-hidden />}
                {t(v === "list" ? "home.viewList" : "home.viewMap")}
              </button>
            ))}
          </div>
        </div>
        {notice && <p className="text-sm text-stone-500">{notice}</p>}
        {error && <Alert onRetry={load}>{error}</Alert>}

        {/* Desktop: big map on top. Mobile: map only in Map view */}
        <div className="hidden lg:block">{map("h-[440px]")}</div>
        {view === "map" && <div className="lg:hidden">{map("h-[60vh]")}</div>}

        <div className={view === "map" ? "hidden lg:block" : ""}>
          {sorted === null && !error && (
            <div className="space-y-3">
              <p className="text-sm text-stone-500">{t("common.wakingUp")}</p>
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3" data-testid="loading">
                {[0, 1, 2].map((i) => (
                  <SkeletonCard key={i} />
                ))}
              </div>
            </div>
          )}
          {sorted?.length === 0 &&
            (usingMyLocation ? (
              <EmptyState icon={SearchX} title={t("home.emptyFar")} action={<Button variant="secondary" onClick={showMeerut}>{t("home.showMeerut")}</Button>} />
            ) : (
              <EmptyState icon={SearchX} title={t("home.empty")} />
            ))}
          {sorted && sorted.length > 0 && (
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {sorted.map((b) => (
                <BagCard key={b.id} bag={b} now={now} active={activeId === b.id} onHover={setActiveId} />
              ))}
            </div>
          )}
        </div>
      </section>

      {/* How it works */}
      <section className="space-y-4">
        <h2 className="text-xl font-semibold tracking-tight text-stone-900">{t("home.howTitle")}</h2>
        <div className="grid gap-3 md:grid-cols-3">
          {[
            { icon: Store, title: t("home.how1Title"), body: t("home.how1Body") },
            { icon: TrendingDown, title: t("home.how2Title"), body: t("home.how2Body") },
            { icon: HandHeart, title: t("home.how3Title"), body: t("home.how3Body") },
          ].map(({ icon: Icon, title, body }, i) => (
            <Card key={title} className="flex gap-3">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-green-50 text-brand-dark">
                <Icon className="h-5 w-5" aria-hidden />
              </span>
              <div>
                <p className="text-xs font-semibold text-stone-400">0{i + 1}</p>
                <p className="font-semibold text-stone-900">{title}</p>
                <p className="mt-1 text-sm text-stone-500">{body}</p>
              </div>
            </Card>
          ))}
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
