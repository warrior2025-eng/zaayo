"use client";
// Voice listing: speak (Hindi, in every UI language) -> draft -> confirm -> live. Plain form and typing also work.
import { ArrowRight, Check, Mic, Square } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { FoodIcon } from "@/components/FoodMark";
import { Alert, Badge, Button, Card, Field, Input, LoadingCards, PageTitle } from "@/components/ui";
import { useRequireShop } from "@/components/useRequireShop";
import { api } from "@/lib/api";
import { FOOD_TYPE_KEYS, hhmm, istTimeToIso, rupee } from "@/lib/format";
import { useErrorText, useI18n } from "@/lib/i18n";

type Draft = {
  title: string;
  qty_total: number | string;
  original_value: number | string | null;
  min_price: number | string | null;
  food_type: string;
  pickup_start: string;
  pickup_end: string;
  packed_at: string;
  missing?: string[];
  source?: string;
  heard?: string;
};

const FIELD_KEYS: Record<string, string> = { qty: "newBag.fieldQty", price: "newBag.fieldPrice", end_time: "newBag.fieldEnd" };

export default function NewBagPage() {
  const session = useRequireShop();
  const { t, locale } = useI18n();
  const errText = useErrorText();
  const router = useRouter();
  const [speech, setSpeech] = useState<"hi" | "en">(locale === "en" ? "en" : "hi"); // Hindi always available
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
    return () => recRef.current?.abort?.();
  }, []);

  if (!session) return <LoadingCards count={1} />;

  const emptyDraft = (): Draft => {
    const now = new Date();
    return {
      title: t("newBag.defaultName"),
      qty_total: 3,
      original_value: 150,
      min_price: 50,
      food_type: "veg",
      pickup_start: now.toISOString(),
      pickup_end: new Date(now.getTime() + 3 * 3600 * 1000).toISOString(),
      packed_at: now.toISOString(),
    };
  };

  const parse = async (sentence: string) => {
    if (!sentence.trim()) return;
    setBusy(true);
    setError("");
    try {
      setDraft(await api<Draft>("/voice/parse", { body: { text: sentence } }));
    } catch (e) {
      setError(errText(e));
    }
    setBusy(false);
  };

  const startMic = () => {
    const SR = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SR) return setMicOk(false);
    const rec = new SR();
    rec.lang = speech === "en" ? "en-IN" : "hi-IN"; // Hindi speech works in every UI language
    rec.interimResults = true;
    rec.maxAlternatives = 1;
    let finalText = "";
    rec.onresult = (e: any) => {
      let s = "";
      for (let i = 0; i < e.results.length; i++) s += e.results[i][0].transcript;
      setText(s);
      if (e.results[e.results.length - 1].isFinal) finalText = s;
    };
    rec.onerror = (e: any) => {
      setError(e.error === "not-allowed" ? t("newBag.micDenied") : t("newBag.micError", { err: e.error }));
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

  const set = (k: keyof Draft, v: unknown) => setDraft((d) => (d ? { ...d, [k]: v } : d));
  const setTime = (k: "pickup_start" | "pickup_end" | "packed_at", value: string) => {
    if (!value || !draft) return;
    let iso = istTimeToIso(value);
    if (k === "pickup_end" && new Date(iso) < new Date()) iso = istTimeToIso(value, 1); // already passed today -> tomorrow
    set(k, new Date(iso).toISOString());
  };

  const goLive = async () => {
    if (!draft) return;
    if (!Number(draft.original_value) || !Number(draft.min_price)) return setError(t("newBag.needPrice"));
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
    } catch (e) {
      setError(errText(e));
    }
    setBusy(false);
  };

  const v = Number(draft?.original_value) || 0;
  const m = Number(draft?.min_price) || 0;

  return (
    <div className="mx-auto max-w-xl space-y-4">
      <PageTitle title={t("newBag.title")} />

      <Card className="space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="font-semibold text-stone-900">{t("newBag.voiceTitle")}</p>
            <p className="text-sm text-stone-500">{speech === "en" ? t("newBag.speakHintEn") : t("newBag.speakHint")}</p>
          </div>
          <div className="flex rounded-xl border border-stone-300 bg-white p-0.5" role="radiogroup" aria-label={t("newBag.speechLang")}>
            {(["hi", "en"] as const).map((l) => (
              <button
                key={l}
                role="radio"
                aria-checked={speech === l}
                onClick={() => setSpeech(l)}
                data-testid={`speech-${l}`}
                className={`h-8 rounded-lg px-3 text-sm font-medium ${speech === l ? "bg-stone-900 text-white" : "text-stone-600"}`}
              >
                {t(l === "hi" ? "newBag.speechHi" : "newBag.speechEn")}
              </button>
            ))}
          </div>
        </div>
        <button
          onClick={() => {
            const ex = speech === "en" ? t("newBag.exampleEn") : t("newBag.example");
            setText(ex);
            parse(ex);
          }}
          className="w-full rounded-xl border border-dashed border-stone-300 bg-stone-50 px-3 py-2.5 text-left text-sm font-medium text-stone-800 hover:bg-stone-100"
          data-testid="voice-example"
        >
          “{speech === "en" ? t("newBag.exampleEn") : t("newBag.example")}”
        </button>
        <div className="flex flex-col items-center gap-2 py-2">
          <button
            onClick={listening ? () => recRef.current?.stop() : startMic}
            disabled={!micOk || busy}
            aria-label={listening ? t("newBag.stop") : t("newBag.tapToSpeak")}
            className={`flex h-20 w-20 items-center justify-center rounded-full text-white shadow-sm transition ${
              listening ? "bg-red-600 hover:bg-red-700" : "bg-brand hover:bg-brand-dark"
            } disabled:bg-stone-300`}
            data-testid="mic"
          >
            {listening ? <Square className="h-7 w-7" aria-hidden /> : <Mic className="h-8 w-8" aria-hidden />}
          </button>
          <p className="text-center text-xs text-stone-500">{listening ? t("newBag.listening") : micOk ? t("newBag.tapToSpeak") : t("newBag.noMic")}</p>
        </div>
        <div className="flex gap-2">
          <Input placeholder={t("newBag.typeHere")} value={text} onChange={(e) => setText(e.target.value)} onKeyDown={(e) => e.key === "Enter" && parse(text)} data-testid="voice-text" />
          <Button onClick={() => parse(text)} disabled={busy || !text.trim()} icon={ArrowRight} className="shrink-0">
            {t("newBag.parse")}
          </Button>
        </div>
        {!draft && (
          <button className="w-full text-xs text-stone-500 underline underline-offset-2" onClick={() => setDraft(emptyDraft())}>
            {t("newBag.manual")}
          </button>
        )}
      </Card>

      {error && <Alert>{error}</Alert>}

      {draft && (
        <Card className="space-y-4 border-orange-200" data-testid="draft">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="font-semibold text-stone-900">{t("newBag.draftTitle")}</p>
            {draft.source && <Badge tone="neutral">{draft.source === "gemini" ? t("newBag.sourceGemini") : t("newBag.sourceRule")}</Badge>}
          </div>
          {draft.heard && <p className="text-xs italic text-stone-500">{t("newBag.heard", { text: draft.heard })}</p>}
          {!!draft.missing?.length && (
            <Alert tone="amber">{t("newBag.missing", { fields: draft.missing.map((f) => t(FIELD_KEYS[f] || f)).join(", ") })}</Alert>
          )}
          <Field label={t("newBag.name")} htmlFor="title">
            <Input id="title" value={draft.title} onChange={(e) => set("title", e.target.value)} />
          </Field>
          <div className="grid grid-cols-3 gap-2">
            <Field label={t("newBag.qty")} htmlFor="qty">
              <Input id="qty" type="number" min={1} value={draft.qty_total} onChange={(e) => set("qty_total", e.target.value)} data-testid="draft-qty" />
            </Field>
            <Field label={t("newBag.value")} htmlFor="value">
              <Input id="value" type="number" min={1} value={draft.original_value ?? ""} onChange={(e) => set("original_value", e.target.value)} data-testid="draft-value" />
            </Field>
            <Field label={t("newBag.min")} htmlFor="min">
              <Input id="min" type="number" min={1} value={draft.min_price ?? ""} onChange={(e) => set("min_price", e.target.value)} />
            </Field>
          </div>
          <Field label={t("newBag.foodType")}>
            <div className="flex flex-wrap gap-2">
              {FOOD_TYPE_KEYS.map((k) => (
                <button
                  key={k}
                  type="button"
                  aria-pressed={draft.food_type === k}
                  onClick={() => set("food_type", k)}
                  className={`inline-flex h-9 items-center gap-1.5 rounded-full border px-3 text-sm font-medium ${
                    draft.food_type === k ? "border-stone-900 bg-stone-900 text-white" : "border-stone-300 bg-white text-stone-700"
                  }`}
                >
                  <FoodIcon type={k} />
                  {t(`food.${k}`)}
                </button>
              ))}
            </div>
          </Field>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
            <Field label={t("newBag.from")} htmlFor="from">
              <Input id="from" type="time" value={hhmm(draft.pickup_start)} onChange={(e) => setTime("pickup_start", e.target.value)} />
            </Field>
            <Field label={t("newBag.to")} htmlFor="to">
              <Input id="to" type="time" value={hhmm(draft.pickup_end)} onChange={(e) => setTime("pickup_end", e.target.value)} data-testid="draft-end" />
            </Field>
            <Field label={t("newBag.packed")} htmlFor="packed">
              <Input id="packed" type="time" value={hhmm(draft.packed_at)} onChange={(e) => setTime("packed_at", e.target.value)} />
            </Field>
          </div>
          {v > 0 && (
            <p className="text-xs text-stone-500">
              {t("newBag.priceLine", { a: rupee(Math.max(m, v * 0.7)), b: rupee(Math.max(m, v * 0.5)), c: rupee(Math.max(m, v * 0.3)) })}
            </p>
          )}
          <p className="text-xs text-stone-500">{t("newBag.safetyLine")}</p>
          <Button size="lg" className="w-full" icon={Check} onClick={goLive} loading={busy} data-testid="go-live">
            {busy ? t("newBag.goingLive") : t("newBag.goLive")}
          </Button>
        </Card>
      )}
    </div>
  );
}
