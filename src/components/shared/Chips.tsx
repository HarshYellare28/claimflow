import { cn } from "@/lib/utils";
import type { RiskBand } from "@/lib/types";

const styles: Record<RiskBand, string> = {
  low: "bg-emerald-50 text-emerald-700 ring-emerald-600/20",
  medium: "bg-amber-50 text-amber-800 ring-amber-600/30",
  high: "bg-orange-50 text-orange-800 ring-orange-600/30",
  critical: "bg-rose-50 text-rose-700 ring-rose-600/30",
};

const labels: Record<RiskBand, string> = {
  low: "Low",
  medium: "Medium",
  high: "High",
  critical: "Critical",
};

export function RiskChip({ band, score, className }: { band: RiskBand; score?: number; className?: string }) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-medium ring-1 ring-inset",
        styles[band],
        className,
      )}
    >
      <span className="h-1.5 w-1.5 rounded-full bg-current opacity-70" />
      {labels[band]}
      {score !== undefined ? <span className="font-mono text-[10px] opacity-80">· {score}</span> : null}
    </span>
  );
}

export function StatusPill({ status, tone = "neutral" }: { status: string; tone?: "neutral" | "info" | "success" | "warning" | "danger" }) {
  const tones: Record<string, string> = {
    neutral: "bg-slate-100 text-slate-700 ring-slate-300/60",
    info: "bg-sky-50 text-sky-700 ring-sky-300/60",
    success: "bg-emerald-50 text-emerald-700 ring-emerald-300/60",
    warning: "bg-amber-50 text-amber-800 ring-amber-300/60",
    danger: "bg-rose-50 text-rose-700 ring-rose-300/60",
  };
  return (
    <span
      className={cn(
        "inline-flex rounded-md px-1.5 py-0.5 text-[10.5px] font-medium uppercase tracking-wide ring-1 ring-inset",
        tones[tone],
      )}
    >
      {status.replace(/_/g, " ")}
    </span>
  );
}

export const statusTone = (s: string) => {
  if (["RESOLVED", "SANCTIONED", "DONE", "CLOSED", "ACTIVE"].includes(s)) return "success" as const;
  if (["ESCALATED", "WITHHELD", "REJECTED", "CRITICAL"].includes(s)) return "danger" as const;
  if (["IN_REVIEW", "UNDER_REVIEW", "DRAFT", "IN_PROGRESS", "ACKNOWLEDGED", "SENT", "PENDING_ADJUDICATION"].includes(s)) return "info" as const;
  if (["NOTICE_ISSUED", "PENDING", "TODO", "OPEN"].includes(s)) return "warning" as const;
  return "neutral" as const;
};
