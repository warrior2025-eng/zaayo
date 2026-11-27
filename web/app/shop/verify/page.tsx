"use client";
// Shop: customer ka QR token daalo / paste karo -> order "picked"
import { useState } from "react";
import { ErrorBox, Loading } from "@/components/bits";
import { useRequireShop } from "@/components/useRequireShop";
import { api } from "@/lib/api";
import { rupee } from "@/lib/format";
import type { Order } from "@/lib/types";

export default function VerifyPage() {
  const session = useRequireShop();
  const [token, setToken] = useState("");
  const [result, setResult] = useState<{ message: string; order: Order } | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  if (!session) return <Loading />;

  const verify = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError("");
    setResult(null);
    try {
      setResult(await api("/shop/verify", { body: { token }, auth: true }));
      setToken("");
    } catch (err: any) {
      setError(err.message);
    }
    setBusy(false);
  };

  const paste = async () => {
    try {
      setToken((await navigator.clipboard.readText()).trim());
    } catch {
      setError("Clipboard padh nahi paaye, haath se type karo");
    }
  };

  return (
    <div className="mx-auto max-w-sm space-y-4">
      <h1 className="text-2xl font-extrabold">QR verify</h1>
      <p className="text-sm text-stone-600">Customer ke QR ke neeche likha code (jaise ZY-1A2B3C4D) yahan daalo.</p>
      <form onSubmit={verify} className="card space-y-3">
        <input
          className="input text-center font-mono text-xl uppercase tracking-widest"
          placeholder="ZY-XXXXXXXX"
          value={token}
          onChange={(e) => setToken(e.target.value)}
          autoFocus
        />
        <div className="grid grid-cols-2 gap-2">
          <button type="button" className="btn-ghost" onClick={paste}>
            📋 Paste
          </button>
          <button className="btn-primary" disabled={busy || !token.trim()}>
            {busy ? "Check…" : "Verify"}
          </button>
        </div>
      </form>
      {error && <ErrorBox error={error} />}
      {result && (
        <div className="card border-brand bg-brand-light text-center">
          <p className="text-4xl">✅</p>
          <p className="mt-1 text-lg font-extrabold text-brand-dark">{result.message}</p>
          <p className="text-sm text-stone-700">
            {result.order.qty} × {result.order.bag?.title} · {rupee(result.order.amount)}
          </p>
          <p className="mt-2 text-xs text-stone-500">Customer ab &quot;Mere orders&quot; me rating de sakta hai.</p>
        </div>
      )}
    </div>
  );
}
