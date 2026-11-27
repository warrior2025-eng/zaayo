// One-click demo login with the existing demo accounts (no typing of phone or OTP).
import { api } from "./api";
import { setSession, type Session } from "./auth";

export const DEMO_ACCOUNTS = {
  shop: { phone: "9000000001", role: "shop" as const },
  customer: { phone: "9000000002", role: "customer" as const },
};

export async function demoLogin(kind: keyof typeof DEMO_ACCOUNTS): Promise<Session> {
  const a = DEMO_ACCOUNTS[kind];
  const s = await api<Session>("/auth/login", { body: { phone: a.phone, otp: "1234", role: a.role } });
  setSession(s);
  return s;
}
