"use client";
// Shared building blocks. Every page uses these, so spacing, radius and colours stay consistent.
import Link from "next/link";
import type { LucideIcon } from "lucide-react";
import { AlertCircle, Loader2 } from "lucide-react";
import { forwardRef } from "react";
import { useI18n } from "@/lib/i18n";

const cx = (...c: (string | false | null | undefined)[]) => c.filter(Boolean).join(" ");

/* ---------- Button ---------- */
type Variant = "primary" | "accent" | "secondary" | "ghost" | "danger";
type Size = "sm" | "md" | "lg";
const VARIANTS: Record<Variant, string> = {
  primary: "bg-brand text-white hover:bg-brand-dark shadow-sm",
  accent: "bg-accent text-white hover:bg-orange-600 shadow-sm",
  secondary: "bg-white text-stone-800 border border-stone-300 hover:bg-stone-50",
  ghost: "text-stone-600 hover:bg-stone-100 hover:text-stone-900",
  danger: "bg-white text-red-600 border border-red-200 hover:bg-red-50",
};
const SIZES: Record<Size, string> = {
  sm: "h-9 px-3 text-sm gap-1.5",
  md: "h-11 px-4 text-sm gap-2",
  lg: "h-12 px-5 text-base gap-2",
};
export function buttonClass(variant: Variant = "primary", size: Size = "md", extra?: string) {
  return cx(
    "inline-flex items-center justify-center rounded-xl font-semibold transition-colors text-center",
    "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/40 disabled:cursor-not-allowed disabled:opacity-50",
    VARIANTS[variant],
    SIZES[size],
    extra,
  );
}

type ButtonProps = React.ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: Variant;
  size?: Size;
  icon?: LucideIcon;
  loading?: boolean;
};
export function Button({ variant = "primary", size = "md", icon: Icon, loading, className, children, disabled, ...rest }: ButtonProps) {
  return (
    <button className={buttonClass(variant, size, className)} disabled={disabled || loading} {...rest}>
      {loading ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> : Icon ? <Icon className="h-4 w-4 shrink-0" aria-hidden /> : null}
      {children}
    </button>
  );
}

export function ButtonLink({
  href, variant = "primary", size = "md", icon: Icon, className, children, ...rest
}: { href: string; variant?: Variant; size?: Size; icon?: LucideIcon; className?: string; children: React.ReactNode } & Omit<React.AnchorHTMLAttributes<HTMLAnchorElement>, "href">) {
  return (
    <Link href={href} className={buttonClass(variant, size, className)} {...rest}>
      {Icon && <Icon className="h-4 w-4 shrink-0" aria-hidden />}
      {children}
    </Link>
  );
}

/* ---------- Card ---------- */
export function Card({ className, children, ...rest }: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div className={cx("rounded-2xl border border-stone-200 bg-white p-4 shadow-[0_1px_2px_rgba(0,0,0,0.04)] sm:p-5", className)} {...rest}>
      {children}
    </div>
  );
}

/* ---------- Input ---------- */
export const Input = forwardRef<HTMLInputElement, React.InputHTMLAttributes<HTMLInputElement>>(function Input({ className, ...rest }, ref) {
  return (
    <input
      ref={ref}
      className={cx(
        "h-11 w-full rounded-xl border border-stone-300 bg-white px-3 text-sm text-stone-900 placeholder:text-stone-400",
        "focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/20 disabled:bg-stone-50",
        className,
      )}
      {...rest}
    />
  );
});

export function Field({ label, children, htmlFor }: { label: string; children: React.ReactNode; htmlFor?: string }) {
  return (
    <div className="min-w-0">
      <label htmlFor={htmlFor} className="mb-1.5 block text-xs font-medium text-stone-600">
        {label}
      </label>
      {children}
    </div>
  );
}

/* ---------- Badge ---------- */
type Tone = "neutral" | "green" | "orange" | "red" | "blue" | "amber";
const TONES: Record<Tone, string> = {
  neutral: "bg-stone-100 text-stone-700",
  green: "bg-green-50 text-green-800 ring-1 ring-inset ring-green-600/15",
  orange: "bg-orange-50 text-orange-700 ring-1 ring-inset ring-orange-500/20",
  red: "bg-red-50 text-red-700 ring-1 ring-inset ring-red-600/15",
  blue: "bg-sky-50 text-sky-800 ring-1 ring-inset ring-sky-600/15",
  amber: "bg-amber-50 text-amber-800 ring-1 ring-inset ring-amber-600/20",
};
export function Badge({ tone = "neutral", className, children, title }: { tone?: Tone; className?: string; children: React.ReactNode; title?: string }) {
  return (
    <span title={title} className={cx("inline-flex items-center gap-1 whitespace-nowrap rounded-full px-2 py-0.5 text-xs font-medium", TONES[tone], className)}>
      {children}
    </span>
  );
}

/** Small label wherever sample data is shown */
export function DemoBadge() {
  const { t } = useI18n();
  return <Badge tone="orange">{t("common.demoData")}</Badge>;
}

/* ---------- StatCard ---------- */
export function StatCard({
  label, value, note, icon: Icon, tone = "neutral", testId,
}: { label: string; value: string; note?: string; icon?: LucideIcon; tone?: "neutral" | "green" | "red" | "orange" | "blue"; testId?: string }) {
  const valueColor = { neutral: "text-stone-900", green: "text-brand-dark", red: "text-red-600", orange: "text-orange-600", blue: "text-sky-700" }[tone];
  return (
    <Card className="flex flex-col gap-1 !p-4" data-testid={testId}>
      <div className="flex items-start justify-between gap-2">
        <p className="text-xs font-medium leading-snug text-stone-500">{label}</p>
        {Icon && <Icon className="h-4 w-4 shrink-0 text-stone-400" aria-hidden />}
      </div>
      <p className={cx("text-2xl font-bold tracking-tight tabular-nums", valueColor)}>{value}</p>
      {note && <p className="text-[11px] leading-snug text-stone-400">{note}</p>}
    </Card>
  );
}

/* ---------- EmptyState ---------- */
export function EmptyState({ icon: Icon, title, body, action }: { icon: LucideIcon; title: string; body?: string; action?: React.ReactNode }) {
  return (
    <Card className="flex flex-col items-center gap-2 py-10 text-center">
      <span className="flex h-11 w-11 items-center justify-center rounded-full bg-stone-100 text-stone-500">
        <Icon className="h-5 w-5" aria-hidden />
      </span>
      <p className="font-semibold text-stone-800">{title}</p>
      {body && <p className="max-w-sm text-sm text-stone-500">{body}</p>}
      {action && <div className="mt-2">{action}</div>}
    </Card>
  );
}

/* ---------- Skeleton ---------- */
export function Skeleton({ className }: { className?: string }) {
  return <div className={cx("animate-pulse rounded-lg bg-stone-200/70", className)} aria-hidden />;
}

export function SkeletonCard() {
  return (
    <Card className="space-y-3" aria-hidden>
      <Skeleton className="h-3 w-24" />
      <Skeleton className="h-5 w-3/4" />
      <div className="flex gap-2">
        <Skeleton className="h-5 w-14 rounded-full" />
        <Skeleton className="h-5 w-20 rounded-full" />
      </div>
      <div className="flex items-end justify-between">
        <Skeleton className="h-8 w-24" />
        <Skeleton className="h-4 w-16" />
      </div>
    </Card>
  );
}

/** Skeleton list + friendly message while the free API wakes up */
export function LoadingCards({ count = 3 }: { count?: number }) {
  const { t } = useI18n();
  return (
    <div className="space-y-3" data-testid="loading">
      <p className="text-sm text-stone-500">{t("common.wakingUp")}</p>
      {Array.from({ length: count }).map((_, i) => (
        <SkeletonCard key={i} />
      ))}
    </div>
  );
}

/* ---------- Alerts ---------- */
export function Alert({ tone = "red", children, onRetry }: { tone?: "red" | "green" | "amber"; children: React.ReactNode; onRetry?: () => void }) {
  const { t } = useI18n();
  const styles = {
    red: "border-red-200 bg-red-50 text-red-800",
    green: "border-green-200 bg-green-50 text-green-800",
    amber: "border-amber-200 bg-amber-50 text-amber-900",
  }[tone];
  return (
    <div role={tone === "red" ? "alert" : "status"} className={cx("flex items-start gap-2 rounded-xl border p-3 text-sm", styles)}>
      {tone === "red" && <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />}
      <div className="min-w-0 flex-1">{children}</div>
      {onRetry && (
        <button onClick={onRetry} className="shrink-0 font-semibold underline underline-offset-2">
          {t("common.retry")}
        </button>
      )}
    </div>
  );
}

export function PageTitle({ title, subtitle, action }: { title: string; subtitle?: string; action?: React.ReactNode }) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-3">
      <div className="min-w-0">
        <h1 className="text-2xl font-bold tracking-tight text-stone-900">{title}</h1>
        {subtitle && <p className="mt-1 max-w-2xl text-sm text-stone-500">{subtitle}</p>}
      </div>
      {action}
    </div>
  );
}
