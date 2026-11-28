"use client";
// DEMO login: phone + OTP 1234 (no SMS), or one-click demo accounts.
import { ShoppingBag, Store } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Alert, Button, Card, DemoBadge, Field, Input, PageTitle } from "@/components/ui";
import { api } from "@/lib/api";
import { setSession, type Session } from "@/lib/auth";
import { DEMO_ACCOUNTS, demoLogin } from "@/lib/demo";
import { useErrorText, useI18n } from "@/lib/i18n";

type Role = "customer" | "shop";

export default function LoginPage() {
  const { t } = useI18n();
  const errText = useErrorText();
  const router = useRouter();
  const [role, setRole] = useState<Role>("customer");
  const [phone, setPhone] = useState(DEMO_ACCOUNTS.customer.phone);
  const [otp, setOtp] = useState("");
  const [otpSent, setOtpSent] = useState(false);
  const [next, setNext] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  // Read ?role=shop&next=/shop from the URL (window.location keeps the static build simple)
  useEffect(() => {
    const q = new URLSearchParams(window.location.search);
    const r: Role = q.get("role") === "shop" ? "shop" : "customer";
    setRole(r);
    setPhone(DEMO_ACCOUNTS[r].phone);
    setNext(q.get("next") || "");
  }, []);

  const afterLogin = (s: Session) => router.push(next || (s.role === "shop" ? "/shop" : "/"));

  const switchRole = (r: Role) => {
    setRole(r);
    setPhone(DEMO_ACCOUNTS[r].phone);
    setOtpSent(false);
    setOtp("");
    setError("");
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!otpSent) {
      if (phone.replace(/\D/g, "").length !== 10) return setError(t("login.phoneInvalid"));
      setOtpSent(true);
      setError("");
      return;
    }
    setBusy(true);
    try {
      const s = await api<Session>("/auth/login", { body: { phone, otp, role } });
      setSession(s);
      afterLogin(s);
    } catch (err) {
      setError(errText(err));
    }
    setBusy(false);
  };

  const oneClick = async (kind: Role) => {
    setBusy(true);
    setError("");
    try {
      afterLogin(await demoLogin(kind));
    } catch (err) {
      setError(errText(err));
    }
    setBusy(false);
  };

  return (
    <div className="mx-auto max-w-sm space-y-4">
      <PageTitle title={t("login.title")} />
      <div className="grid grid-cols-2 gap-1 rounded-xl bg-stone-200/70 p-1 text-sm font-medium" role="tablist">
        {(["customer", "shop"] as const).map((r) => (
          <button
            key={r}
            role="tab"
            aria-selected={role === r}
            data-testid={`role-${r}`}
            onClick={() => switchRole(r)}
            className={`flex items-center justify-center gap-1.5 rounded-lg py-2 ${role === r ? "bg-white text-stone-900 shadow-sm" : "text-stone-600"}`}
          >
            {r === "customer" ? <ShoppingBag className="h-4 w-4" aria-hidden /> : <Store className="h-4 w-4" aria-hidden />}
            {t(`login.${r}`)}
          </button>
        ))}
      </div>

      <Card>
        <form onSubmit={submit} className="space-y-3">
          <Field label={t("login.phone")} htmlFor="phone">
            <Input id="phone" inputMode="numeric" value={phone} onChange={(e) => setPhone(e.target.value)} disabled={otpSent} data-testid="phone" />
          </Field>
          {otpSent && (
            <Field label={t("login.otp")} htmlFor="otp">
              <Input id="otp" inputMode="numeric" maxLength={4} autoFocus value={otp} onChange={(e) => setOtp(e.target.value)} placeholder="1234" className="tracking-[0.4em]" data-testid="otp" />
              <p className="mt-1.5 flex items-center gap-2 text-xs text-stone-500">
                <DemoBadge /> {t("login.otpHint")}
              </p>
            </Field>
          )}
          {error && <Alert>{error}</Alert>}
          <Button type="submit" className="w-full" loading={busy} data-testid="login-submit">
            {!otpSent ? t("login.sendOtp") : busy ? t("login.submitting") : t("login.submit")}
          </Button>
          {otpSent && (
            <button type="button" className="w-full text-xs text-stone-500 underline underline-offset-2" onClick={() => setOtpSent(false)}>
              {t("login.changeNumber")}
            </button>
          )}
        </form>
      </Card>
      {role === "shop" && (
        <p className="text-center text-sm">
          <Link href="/shop/register" className="font-medium text-brand-dark underline underline-offset-2" data-testid="register-link">
            {t("register.cta")}
          </Link>
        </p>
      )}

      <Card className="space-y-3 !bg-stone-50">
        <div className="flex items-center gap-2">
          <p className="text-sm font-semibold text-stone-800">{t("login.demoLogins")}</p>
          <DemoBadge />
        </div>
        <div className="space-y-0.5 text-xs text-stone-600">
          <p>{t("login.demoShopLine")}</p>
          <p>{t("login.demoCustomerLine")}</p>
        </div>
        <p className="text-xs text-stone-500">{t("login.oneClick")}</p>
        <div className="grid grid-cols-2 gap-2">
          <Button variant="secondary" size="sm" icon={Store} onClick={() => oneClick("shop")} disabled={busy}>
            {t("demo.shop")}
          </Button>
          <Button variant="secondary" size="sm" icon={ShoppingBag} onClick={() => oneClick("customer")} disabled={busy}>
            {t("demo.customer")}
          </Button>
        </div>
      </Card>
    </div>
  );
}
