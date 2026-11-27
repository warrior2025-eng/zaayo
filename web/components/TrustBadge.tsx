"use client";
import { ShieldCheck } from "lucide-react";
import { useI18n } from "@/lib/i18n";
import { Badge } from "./ui";

export default function TrustBadge({ score, isNew }: { score: number; isNew: boolean }) {
  const { t } = useI18n();
  const n = Math.round(score);
  if (isNew) {
    return (
      <Badge tone="blue" title={t("trust.hint")}>
        {t("trust.new", { n })}
      </Badge>
    );
  }
  return (
    <Badge tone={n >= 85 ? "green" : n >= 70 ? "amber" : "red"} title={t("trust.hint")}>
      <ShieldCheck className="h-3 w-3" aria-hidden />
      {t("trust.score", { n })}
    </Badge>
  );
}
