"use client";
// Shop: type or paste the customer's QR token -> order becomes "picked up"
import { CheckCircle2, ClipboardPaste, ScanLine } from "lucide-react";
import { useState } from "react";
import { Alert, Button, Card, Input, LoadingCards, PageTitle } from "@/components/ui";
import QrScanner from "@/components/QrScanner";
import { useRequireShop } from "@/components/useRequireShop";
import { api } from "@/lib/api";
import { rupee } from "@/lib/format";
import { useErrorText, useI18n } from "@/lib/i18n";
import type { Order } from "@/lib/types";

export default function VerifyPage() {
  const session = useRequireShop();
  const { t } = useI18n();
  const errText = useErrorText();
  const [token, setToken] = useState("");
  const [result, setResult] = useState<Order | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  if (!session) return <LoadingCards count={1} />;

  const verifyToken = async (code: string) => {
    setBusy(true);
    setError("");
    setResult(null);
    try {
      const r = await api<{ order: Order }>("/shop/verify", { body: { token: code }, auth: true });
      setResult(r.order);
      setToken("");
    } catch (err) {
      setError(errText(err));
    }
    setBusy(false);
  };
  const verify = (e: React.FormEvent) => {
    e.preventDefault();
    verifyToken(token);
  };

  const paste = async () => {
    try {
      setToken((await navigator.clipboard.readText()).trim());
    } catch {
      setError(t("verify.pasteFailed"));
    }
  };

  return (
    <div className="mx-auto max-w-sm space-y-4">
      <PageTitle title={t("verify.title")} subtitle={t("verify.subtitle")} />
      <Card className="space-y-4">
        <QrScanner
          onResult={(code) => {
            setToken(code);
            verifyToken(code);
          }}
        />
        <form onSubmit={verify} className="space-y-3">
          <Input
            className="h-12 text-center font-mono text-lg uppercase tracking-widest"
            placeholder={t("verify.placeholder")}
            value={token}
            onChange={(e) => setToken(e.target.value)}
            autoFocus
            aria-label={t("verify.title")}
            data-testid="verify-input"
          />
          <div className="grid grid-cols-2 gap-2">
            <Button type="button" variant="secondary" icon={ClipboardPaste} onClick={paste}>
              {t("verify.paste")}
            </Button>
            <Button type="submit" icon={ScanLine} loading={busy} disabled={!token.trim()} data-testid="verify-submit">
              {busy ? t("verify.checking") : t("verify.submit")}
            </Button>
          </div>
        </form>
      </Card>
      {error && <Alert>{error}</Alert>}
      {result && (
        <Card className="border-green-200 bg-green-50 text-center" data-testid="verify-ok">
          <CheckCircle2 className="mx-auto h-10 w-10 text-brand" aria-hidden />
          <p className="mt-2 text-lg font-semibold text-green-900">{t("verify.done", { id: result.id })}</p>
          <p className="text-sm text-stone-700">{t("verify.detail", { qty: result.qty, title: result.bag?.title || "", amount: rupee(result.amount) })}</p>
          <p className="mt-2 text-xs text-stone-500">{t("verify.next")}</p>
        </Card>
      )}
    </div>
  );
}
