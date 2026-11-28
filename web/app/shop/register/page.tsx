"use client";
// New shop sign-up: details + map location + demo OTP. Registered shops are kept when demo data is reset.
import { LocateFixed, Store } from "lucide-react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { FoodIcon } from "@/components/FoodMark";
import ShopTypeIcon from "@/components/ShopTypeIcon";
import { Alert, Button, Card, DemoBadge, Field, Input, PageTitle, Skeleton } from "@/components/ui";
import { api } from "@/lib/api";
import { setSession, type Session } from "@/lib/auth";
import { FOOD_TYPE_KEYS } from "@/lib/format";
import { useErrorText, useI18n } from "@/lib/i18n";

const LocationPicker = dynamic(() => import("@/components/LocationPicker"), { ssr: false, loading: () => <Skeleton className="h-64 w-full rounded-xl" /> });
const SHOP_TYPES = ["bakery", "mithai", "cafe", "canteen", "caterer"] as const;

function Choice<T extends string>({ value, options, onChange, render }: { value: T; options: readonly T[]; onChange: (v: T) => void; render: (v: T) => React.ReactNode }) {
  return (
    <div className="flex flex-wrap gap-2">
      {options.map((o) => (
        <button
          key={o}
          type="button"
          aria-pressed={value === o}
          onClick={() => onChange(o)}
          className={`inline-flex h-9 items-center gap-1.5 rounded-full border px-3 text-sm font-medium ${value === o ? "border-stone-900 bg-stone-900 text-white" : "border-stone-300 bg-white text-stone-700"}`}
        >
          {render(o)}
        </button>
      ))}
    </div>
  );
}

export default function RegisterShopPage() {
  const { t } = useI18n();
  const errText = useErrorText();
  const router = useRouter();
  const [f, setF] = useState({ name: "", type: "bakery" as (typeof SHOP_TYPES)[number], address: "", fssai_no: "", food_type: "veg" as (typeof FOOD_TYPE_KEYS)[number], donate_route: "ngo" as "ngo" | "animal_feed", show_name: false, phone: "", otp: "" });
  const [pos, setPos] = useState<{ lat: number; lng: number } | null>(null);
  const [otpSent, setOtpSent] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const set = <K extends keyof typeof f>(k: K, v: (typeof f)[K]) => setF((x) => ({ ...x, [k]: v }));

  const myLocation = () =>
    navigator.geolocation?.getCurrentPosition(
      (p) => setPos({ lat: p.coords.latitude, lng: p.coords.longitude }),
      () => setError(t("home.locationDenied")),
      { timeout: 8000 },
    );

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    if (!pos) return setError(t("register.needLocation"));
    if (f.phone.replace(/\D/g, "").length !== 10) return setError(t("login.phoneInvalid"));
    if (!otpSent) return setOtpSent(true);
    setBusy(true);
    try {
      const s = await api<Session>("/auth/register-shop", { body: { ...f, lat: pos.lat, lng: pos.lng } });
      setSession(s);
      router.push("/shop");
    } catch (err) {
      setError(errText(err));
    }
    setBusy(false);
  };

  return (
    <div className="mx-auto max-w-xl space-y-4">
      <PageTitle title={t("register.title")} subtitle={t("register.subtitle")} />
      <Card>
        <form onSubmit={submit} className="space-y-4">
          <Field label={t("register.name")} htmlFor="name">
            <Input id="name" required minLength={2} value={f.name} placeholder={t("register.namePlaceholder")} onChange={(e) => set("name", e.target.value)} data-testid="reg-name" />
          </Field>
          <Field label={t("register.type")}>
            <Choice value={f.type} options={SHOP_TYPES} onChange={(v) => set("type", v)} render={(v) => (<><ShopTypeIcon type={v} className="h-4 w-4" />{t(`shopType.${v}`)}</>)} />
          </Field>
          <Field label={t("register.address")} htmlFor="address">
            <Input id="address" required minLength={3} value={f.address} placeholder={t("register.addressPlaceholder")} onChange={(e) => set("address", e.target.value)} data-testid="reg-address" />
          </Field>
          <Field label={t("register.location")}>
            <div className="space-y-2">
              <p className="text-xs text-stone-500">{t("register.locationHint")}</p>
              <LocationPicker value={pos} onChange={(lat, lng) => setPos({ lat, lng })} />
              <div className="flex flex-wrap items-center justify-between gap-2">
                <Button type="button" variant="secondary" size="sm" icon={LocateFixed} onClick={myLocation}>
                  {t("register.useMyLocation")}
                </Button>
                {pos && <span className="text-xs text-stone-500" data-testid="reg-picked">{t("register.picked", { lat: pos.lat.toFixed(4), lng: pos.lng.toFixed(4) })}</span>}
              </div>
            </div>
          </Field>
          <Field label={t("register.fssai")} htmlFor="fssai">
            <Input id="fssai" inputMode="numeric" maxLength={14} value={f.fssai_no} onChange={(e) => set("fssai_no", e.target.value.replace(/\D/g, ""))} />
            <p className="mt-1 text-xs text-stone-500">{t("register.fssaiHint")}</p>
          </Field>
          <Field label={t("register.foodType")}>
            <Choice value={f.food_type} options={FOOD_TYPE_KEYS} onChange={(v) => set("food_type", v)} render={(v) => (<><FoodIcon type={v} />{t(`food.${v}`)}</>)} />
          </Field>
          <Field label={t("register.donateRoute")}>
            <Choice value={f.donate_route} options={["ngo", "animal_feed"] as const} onChange={(v) => set("donate_route", v)} render={(v) => t(v === "ngo" ? "register.routeNgo" : "register.routeAnimal")} />
          </Field>
          <label className="flex items-start gap-3 rounded-xl border border-stone-200 p-3">
            <input type="checkbox" checked={f.show_name} onChange={(e) => set("show_name", e.target.checked)} className="mt-1 h-4 w-4 accent-green-600" data-testid="reg-show-name" />
            <span>
              <span className="block text-sm font-medium text-stone-800">{t("shopPrivacy.showName")}</span>
              <span className="block text-xs text-stone-500">{t("shopPrivacy.showNameHint")}</span>
            </span>
          </label>
          <Field label={t("login.phone")} htmlFor="phone">
            <Input id="phone" inputMode="numeric" value={f.phone} onChange={(e) => set("phone", e.target.value)} disabled={otpSent} data-testid="reg-phone" />
          </Field>
          {otpSent && (
            <Field label={t("login.otp")} htmlFor="otp">
              <Input id="otp" inputMode="numeric" maxLength={4} autoFocus value={f.otp} onChange={(e) => set("otp", e.target.value)} placeholder="1234" data-testid="reg-otp" />
              <p className="mt-1.5 flex items-center gap-2 text-xs text-stone-500">
                <DemoBadge /> {t("login.otpHint")}
              </p>
            </Field>
          )}
          {error && <Alert>{error}</Alert>}
          <Button type="submit" size="lg" className="w-full" icon={Store} loading={busy} data-testid="reg-submit">
            {!otpSent ? t("login.sendOtp") : busy ? t("register.creating") : t("register.submit")}
          </Button>
        </form>
      </Card>
      <p className="text-center text-sm">
        <Link href="/login?role=shop" className="text-stone-600 underline underline-offset-2">
          {t("register.haveAccount")}
        </Link>
      </p>
    </div>
  );
}
