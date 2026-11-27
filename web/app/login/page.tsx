"use client";
// DEMO login: phone + OTP 1234. Koi SMS nahi jaata.
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { DemoTag, ErrorBox } from "@/components/bits";
import { api } from "@/lib/api";
import { setSession, type Session } from "@/lib/auth";

const DEMO = { customer: "9000000002", shop: "9000000001" };

export default function LoginPage() {
  const router = useRouter();
  const [role, setRole] = useState<"customer" | "shop">("customer");
  const [phone, setPhone] = useState(DEMO.customer);
  const [otp, setOtp] = useState("");
  const [otpSent, setOtpSent] = useState(false);
  const [next, setNext] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  // URL se ?role=shop&next=/shop padho (useSearchParams ki jagah, taaki build simple rahe)
  useEffect(() => {
    const q = new URLSearchParams(window.location.search);
    const r = q.get("role") === "shop" ? "shop" : "customer";
    setRole(r);
    setPhone(DEMO[r]);
    setNext(q.get("next") || "");
  }, []);

  const switchRole = (r: "customer" | "shop") => {
    setRole(r);
    setPhone(DEMO[r]);
    setOtpSent(false);
    setOtp("");
    setError("");
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!otpSent) {
      if (phone.replace(/\D/g, "").length !== 10) return setError("10 digit ka number daalo");
      setOtpSent(true);
      setError("");
      return;
    }
    setBusy(true);
    try {
      const s = await api<Session>("/auth/login", { body: { phone, otp, role } });
      setSession(s);
      router.push(next || (s.role === "shop" ? "/shop" : "/"));
    } catch (err: any) {
      setError(err.message);
    }
    setBusy(false);
  };

  return (
    <div className="mx-auto max-w-sm space-y-4">
      <h1 className="text-2xl font-extrabold">Login karo</h1>
      <div className="grid grid-cols-2 gap-1 rounded-xl bg-stone-200 p-1 text-sm font-semibold">
        {(["customer", "shop"] as const).map((r) => (
          <button
            key={r}
            onClick={() => switchRole(r)}
            className={`rounded-lg py-2 ${role === r ? "bg-white text-brand shadow" : "text-stone-600"}`}
          >
            {r === "customer" ? "🛍️ Customer" : "🏪 Shop"}
          </button>
        ))}
      </div>

      <form onSubmit={submit} className="card space-y-3">
        <div>
          <label className="label">Phone number</label>
          <input className="input" inputMode="numeric" value={phone} onChange={(e) => setPhone(e.target.value)} disabled={otpSent} />
        </div>
        {otpSent && (
          <div>
            <label className="label">OTP</label>
            <input className="input tracking-[0.4em]" inputMode="numeric" maxLength={4} autoFocus value={otp} onChange={(e) => setOtp(e.target.value)} placeholder="••••" />
            <p className="mt-1 text-xs text-stone-500">
              <DemoTag /> Demo OTP: <b>1234</b> (koi SMS nahi jaata)
            </p>
          </div>
        )}
        {error && <ErrorBox error={error} />}
        <button className="btn-primary w-full" disabled={busy}>
          {!otpSent ? "OTP bhejo" : busy ? "Login ho raha hai…" : "Login"}
        </button>
        {otpSent && (
          <button type="button" className="w-full text-xs text-stone-500 underline" onClick={() => setOtpSent(false)}>
            Number badlo
          </button>
        )}
      </form>

      <div className="rounded-2xl border border-dashed border-accent bg-accent-light/50 p-3 text-xs text-stone-700">
        <p className="font-bold text-orange-700">Demo logins</p>
        <p>Shop (Demo Sharma Bakery): 9000000001 · OTP 1234</p>
        <p>Customer: 9000000002 · OTP 1234</p>
      </div>
    </div>
  );
}
