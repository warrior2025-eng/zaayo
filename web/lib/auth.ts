"use client";
// DEMO login session: browser ke localStorage me. Asli app me secure cookie / JWT hoga.
import { useEffect, useState } from "react";

export type Session = {
  role: "customer" | "shop" | "point";
  phone: string;
  token: string;
  shop_id?: number;
  point_id?: number;
  name?: string;
};

const KEY = "zaayo_session";
const EVENT = "zaayo-auth";

export function getSession(): Session | null {
  if (typeof window === "undefined") return null;
  try {
    return JSON.parse(localStorage.getItem(KEY) || "null");
  } catch {
    return null;
  }
}

export function setSession(s: Session) {
  localStorage.setItem(KEY, JSON.stringify(s));
  window.dispatchEvent(new Event(EVENT));
}

export function clearSession() {
  localStorage.removeItem(KEY);
  window.dispatchEvent(new Event(EVENT));
}

/** [session, ready] — ready=false jab tak browser me localStorage padha nahi gaya */
export function useSession(): [Session | null, boolean] {
  const [s, setS] = useState<Session | null>(null);
  const [ready, setReady] = useState(false);
  useEffect(() => {
    const load = () => setS(getSession());
    load();
    setReady(true);
    window.addEventListener(EVENT, load);
    window.addEventListener("storage", load);
    return () => {
      window.removeEventListener(EVENT, load);
      window.removeEventListener("storage", load);
    };
  }, []);
  return [s, ready];
}
