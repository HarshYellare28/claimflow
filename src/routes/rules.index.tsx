import { createFileRoute } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { ruleLibrary } from "@/mock/rules";
import { PageHeader, Mono } from "@/components/shared/Primitives";
import { Input } from "@/components/ui/input";
import { Search, Sliders, Power, History } from "lucide-react";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/rules/")({ component: RulesPage });

const sevCls = {
  Low: "bg-slate-100 text-slate-700",
  Medium: "bg-sky-100 text-sky-700",
  High: "bg-amber-100 text-amber-800",
  Critical: "bg-rose-100 text-rose-700",
} as const;

function RulesPage() {
  const [q, setQ] = useState("");
  const [cat, setCat] = useState<string>("ALL");
  const cats = useMemo(() => ["ALL", ...Array.from(new Set(ruleLibrary.map((r) => r.category)))], []);
  const list = ruleLibrary.filter((r) => {
    if (cat !== "ALL" && r.category !== cat) return false;
    if (q && !r.name.toLowerCase().includes(q.toLowerCase()) && !r.id.toLowerCase().includes(q.toLowerCase())) return false;
    return true;
  });
  const active = ruleLibrary.filter((r) => r.active).length;

  return (
    <div>
      <PageHeader
        eyebrow="Rule Engine"
        title="Verification Rules Library"
        subtitle="AI-powered rule engine. Each claim is evaluated against active rules during pre-screening."
      />
      <div className="grid gap-3 px-6 py-4 md:grid-cols-4">
        <Stat label="Total rules" value={ruleLibrary.length} />
        <Stat label="Active" value={active} tone="success" />
        <Stat label="Disabled" value={ruleLibrary.length - active} tone="muted" />
        <Stat label="Categories" value={cats.length - 1} />
      </div>
      <div className="flex flex-wrap items-center gap-2 px-6 pb-3">
        <div className="relative">
          <Search className="absolute left-2.5 top-2.5 h-3.5 w-3.5 text-muted-foreground" />
          <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search rule name or ID…" className="h-9 w-[280px] pl-8 text-[13px]" />
        </div>
        <div className="flex gap-1">
          {cats.map((c) => (
            <button key={c} onClick={() => setCat(c)} className={cn("rounded-md px-2.5 py-1 text-[12px] font-medium", cat === c ? "bg-indigo-600 text-white" : "bg-muted text-muted-foreground hover:bg-accent")}>
              {c}
            </button>
          ))}
        </div>
      </div>
      <div className="grid gap-3 px-6 pb-6 lg:grid-cols-2 xl:grid-cols-3">
        {list.map((r) => {
          const failRate = ((r.failed / Math.max(r.applied, 1)) * 100).toFixed(1);
          return (
            <div key={r.id} className="rounded-xl border border-border/70 bg-card p-4">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <Mono className="text-[10.5px] text-muted-foreground">{r.id}</Mono>
                  <h3 className="mt-0.5 text-[13.5px] font-semibold leading-tight">{r.name}</h3>
                  <div className="mt-1 flex items-center gap-1.5">
                    <span className={cn("rounded px-1.5 py-0.5 text-[10px] font-semibold", sevCls[r.severity])}>{r.severity}</span>
                    <span className="rounded bg-indigo-50 px-1.5 py-0.5 text-[10px] font-semibold text-indigo-700">{r.category}</span>
                  </div>
                </div>
                <span className={cn("inline-flex h-5 items-center gap-1 rounded-full px-2 text-[10px] font-semibold", r.active ? "bg-emerald-50 text-emerald-700" : "bg-slate-100 text-slate-600")}>
                  <span className={cn("h-1.5 w-1.5 rounded-full", r.active ? "bg-emerald-500" : "bg-slate-400")} />
                  {r.active ? "Active" : "Disabled"}
                </span>
              </div>
              <p className="mt-2 text-[12px] text-muted-foreground">{r.description}</p>
              <div className="mt-3 space-y-1 rounded-md bg-muted/40 p-2 text-[11px]">
                {r.config.map((cfg) => (
                  <div key={cfg.label} className="flex justify-between"><span className="text-muted-foreground">{cfg.label}</span><Mono className="font-semibold">{cfg.value}</Mono></div>
                ))}
              </div>
              <div className="mt-3 grid grid-cols-3 gap-1.5 text-center text-[10.5px]">
                <Mini label="Applied" value={r.applied.toLocaleString("en-IN")} />
                <Mini label="Failed" value={`${r.failed} (${failRate}%)`} tone="warning" />
                <Mini label="Overridden" value={String(r.overridden)} tone="info" />
              </div>
              <div className="mt-3 flex gap-1.5">
                <button className="flex flex-1 items-center justify-center gap-1 rounded-md border border-border/70 px-2 py-1 text-[11px] font-medium hover:bg-accent"><Sliders className="h-3 w-3" /> Edit</button>
                <button className="flex flex-1 items-center justify-center gap-1 rounded-md border border-border/70 px-2 py-1 text-[11px] font-medium hover:bg-accent"><History className="h-3 w-3" /> History</button>
                <button className="flex items-center justify-center gap-1 rounded-md border border-border/70 px-2 py-1 text-[11px] font-medium hover:bg-accent"><Power className="h-3 w-3" /></button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

function Stat({ label, value, tone }: { label: string; value: number | string; tone?: "success" | "muted" }) {
  return (
    <div className="rounded-xl border border-border/70 bg-card p-3.5">
      <div className="text-[10.5px] font-medium uppercase tracking-wider text-muted-foreground">{label}</div>
      <div className={cn("mt-1 text-[22px] font-semibold tracking-tight", tone === "success" && "text-emerald-700", tone === "muted" && "text-slate-500")}>{value}</div>
    </div>
  );
}

function Mini({ label, value, tone }: { label: string; value: string; tone?: "warning" | "info" }) {
  return (
    <div className={cn("rounded-md py-1 ring-1 ring-inset", tone === "warning" ? "bg-amber-50 text-amber-800 ring-amber-200" : tone === "info" ? "bg-sky-50 text-sky-700 ring-sky-200" : "bg-slate-50 text-slate-700 ring-slate-200")}>
      <div className="font-mono font-semibold leading-tight">{value}</div>
      <div className="text-[9px] uppercase opacity-70">{label}</div>
    </div>
  );
}
