"use client";
// Customer Home: Samosa Sensex + filters + map + nearby bags list
import dynamic from "next/dynamic";
import { useCallback, useEffect, useState } from "react";
import BagCard from "@/components/BagCard";
import { ErrorBox, Loading } from "@/components/bits";
import Ticker from "@/components/Ticker";
import { api } from "@/lib/api";
import type { Bag } from "@/lib/types";

// Leaflet browser-only hai, isliye server pe render mat karo
const BagMap = dynamic(() => import("@/components/BagMap"), {
  ssr: false,
  loading: () => <div className="h-64 w-full animate-pulse rounded-2xl bg-stone-200 md:h-[420px]" />,
});

const MEERUT = { lat: 28.9845, lng: 77.7064 };
const FILTERS = [
  { key: "all", label: "Sab" },
  { key: "veg", label: "🟢 Veg" },
  { key: "jain", label: "Jain" },
  { key: "egg", label: "🥚 Egg" },
  { key: "nonveg", label: "🍗 Non-veg" },
];

export default function Home() {
  const [filter, setFilter] = useState("all");
  const [center, setCenter] = useState(MEERUT);
  const [bags, setBags] = useState<Bag[] | null>(null);
  const [error, setError] = useState("");
  const [hoverId, setHoverId] = useState<number | null>(null);
  const [locMsg, setLocMsg] = useState("");
  const [resetting, setResetting] = useState(false);

  const load = useCallback(async () => {
    try {
      const d = await api<{ bags: Bag[] }>(`/bags/nearby?lat=${center.lat}&lng=${center.lng}&food_type=${filter}`);
      setBags(d.bags);
      setError("");
    } catch (e: any) {
      setError(e.message);
    }
  }, [center, filter]);

  useEffect(() => {
    load();
    const t = setInterval(load, 30000); // price live girta hai, isliye refresh
    return () => clearInterval(t);
  }, [load]);

  const myLocation = () => {
    if (!navigator.geolocation) return setLocMsg("Is browser me location nahi hai");
    setLocMsg("Location dhoondh rahe hain…");
    navigator.geolocation.getCurrentPosition(
      (p) => {
        setCenter({ lat: p.coords.latitude, lng: p.coords.longitude });
        setLocMsg("Aapki location se 25 km ke andar ke bags");
      },
      () => setLocMsg("Location permission nahi mili, Meerut demo dikha rahe hain"),
      { timeout: 8000 },
    );
  };

  const resetDemo = async () => {
    if (!confirm("Demo data reset karein? Saare demo bags abhi ke time se fresh ban jaayenge.")) return;
    setResetting(true);
    try {
      await api("/demo/reset", { method: "POST" });
      setCenter(MEERUT);
      await load();
    } catch (e: any) {
      setError(e.message);
    }
    setResetting(false);
  };

  return (
    <div className="space-y-4">
      <section className="rounded-3xl bg-gradient-to-br from-brand to-brand-dark p-5 text-white">
        <p className="text-xs font-semibold uppercase tracking-widest text-green-100">Meerut · Demo</p>
        <h1 className="mt-1 text-2xl font-extrabold leading-tight sm:text-3xl">
          Aaj raat ka bacha khana,
          <br />
          <span className="text-orange-200">aadhe se bhi kam daam pe.</span>
        </h1>
        <p className="mt-2 text-sm text-green-50">
          Bakery, mithai aur canteen ke &quot;Zaayo Bags&quot;. Jitni der, utna sasta. Jo na bike, wo NGO ko. Kuch bhi zaaya nahi.
        </p>
      </section>

      <Ticker />

      <div className="flex flex-wrap items-center gap-2">
        {FILTERS.map((f) => (
          <button
            key={f.key}
            onClick={() => setFilter(f.key)}
            className={`chip ${filter === f.key ? "border-brand bg-brand text-white" : "border-stone-300 bg-white text-stone-700 hover:bg-stone-100"}`}
          >
            {f.label}
          </button>
        ))}
        <button onClick={myLocation} className="chip ml-auto border-sky-300 bg-sky-50 text-sky-700 hover:bg-sky-100">
          📍 Meri location
        </button>
      </div>
      {locMsg && <p className="text-xs text-stone-500">{locMsg}</p>}

      {error && <ErrorBox error={error} onRetry={load} />}

      <div className="grid gap-4 md:grid-cols-[1fr_1.1fr]">
        <div className="md:sticky md:top-28 md:self-start">
          <BagMap bags={bags || []} center={center} activeId={hoverId} />
        </div>
        <div className="space-y-3">
          {bags === null && !error && <Loading text="Paas ke bags dhoondh rahe hain…" />}
          {bags?.length === 0 && (
            <div className="card text-center text-sm text-stone-600">
              Abhi is filter me koi bag nahi hai.
              {(center.lat !== MEERUT.lat || center.lng !== MEERUT.lng) && (
                <button className="btn-ghost mt-3 w-full" onClick={() => setCenter(MEERUT)}>
                  Meerut demo dekho
                </button>
              )}
            </div>
          )}
          {bags?.map((b) => <BagCard key={b.id} bag={b} active={hoverId === b.id} onHover={setHoverId} />)}
        </div>
      </div>

      <div className="pt-4 text-center">
        <button onClick={resetDemo} disabled={resetting} className="text-xs font-semibold text-stone-400 underline hover:text-stone-600">
          {resetting ? "Reset ho raha hai…" : "↻ Reset demo data"}
        </button>
      </div>
    </div>
  );
}
