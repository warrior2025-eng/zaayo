"use client";
// Long-form home sections: for-shops call to action, safety & trust, FAQ.
import { BadgeCheck, Check, ChevronDown, Clock4, QrCode, ShieldCheck, Store } from "lucide-react";
import { useI18n } from "@/lib/i18n";
import { LogoMark } from "../Logo";
import { ButtonLink, Card } from "../ui";

export function ShopCta({ showDemo, onDemo }: { showDemo: boolean; onDemo: () => void }) {
  const { t } = useI18n();
  return (
    <section className="relative overflow-hidden rounded-3xl bg-stone-900 p-6 text-white sm:p-10" data-testid="shop-cta">
      <div aria-hidden className="food-pattern-light pointer-events-none absolute inset-0" />
      <div className="relative grid gap-6 lg:grid-cols-[1.3fr_1fr] lg:items-center">
        <div className="space-y-4">
          <LogoMark size={36} />
          <h2 className="text-2xl font-bold tracking-tight sm:text-3xl">{t("home.ctaTitle")}</h2>
          <p className="max-w-xl text-stone-300">{t("home.ctaBody")}</p>
          <div className="flex flex-wrap gap-2">
            <ButtonLink href="/shop/register" variant="accent" size="lg" icon={Store}>
              {t("home.ctaRegister")}
            </ButtonLink>
            {showDemo && (
              <button onClick={onDemo} className="inline-flex h-12 items-center rounded-xl border border-white/25 px-5 text-base font-semibold text-white hover:bg-white/10">
                {t("home.ctaDemo")}
              </button>
            )}
          </div>
        </div>
        <ul className="space-y-3">
          {[t("home.ctaPoint1"), t("home.ctaPoint2"), t("home.ctaPoint3")].map((p) => (
            <li key={p} className="flex items-center gap-3 rounded-2xl bg-white/10 p-4 ring-1 ring-inset ring-white/10">
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-brand text-white">
                <Check className="h-4 w-4" aria-hidden />
              </span>
              <span className="font-medium">{p}</span>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

export function TrustGrid() {
  const { t } = useI18n();
  const items = [
    { icon: BadgeCheck, title: t("home.trust1Title"), body: t("home.trust1Body") },
    { icon: Clock4, title: t("home.trust2Title"), body: t("home.trust2Body") },
    { icon: QrCode, title: t("home.trust3Title"), body: t("home.trust3Body") },
    { icon: ShieldCheck, title: t("home.trust4Title"), body: t("home.trust4Body") },
  ];
  return (
    <section className="space-y-4" data-testid="trust">
      <h2 className="text-xl font-semibold tracking-tight text-stone-900">{t("home.trustTitle")}</h2>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {items.map(({ icon: Icon, title, body }) => (
          <Card key={title} className="space-y-2">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-orange-50 text-orange-600">
              <Icon className="h-5 w-5" aria-hidden />
            </span>
            <p className="font-semibold text-stone-900">{title}</p>
            <p className="text-sm text-stone-500">{body}</p>
          </Card>
        ))}
      </div>
    </section>
  );
}

export function Faq() {
  const { t } = useI18n();
  const qs = [1, 6, 2, 3, 4, 5].map((n) => ({ q: t(`home.faq${n}Q`), a: t(`home.faq${n}A`) }));
  return (
    <section className="space-y-4" data-testid="faq">
      <h2 className="text-xl font-semibold tracking-tight text-stone-900">{t("home.faqTitle")}</h2>
      <div className="divide-y divide-stone-200 overflow-hidden rounded-2xl border border-stone-200 bg-white">
        {qs.map(({ q, a }) => (
          <details key={q} className="group p-4 [&_summary::-webkit-details-marker]:hidden">
            <summary className="flex cursor-pointer list-none items-center justify-between gap-3 font-medium text-stone-900">
              {q}
              <ChevronDown className="h-4 w-4 shrink-0 text-stone-400 transition group-open:rotate-180" aria-hidden />
            </summary>
            <p className="mt-2 text-sm text-stone-600">{a}</p>
          </details>
        ))}
      </div>
    </section>
  );
}
