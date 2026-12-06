import { Battery, BatteryWarning } from "lucide-react";
import type { Locale } from "@/types";
import { weakBattery } from "@/utils/catalogPresentation";

const labels = {
  none: { ar: "بدون بطارية", fr: "Sans batterie", en: "No battery" },
  noCharge: { ar: "البطارية لا تشحن", fr: "Batterie qui ne charge pas", en: "Battery does not charge" },
  dead: { ar: "البطارية لا تعمل", fr: "Batterie hors service", en: "Battery not working" },
  fair: { ar: "بطارية متوسطة", fr: "Batterie moyenne", en: "Fair battery" },
  weak: { ar: "بطارية ضعيفة", fr: "Batterie faible", en: "Weak battery" },
  good: { ar: "بطارية جيدة", fr: "Bonne batterie", en: "Good battery" },
  listed: { ar: "حالة البطارية", fr: "État de la batterie", en: "Battery condition" },
};

function batteryStatus(value: string): keyof typeof labels {
  if (/بدون بطاري|sans batterie|no battery|battery missing/i.test(value)) return "none";
  if (/لا\s*تشحن|ne charge pas|not charging|does not charge/i.test(value)) return "noCharge";
  if (/ميت|hors service|\bdead\b|\bmorte?\b/i.test(value)) return "dead";
  if (/متوسط|\bmoyenne?\b|\bmoyen\b|\bmedium\b|\bfair\b/i.test(value)) return "fair";
  if (weakBattery(value)) return "weak";
  if (/^(?:(?:البطاري[ةه]|battery|batterie)\s+)?(?:جيد[ةه]?|ممتاز[ةه]?|good|bonne|excellent[e]?)(?:\s*[.!؟])?$/i.test(value)) return "good";
  return "listed";
}

export function BatteryStatus({ value, language, compact = false }: { value: string; language: Locale; compact?: boolean }) {
  const status = batteryStatus(value);
  const caution = status !== "good" && status !== "listed";
  const Icon = caution ? BatteryWarning : Battery;
  const percentage = value.match(/\b\d{1,3}\s*[%٪]/)?.[0];
  const shortStatus = /^(?:(?:البطاري[ةه]|battery|batterie)\s+)?(?:ضعيف[ةه]?|متوسط[ةه]?|جيد[ةه]?|ممتاز[ةه]?|faible|moyenne?|moyen|bonne|excellent[e]?|weak|fair|medium|good|dead)(?:\s*[.!؟])?$/i.test(value);
  const detail = compact ? (percentage ?? (status === "listed" ? value : undefined)) : (shortStatus ? undefined : value);
  const colors = status === "fair"
    ? "border-amber-300 bg-amber-50 text-amber-950"
    : caution ? "border-rose-300 bg-rose-50 text-rose-950"
      : status === "good" ? "border-emerald-300 bg-emerald-50 text-emerald-950"
        : "border-slate-300 bg-slate-50 text-slate-900";

  return (
    <div className={`battery-status flex min-w-0 items-start gap-1.5 rounded-lg border ${colors} ${compact ? "mt-1.5 px-1.5 py-1.5 text-xs" : "mt-3 px-3 py-2.5 text-sm"}`}>
      <Icon aria-hidden="true" className={compact ? "mt-0.5 size-4 shrink-0" : "mt-0.5 size-5 shrink-0"} />
      <div className="flex min-w-0 flex-wrap items-baseline gap-x-1.5 gap-y-0.5 leading-snug">
        <strong className="font-bold">{labels[status][language]}</strong>
        {detail ? <bdi className={`font-semibold [overflow-wrap:anywhere] ${compact && percentage ? "rounded bg-white/80 px-1 tabular-nums" : ""}`}>{detail}</bdi> : null}
      </div>
    </div>
  );
}
