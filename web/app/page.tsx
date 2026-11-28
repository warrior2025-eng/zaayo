"use client";
// Customer home (long page): hero + live area stats, Samosa Sensex, impact totals, ending soon, biggest drops,
// map + bag grid, shops nearby, how it works, for-shops call to action, safety & trust, FAQ.
import { ArrowDown, Bike, HandHeart, List, LocateFixed, Map as MapIcon, RefreshCw, SearchX, ShoppingBag, Store, TrendingDown } from "lucide-react";
import dynamic from "next/dynamic";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useState } from "react";
import BagCard from "@/components/BagCard";
import { FoodIcon } from "@/components/FoodMark";
import ImpactBand from "@/components/home/ImpactBand";
import { Faq, ShopCta, TrustGrid } from "@/components/home/InfoSections";
import ShopsRow, { type ShopRow } from "@/components/home/ShopsRow";
import StatsCard, { nearestLabel, type Nearest } from "@/components/home/StatsCard";
import Ticker from "@/components/Ticker";
import { Alert, Button, Card, DemoBadge, EmptyState, Skeleton, SkeletonCard, buttonClass } from "@/components/ui";
import { api } from "@/lib/api";
import { useSession } from "@/lib/auth";
import { demoLogin } from "@/lib/demo";
import { placeName } from "@/lib/geo";
import { useErrorText, useI18n } from "@/lib/i18n";
import type { Bag } from "@/lib/types";
import { useNow } from "@/lib/useNow";

// Leaflet works only in the browser
const BagMap = dynamic(() => import("@/components/BagMap"), {
  ssr: false,
  loading: () => <Skeleton className="h-[60vh] w-full rounded-2xl lg:h-[440px]" />,
});

const MEERUT = { lat: 28.9845, lng: 77.7064 }; // default centre (Meerut)
const FILTERS = ["all", "veg", "jain", "egg", "nonveg"] as const;
const SORTS = ["nearest", "discount", "ending", "price"] as const;
const RADII = [5, 10, 25, 50, 100] as const;
type Sort = (typeof SORTS)[number];

function sortBags(bags: Bag[], sort: Sort) {
  const copy = [...bags];
  if (sort === "discount") copy.sort((a, b) => b.effective_off - a.effective_off);
  else if (sort === "ending") copy.sort((a, b) => +new Date(a.pickup_end) - +new Date(b.pickup_end));
  else if (sort === "price") copy.sort((a, b) => a.current_price - b.current_price);
  else copy.sort((a, b) => (a.distance_km ?? 0) - (b.distance_km ?? 0));
  return copy;
}

function SectionTitle({ title, sub }: { title: string; sub?: string }) {
  return (
    <div>
      <h2 className="text-xl font-semibold tracking-tight text-stone-900">{title}</h2>
      {sub && <p className="text-sm text-stone-500">{sub}</p>}
    </div>
  );
}

export default function Home() {
  const { t, locale } = useI18n();
  const errText = useErrorText();
  const router = useRouter();
  const [session, ready] = useSession();
  const now = useNow(30000);
  const [filter, setFilter] = useState<(typeof FILTERS)[number]>("all");
  const [onlyDelivery, setOnlyDelivery] = useState(false); // show only bags that can be delivered
  const [sort, setSort] = useState<Sort>("nearest");
  const [radius, setRadius] = useState<number>(25);
  const [view, setView] = useState<"list" | "map">("list"); // phones only
  const [center, setCenter] = useState(MEERUT);
  const [area, setArea] = useState<string | null>(null); // place name of the centre (null = Meerut default)
  const [usingMyLocation, setUsingMyLocation] = useState(false);
  const [bags, setBags] = useState<Bag[] | null>(null); // filtered
  const [allBags, setAllBags] = useState<Bag[] | null>(null); // unfiltered: stats, ending soon, deals
  const [nearest, setNearest] = useState<Nearest>(null);
  const [shops, setShops] = useState<ShopRow[] | null>(null);
  const [error, setError] = useState("");
  const [activeId, setActiveId] = useState<number | null>(null);
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState<"" | "reset" | "shop" | "customer">("");
  const [refreshKey, setRefreshKey] = useState(0);

  const load = useCallback(async () => {
    try {
      const q = `lat=${center.lat}&lng=${center.lng}&radius_km=${radius}`;
      type Nearby = { bags: Bag[]; nearest_outside: Nearest };
      const [all, filtered, shopList] = await Promise.all([
        api<Nearby>(`/bags/nearby?${q}`),
        filter === "all" ? null : api<Nearby>(`/bags/nearby?${q}&food_type=${filter}`),
        api<{ shops: ShopRow[] }>(`/shops?${q}`),
      ]);
      setAllBags(all.bags);
      setBags((filtered || all).bags);
      setNearest(all.nearest_outside);
      setShops(shopList.shops);
      setError("");
    } catch (e) {
      setError(errText(e));
    }
  }, [center, radius, filter, errText]);

  useEffect(() => {
    load();
    const id = setInterval(load, 30000); // prices drop live, so refresh
    // back to this tab / page (e.g. after a demo reset elsewhere): refresh at once, so no card points to an old bag
    const onShow = () => document.visibilityState === "visible" && load();
    document.addEventListener("visibilitychange", onShow);
    window.addEventListener("pageshow", onShow);
    return () => {
      clearInterval(id);
      document.removeEventListener("visibilitychange", onShow);
      window.removeEventListener("pageshow", onShow);
    };
  }, [load]);

  const sorted = useMemo(
    () => (bags ? sortBags(onlyDelivery ? bags.filter((b) => b.delivery) : bags, sort) : null),
    [bags, sort, onlyDelivery],
  );
  const endingSoon = useMemo(() => (allBags ? sortBags(allBags, "ending").slice(0, 6) : []), [allBags]);
  const deals = useMemo(() => (allBags ? sortBags(allBags, "discount").slice(0, 6) : []), [allBags]);

  /** Move the search centre and look up the place name (OpenStreetMap) */
  const moveTo = async (lat: number, lng: number, mine: boolean) => {
    setCenter({ lat, lng });
    setUsingMyLocation(mine);
    setArea(null);
    setBags(null);
    setAllBags(null);
    setArea(await placeName(lat, lng, locale === "hi" ? "hi" : "en"));
  };

  const myLocation = () => {
    if (!navigator.geolocation) return setNotice(t("home.locationUnsupported"));
    setNotice(t("home.locating"));
    navigator.geolocation.getCurrentPosition(
      (p) => {
        moveTo(p.coords.latitude, p.coords.longitude, true);
        setNotice(t("home.locationOk"));
      },
      () => setNotice(t("home.locationDenied")),
      { timeout: 8000 },
    );
  };

  const showMeerut = () => {
    setCenter(MEERUT);
    setArea(null);
    setUsingMyLocation(false);
    setNotice("");
  };

  const selectFromMap = (id: number) => {
    setActiveId(id);
    document.getElementById(`bag-${id}`)?.scrollIntoView({ behavior: "smooth", block: "center" });
  };

  const tryDemo = async (kind: "shop" | "customer") => {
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

  const resetDemo = async () => {
    if (!confirm(t("home.resetConfirm"))) return;
    setBusy("reset");
    try {
      await api("/demo/reset", { method: "POST" });
      showMeerut();
      await load();
      setRefreshKey((k) => k + 1);
      setNotice(t("home.resetDone"));
    } catch (e) {
      setError(errText(e));
    }
    setBusy("");
  };

  const areaName = area || (usingMyLocation ? t("home.area") : t("home.eyebrow"));
  const map = (cls: string) => <BagMap bags={sorted || []} center={center} activeId={activeId} onSelect={selectFromMap} className={cls} />;

  return (
    <div className="space-y-12">
      {/* Hero */}
      <section className="grid gap-4 lg:grid-cols-[1.25fr_1fr]">
        <div className="relative overflow-hidden rounded-3xl bg-stone-900 p-6 shadow-lg sm:p-8" data-testid="hero">
          {/* real food photo with a dark fade, so the white text stays readable */}
          <Image src="/food/canteen-1.jpg" alt="" fill priority sizes="(max-width: 1024px) 100vw, 60vw" className="object-cover" />
          <div aria-hidden className="pointer-events-none absolute inset-0 bg-gradient-to-r from-stone-950/95 via-stone-950/80 to-stone-950/40" />
          <div aria-hidden className="pointer-events-none absolute inset-0 bg-gradient-to-t from-stone-950/70 via-transparent to-transparent" />
          <div className="relative flex h-full flex-col justify-center gap-5">
            <div className="flex items-center gap-2">
              <span className="text-xs font-semibold uppercase tracking-wider text-amber-300" data-testid="hero-area">
                {areaName}
              </span>
              <DemoBadge />
            </div>
            <div>
              <h1 className="text-3xl font-bold leading-tight tracking-tight text-white sm:text-5xl">
                {t("home.title")}{" "}
                <span className="bg-gradient-to-r from-lime-300 via-green-300 to-amber-300 bg-clip-text text-transparent">{t("home.titleAccent")}</span>
              </h1>
              <p className="mt-3 max-w-xl text-white/85">{t("home.subtitle")}</p>
            </div>
            {/* a row of real dishes */}
            <div className="flex items-center gap-3" data-testid="hero-foods">
              <div className="flex -space-x-3">
                {["bakery-1", "mithai-2", "cafe-2", "cafe-1", "biryani-1"].map((p) => (
                  <span key={p} className="relative h-11 w-11 overflow-hidden rounded-full ring-2 ring-white/90 sm:h-12 sm:w-12">
                    <Image src={`/food/${p}.jpg`} alt="" fill sizes="48px" className="object-cover" />
                  </span>
                ))}
              </div>
              <p className="text-xs font-medium text-white/80 sm:text-sm">{t("home.heroFoods")}</p>
            </div>
            <div>
              <a href="#bags" className={buttonClass("primary", "lg")}>
                <ArrowDown className="h-4 w-4" aria-hidden />
                {t("home.ctaBrowse")}
              </a>
            </div>
            {ready && !session && (
              <div className="space-y-2" data-testid="try-demo">
                <p className="text-xs font-medium uppercase tracking-wide text-white/70">{t("demo.title")}</p>
                <div className="flex flex-wrap gap-2">
                  <Button variant="secondary" icon={Store} onClick={() => tryDemo("shop")} loading={busy === "shop"} disabled={!!busy} data-testid="demo-shop">
                    {t("demo.shop")}
                  </Button>
                  <Button variant="secondary" icon={ShoppingBag} onClick={() => tryDemo("customer")} loading={busy === "customer"} disabled={!!busy} data-testid="demo-customer">
                    {t("demo.customer")}
                  </Button>
                </div>
                <p className="text-xs text-white/70">{t("demo.subtitle")}</p>
              </div>
            )}
          </div>
        </div>
        <StatsCard bags={allBags} nearest={nearest} radius={radius} now={now} area={areaName} onGoTo={(lat, lng) => moveTo(lat, lng, false)} />
      </section>

      <Ticker />

      <ImpactBand refreshKey={refreshKey} />

      {endingSoon.length > 0 && (
        <section className="space-y-3">
          <SectionTitle title={t("home.endingSoon")} sub={t("home.endingSoonSub")} />
          <div className="-mx-4 flex snap-x gap-3 overflow-x-auto px-4 pb-2">
            {endingSoon.map((b) => (
              <BagCard key={b.id} bag={b} now={now} compact />
            ))}
          </div>
        </section>
      )}

      {deals.length > 0 && (
        <section className="space-y-3" data-testid="deals">
          <SectionTitle title={t("home.dealsTitle")} sub={t("home.dealsSub")} />
          <div className="-mx-4 flex snap-x gap-3 overflow-x-auto px-4 pb-2">
            {deals.map((b) => (
              <BagCard key={b.id} bag={b} now={now} compact />
            ))}
          </div>
        </section>
      )}

      {/* Browse */}
      <section id="bags" className="scroll-mt-24 space-y-4">
        <div className="flex flex-wrap items-end justify-between gap-2">
          <SectionTitle
            title={t("home.browseTitle")}
            sub={`${bags ? `${t("home.count", { n: bags.length })} · ` : ""}${usingMyLocation ? t("home.fromYou") : t("home.fromCentre")}`}
          />
          <div className="flex flex-wrap items-center gap-2">
            <label className="flex h-9 items-center gap-1.5 rounded-xl border border-stone-300 bg-white px-2.5 text-sm text-stone-700">
              <span className="text-stone-500">{t("home.radius")}</span>
              <select value={radius} onChange={(e) => setRadius(Number(e.target.value))} className="bg-transparent font-medium focus:outline-none" data-testid="radius">
                {RADII.map((r) => (
                  <option key={r} value={r}>
                    {t("home.radiusKm", { n: r })}
                  </option>
                ))}
              </select>
            </label>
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
          <button
            data-testid="filter-delivery"
            onClick={() => setOnlyDelivery((v) => !v)}
            aria-pressed={onlyDelivery}
            className={`inline-flex h-9 items-center gap-1.5 rounded-full border px-3.5 text-sm font-medium transition ${
              onlyDelivery ? "border-blue-700 bg-blue-700 text-white" : "border-blue-200 bg-blue-50 text-blue-800 hover:bg-blue-100"
            }`}
          >
            <Bike className="h-4 w-4" aria-hidden />
            {t("fulfil.badge")}
          </button>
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
          {sorted?.length === 0 && (
            <EmptyState
              icon={SearchX}
              title={allBags?.length ? t("home.empty") : t("home.statsEmptyTitle", { km: radius })}
              body={!allBags?.length && nearest ? t("home.statsEmptyNearest", { shop: nearestLabel(nearest, t), km: Math.round(nearest.distance_km) }) : undefined}
              action={
                !allBags?.length && nearest ? (
                  <Button variant="secondary" onClick={() => moveTo(nearest.lat, nearest.lng, false)}>
                    {t("home.showThere")}
                  </Button>
                ) : undefined
              }
            />
          )}
          {sorted && sorted.length > 0 && (
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {sorted.map((b) => (
                <BagCard key={b.id} bag={b} now={now} active={activeId === b.id} onHover={setActiveId} />
              ))}
            </div>
          )}
        </div>
      </section>

      <ShopsRow shops={shops} />

      {/* How it works */}
      <section className="space-y-4">
        <SectionTitle title={t("home.howTitle")} />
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

      <ShopCta showDemo={ready && session?.role !== "shop"} onDemo={() => tryDemo("shop")} />

      <TrustGrid />

      <Faq />

      <div className="text-center">
        <Button variant="ghost" size="sm" icon={RefreshCw} onClick={resetDemo} loading={busy === "reset"} data-testid="reset-demo">
          {busy === "reset" ? t("home.resetting") : t("home.reset")}
        </Button>
      </div>
    </div>
  );
}
