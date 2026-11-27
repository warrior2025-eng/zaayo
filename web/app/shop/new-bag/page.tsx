"use client";
// Hindi Voice Listing: 🎙️ bolo -> draft -> confirm -> live. Text aur normal form bhi.
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { ErrorBox, FoodDot, Loading } from "@/components/bits";
import { useRequireShop } from "@/components/useRequireShop";
import { api } from "@/lib/api";
import { fmtTime, FOOD_TYPES, istTimeToIso, rupee } from "@/lib/format";

type Draft = {
  title: string;
  qty_total: number;
  original_value: number | null;
  min_price: number | null;
  food_type: string;
  pickup_start: string;
  pickup_end: string;
  packed_at: string;
  missing?: string[];
  source?: string;
  heard?: string;
};

const EXAMPLE = "Aaj 5 bag 99 rupaye 9 baje tak veg";

// ISO -> "HH:MM" (IST), time input ke liye
const toHHMM = (iso: string) => fmtTime(iso);

function emptyDraft(): Draft {
  const now = new Date();
  const end = new Date(now.getTime() + 3 * 3600 * 1000);
  return {
    title: "Surprise Zaayo Bag",
    qty_total: 3,
    original_value: 150,
    min_price: 50,
    food_type: "veg",
    pickup_start: now.toISOString(),
    pickup_end: end.toISOString(),
    packed_at: now.toISOString(),
  };
}

export default function NewBagPage() {
  const session = useRequireShop();
  const router = useRouter();
  const [text, setText] = useState("");
  const [draft, setDraft] = useState<Draft | null>(null);
  const [listening, setListening] = useState(false);
  const [micOk, setMicOk] = useState(true);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const recRef = useRef<any>(null);

  useEffect(() => {
    const SR = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    setMicOk(!!SR);
  }, []);

  if (!session) return <Loading />;

  const parse = async (t: string) => {
    if (!t.trim()) return;
    setBusy(true);
    setError("");
    try {
      setDraft(await api<Draft>("/voice/parse", { body: { text: t } }));
    } catch (e: any) {
      setError(e.message);
    }
    setBusy(false);
  };

  const startMic = () => {
    const SR = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SR) return setMicOk(false);
    const rec = new SR();
    rec.lang = "hi-IN";
    rec.interimResults = true;
    rec.maxAlternatives = 1;
    let finalText = "";
    rec.onresult = (e: any) => {
      let t = "";
      for (let i = 0; i < e.results.length; i++) t += e.results[i][0].transcript;
      setText(t);
      if (e.results[e.results.length - 1].isFinal) finalText = t;
    };
    rec.onerror = (e: any) => {
      setError(e.error === "not-allowed" ? "Mic permission nahi mili. Neeche likh ke try karo." : `Mic error: ${e.error}`);
      setListening(false);
    };
    rec.onend = () => {
      setListening(false);
      if (finalText) parse(finalText);
    };
    recRef.current = rec;
    setError("");
    setListening(true);
    rec.start();
  };

  const stopMic = () => recRef.current?.stop();

  const confirmLive = async () => {
    if (!draft) return;
    if (!draft.original_value || !draft.min_price) return setError("Price daalo");
    setBusy(true);
    setError("");
    try {
      await api("/shop/bags", {
        auth: true,
        body: {
          title: draft.title,
          food_type: draft.food_type,
          original_value: Number(draft.original_value),
          min_price: Number(draft.min_price),
          qty_total: Number(draft.qty_total),
          pickup_start: draft.pickup_start,
          pickup_end: draft.pickup_end,
          packed_at: draft.packed_at,
        },
      });
      router.push("/shop");
    } catch (e: any) {
      setError(e.message);
    }
    setBusy(false);
  };

  const set = (k: keyof Draft, v: any) => setDraft((d) => (d ? { ...d, [k]: v } : d));
  const setTime = (k: "pickup_start" | "pickup_end" | "packed_at", hhmm: string) => {
    if (!hhmm || !draft) return;
    let iso = istTimeToIso(hhmm);
    // end time aaj nikal chuka hai to kal ka maano
    if (k === "pickup_end" && new Date(iso) < new Date()) iso = istTimeToIso(hhmm, 1);
    set(k, new Date(iso).toISOString());
  };

  return (
    <div className="mx-auto max-w-lg space-y-4">
      <h1 className="text-2xl font-extrabold">Naya Zaayo Bag</h1>

      <div className="card space-y-3 text-center">
        <p className="text-sm text-stone-600">Hindi/Hinglish me bolo, jaise:</p>
        <button className="rounded-xl bg-stone-100 px-3 py-2 text-sm font-semibold text-stone-800" onClick={() => { setText(EXAMPLE); parse(EXAMPLE); }}>
          &quot;{EXAMPLE}&quot; ↵
        </button>
        <div>
          <button
            onClick={listening ? stopMic : startMic}
            disabled={!micOk || busy}
            className={`mx-auto flex h-24 w-24 items-center justify-center rounded-full text-4xl text-white shadow-lg transition ${
              listening ? "animate-pulse bg-red-500" : "bg-accent hover:bg-orange-600"
            } disabled:bg-stone-300`}
            aria-label="Mic"
          >
            🎙️
          </button>
          <p className="mt-2 text-xs text-stone-500">
            {listening ? "Sun rahe hain… bolke ruk jao" : micOk ? "Tap karke bolo (Chrome/Edge me chalega)" : "Is browser me mic nahi chalega, Chrome/Edge use karo ya neeche likho"}
          </p>
        </div>
        <div className="flex gap-2">
          <input className="input" placeholder="Ya yahan likho…" value={text} onChange={(e) => setText(e.target.value)} onKeyDown={(e) => e.key === "Enter" && parse(text)} />
          <button className="btn-primary" onClick={() => parse(text)} disabled={busy || !text.trim()}>
            Samjho
          </button>
        </div>
        {!draft && (
          <button className="text-xs text-stone-500 underline" onClick={() => setDraft(emptyDraft())}>
            Bina voice ke normal form bharo
          </button>
        )}
      </div>

      {error && <ErrorBox error={error} />}

      {draft && (
        <div className="card space-y-3 border-accent">
          <div className="flex items-center justify-between">
            <h2 className="font-extrabold">Draft check karo</h2>
            {draft.source && (
              <span className="text-xs text-stone-500">{draft.source === "gemini" ? "🤖 Gemini AI" : "⚙️ Rule parser"}</span>
            )}
          </div>
          {draft.heard && <p className="text-xs italic text-stone-500">Suna: &quot;{draft.heard}&quot;</p>}
          {!!draft.missing?.length && (
            <p className="rounded-lg bg-amber-50 p-2 text-xs text-amber-800">Ye samajh nahi aaya, haath se bharo: {draft.missing.join(", ")}</p>
          )}
          <div>
            <label className="label">Naam</label>
            <input className="input" value={draft.title} onChange={(e) => set("title", e.target.value)} />
          </div>
          <div className="grid grid-cols-3 gap-2">
            <div>
              <label className="label">Kitne bag</label>
              <input className="input" type="number" min={1} value={draft.qty_total} onChange={(e) => set("qty_total", e.target.value)} />
            </div>
            <div>
              <label className="label">Value ₹</label>
              <input className="input" type="number" min={1} value={draft.original_value ?? ""} onChange={(e) => set("original_value", e.target.value)} />
            </div>
            <div>
              <label className="label">Min ₹</label>
              <input className="input" type="number" min={1} value={draft.min_price ?? ""} onChange={(e) => set("min_price", e.target.value)} />
            </div>
          </div>
          <div>
            <label className="label">Khana</label>
            <div className="flex flex-wrap gap-2">
              {Object.keys(FOOD_TYPES).map((k) => (
                <button
                  key={k}
                  onClick={() => set("food_type", k)}
                  className={`chip flex items-center gap-1 ${draft.food_type === k ? "border-brand bg-brand-light" : "border-stone-300"}`}
                >
                  <FoodDot type={k} />
                </button>
              ))}
            </div>
          </div>
          <div className="grid grid-cols-3 gap-2">
            <div>
              <label className="label">Pickup se</label>
              <input className="input" type="time" value={toHHMM(draft.pickup_start)} onChange={(e) => setTime("pickup_start", e.target.value)} />
            </div>
            <div>
              <label className="label">Pickup tak</label>
              <input className="input" type="time" value={toHHMM(draft.pickup_end)} onChange={(e) => setTime("pickup_end", e.target.value)} />
            </div>
            <div>
              <label className="label">Packed *</label>
              <input className="input" type="time" value={toHHMM(draft.packed_at)} onChange={(e) => setTime("packed_at", e.target.value)} />
            </div>
          </div>
          <p className="text-xs text-stone-500">
            Price: {rupee(Number(draft.original_value) * 0.7)} → {rupee(Number(draft.original_value) * 0.5)} → {rupee(Math.max(Number(draft.min_price), Number(draft.original_value) * 0.3))} (30/50/70% off, min ke neeche nahi). Packed time zaroori hai: 12 ghante se purana khana sirf animal feed me jaata hai.
          </p>
          <button className="btn-primary w-full py-3 text-base" onClick={confirmLive} disabled={busy}>
            {busy ? "Live ho raha hai…" : "✅ Confirm karke LIVE karo"}
          </button>
        </div>
      )}
    </div>
  );
}
