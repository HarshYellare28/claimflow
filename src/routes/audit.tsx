import { createFileRoute } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { PageHeader } from "@/components/shared/Primitives";
import { Button } from "@/components/ui/button";
import {
  Download,
  RefreshCw,
  Search,
  ShieldCheck,
  FileText,
  Banknote,
  GitBranch,
  Building2,
  AlertTriangle,
  Activity,
  Users,
  Clock,
  ChevronRight,
  Filter,
} from "lucide-react";
import { useAuditTrail, type AuditRow } from "@/lib/api";
import { useQueryClient } from "@tanstack/react-query";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/audit")({ component: Audit });

const TARGET_TYPES = ["ALL", "CASE", "REFUND", "TICKET", "NOTICE", "ENTITY"] as const;
type TType = (typeof TARGET_TYPES)[number];

// ---------- helpers ----------

const ACTION_CATEGORY: Record<string, { label: string; tone: string }> = {
  CREATED: { label: "Created", tone: "bg-emerald-50 text-emerald-700 ring-emerald-200" },
  OPENED: { label: "Opened", tone: "bg-emerald-50 text-emerald-700 ring-emerald-200" },
  ADDED: { label: "Added", tone: "bg-sky-50 text-sky-700 ring-sky-200" },
  UPLOADED: { label: "Uploaded", tone: "bg-sky-50 text-sky-700 ring-sky-200" },
  REVIEW: { label: "Review", tone: "bg-amber-50 text-amber-700 ring-amber-200" },
  ESCALATED: { label: "Escalated", tone: "bg-rose-50 text-rose-700 ring-rose-200" },
  REJECTED: { label: "Rejected", tone: "bg-rose-50 text-rose-700 ring-rose-200" },
  WITHHELD: { label: "Withheld", tone: "bg-rose-50 text-rose-700 ring-rose-200" },
  DELETED: { label: "Deleted", tone: "bg-rose-50 text-rose-700 ring-rose-200" },
  DRAFTED: { label: "Drafted", tone: "bg-violet-50 text-violet-700 ring-violet-200" },
  SENT: { label: "Sent", tone: "bg-violet-50 text-violet-700 ring-violet-200" },
  RESOLVED: { label: "Resolved", tone: "bg-emerald-50 text-emerald-700 ring-emerald-200" },
  SANCTIONED: { label: "Sanctioned", tone: "bg-emerald-50 text-emerald-700 ring-emerald-200" },
  CLOSED: { label: "Closed", tone: "bg-muted text-muted-foreground ring-border" },
};

function actionMeta(action: string) {
  const key = Object.keys(ACTION_CATEGORY).find((k) => action.includes(k));
  return key ? ACTION_CATEGORY[key] : { label: "Action", tone: "bg-muted text-muted-foreground ring-border" };
}

const TARGET_ICON: Record<string, { icon: typeof FileText; tone: string }> = {
  CASE: { icon: GitBranch, tone: "text-violet-600 bg-violet-50" },
  REFUND: { icon: Banknote, tone: "text-emerald-600 bg-emerald-50" },
  TICKET: { icon: AlertTriangle, tone: "text-amber-600 bg-amber-50" },
  NOTICE: { icon: FileText, tone: "text-sky-600 bg-sky-50" },
  ENTITY: { icon: Building2, tone: "text-indigo-600 bg-indigo-50" },
};

function toCsv(rows: AuditRow[]) {
  const header = ["timestamp", "actor", "actor_name", "action", "target_type", "target", "meta"];
  const esc = (v: unknown) => {
    const s = v == null ? "" : String(v);
    return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  const body = rows.map((r) =>
    [r.created_at, r.actor, r.actor_name ?? "", r.action, r.target_type, r.target, r.meta ?? ""]
      .map(esc)
      .join(","),
  );
  return [header.join(","), ...body].join("\n");
}

function relTime(iso: string) {
  const t = new Date(iso).getTime();
  const diff = Date.now() - t;
  const s = Math.round(diff / 1000);
  if (s < 60) return `${s}s ago`;
  const m = Math.round(s / 60);
  if (m < 60) return `${m}m ago`;
  const h = Math.round(m / 60);
  if (h < 24) return `${h}h ago`;
  const d = Math.round(h / 24);
  return `${d}d ago`;
}

function dayKey(iso: string) {
  const d = new Date(iso);
  return d.toISOString().slice(0, 10);
}

function prettyDay(key: string) {
  const today = new Date().toISOString().slice(0, 10);
  const y = new Date(Date.now() - 86400000).toISOString().slice(0, 10);
  if (key === today) return "Today";
  if (key === y) return "Yesterday";
  return new Date(key).toLocaleDateString("en-IN", { weekday: "short", day: "2-digit", month: "short", year: "numeric" });
}

// ---------- components ----------

function Kpi({
  icon: Icon,
  label,
  value,
  hint,
  tone,
}: {
  icon: typeof Activity;
  label: string;
  value: string | number;
  hint?: string;
  tone: string;
}) {
  return (
    <div className="flex items-start gap-3 rounded-lg border border-border/70 bg-card p-4">
      <div className={cn("flex h-9 w-9 items-center justify-center rounded-md", tone)}>
        <Icon className="h-4 w-4" />
      </div>
      <div className="min-w-0">
        <div className="text-[11px] font-medium uppercase tracking-wider text-muted-foreground">{label}</div>
        <div className="mt-0.5 text-[20px] font-semibold leading-tight tabular-nums">{value}</div>
        {hint ? <div className="mt-0.5 text-[11.5px] text-muted-foreground">{hint}</div> : null}
      </div>
    </div>
  );
}

function TargetTypePill({ type }: { type: string }) {
  const m = TARGET_ICON[type] ?? { icon: FileText, tone: "text-muted-foreground bg-muted" };
  const Icon = m.icon;
  return (
    <span className={cn("inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[10.5px] font-medium uppercase tracking-wider", m.tone)}>
      <Icon className="h-3 w-3" />
      {type}
    </span>
  );
}

function EventRow({ row }: { row: AuditRow }) {
  const meta = actionMeta(row.action);
  const t = TARGET_ICON[row.target_type] ?? { icon: FileText, tone: "text-muted-foreground bg-muted" };
  const Icon = t.icon;
  const time = row.created_at.slice(11, 19);
  return (
    <li className="group relative flex gap-3 px-4 py-3 hover:bg-secondary/40">
      <div className="relative flex flex-col items-center">
        <div className={cn("z-10 flex h-7 w-7 items-center justify-center rounded-full ring-4 ring-background", t.tone)}>
          <Icon className="h-3.5 w-3.5" />
        </div>
      </div>
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
          <span className="text-[13px] font-medium text-foreground">{row.actor_name ?? row.actor}</span>
          <span className={cn("inline-flex items-center rounded px-1.5 py-0.5 text-[10.5px] font-medium uppercase tracking-wider ring-1 ring-inset", meta.tone)}>
            {row.action.replace(/_/g, " ").toLowerCase()}
          </span>
          <TargetTypePill type={row.target_type} />
          <span className="font-mono text-[11.5px] text-foreground/80">{row.target}</span>
          <span className="ml-auto flex items-center gap-1 text-[11px] text-muted-foreground">
            <Clock className="h-3 w-3" />
            <span className="tabular-nums">{time}</span>
            <span>·</span>
            <span>{relTime(row.created_at)}</span>
          </span>
        </div>
        {row.meta ? (
          <div className="mt-1 text-[12.5px] text-muted-foreground">{row.meta}</div>
        ) : null}
      </div>
    </li>
  );
}

function Audit() {
  const { data = [], isLoading, isFetching } = useAuditTrail();
  const qc = useQueryClient();
  const [q, setQ] = useState("");
  const [type, setType] = useState<TType>("ALL");
  const [actor, setActor] = useState<string>("ALL");
  const [range, setRange] = useState<"24H" | "7D" | "30D" | "ALL">("ALL");

  const actors = useMemo(() => {
    const set = new Set<string>();
    data.forEach((r) => set.add(r.actor_name ?? r.actor));
    return ["ALL", ...Array.from(set).sort()];
  }, [data]);

  const filtered = useMemo(() => {
    const cutoff =
      range === "24H" ? Date.now() - 86400000 :
      range === "7D" ? Date.now() - 7 * 86400000 :
      range === "30D" ? Date.now() - 30 * 86400000 : 0;
    return data.filter((r) => {
      if (type !== "ALL" && r.target_type !== type) return false;
      if (actor !== "ALL" && (r.actor_name ?? r.actor) !== actor) return false;
      if (cutoff && new Date(r.created_at).getTime() < cutoff) return false;
      if (q) {
        const hay = `${r.action} ${r.target} ${r.meta ?? ""} ${r.actor_name ?? ""}`.toLowerCase();
        if (!hay.includes(q.toLowerCase())) return false;
      }
      return true;
    });
  }, [data, q, type, actor, range]);

  // KPIs
  const kpis = useMemo(() => {
    const last24 = data.filter((r) => Date.now() - new Date(r.created_at).getTime() < 86400000).length;
    const officerSet = new Set(data.map((r) => r.actor));
    const escalations = data.filter((r) => /ESCALATED|REJECTED|WITHHELD|DELETED/.test(r.action)).length;
    const notices = data.filter((r) => r.target_type === "NOTICE").length;
    return { last24, officers: officerSet.size, escalations, notices };
  }, [data]);

  // breakdown by target type
  const breakdown = useMemo(() => {
    const map: Record<string, number> = {};
    data.forEach((r) => { map[r.target_type] = (map[r.target_type] ?? 0) + 1; });
    const total = data.length || 1;
    return Object.entries(map).sort((a, b) => b[1] - a[1]).map(([k, v]) => ({ k, v, pct: Math.round((v / total) * 100) }));
  }, [data]);

  // grouped by day
  const grouped = useMemo(() => {
    const m = new Map<string, AuditRow[]>();
    filtered.forEach((r) => {
      const k = dayKey(r.created_at);
      if (!m.has(k)) m.set(k, []);
      m.get(k)!.push(r);
    });
    return Array.from(m.entries()).sort((a, b) => (a[0] < b[0] ? 1 : -1));
  }, [filtered]);

  const download = () => {
    const blob = new Blob([toCsv(filtered)], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `audit-trail-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div>
      <PageHeader
        eyebrow="Compliance · Karnataka Commercial Taxes"
        title="Audit Trail"
        subtitle="Append-only, tamper-evident log of every officer action across cases, notices, refunds, tickets and entities."
        actions={
          <>
            <span className="hidden items-center gap-1 rounded-md bg-emerald-50 px-2 py-1 text-[11px] font-medium text-emerald-700 ring-1 ring-inset ring-emerald-200 sm:inline-flex">
              <ShieldCheck className="h-3 w-3" /> Append-only officer action log
            </span>
            <Button
              variant="outline"
              size="sm"
              onClick={() => qc.invalidateQueries({ queryKey: ["audit"] })}
              className="gap-1.5"
            >
              <RefreshCw className={"h-3.5 w-3.5 " + (isFetching ? "animate-spin" : "")} />
              Refresh
            </Button>
            <Button size="sm" onClick={download} className="gap-1.5">
              <Download className="h-3.5 w-3.5" /> Export CSV
            </Button>
          </>
        }
      />

      {/* KPI row */}
      <div className="grid grid-cols-2 gap-3 px-6 py-4 lg:grid-cols-4">
        <Kpi icon={Activity} label="Events (total)" value={data.length} hint="Across all modules" tone="bg-indigo-50 text-indigo-600" />
        <Kpi icon={Clock} label="Last 24 hours" value={kpis.last24} hint="Officer activity" tone="bg-sky-50 text-sky-600" />
        <Kpi icon={Users} label="Active officers" value={kpis.officers} hint="Distinct actors logged" tone="bg-emerald-50 text-emerald-600" />
        <Kpi icon={AlertTriangle} label="Escalations & rejects" value={kpis.escalations} hint={`${kpis.notices} notices drafted`} tone="bg-rose-50 text-rose-600" />
      </div>

      {/* Filters */}
      <div className="flex flex-wrap items-center gap-2 border-y border-border/70 bg-secondary/20 px-6 py-2.5">
        <Filter className="h-3.5 w-3.5 text-muted-foreground" />
        <div className="relative">
          <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search action, target, officer or meta…"
            className="h-8 w-80 rounded-md border border-input bg-background pl-8 pr-3 text-[13px] focus:outline-none focus:ring-2 focus:ring-indigo-600/40"
          />
        </div>
        <select
          value={type}
          onChange={(e) => setType(e.target.value as TType)}
          className="h-8 rounded-md border border-input bg-background px-2 text-[12.5px]"
        >
          {TARGET_TYPES.map((t) => (
            <option key={t} value={t}>{t === "ALL" ? "All target types" : t}</option>
          ))}
        </select>
        <select
          value={actor}
          onChange={(e) => setActor(e.target.value)}
          className="h-8 rounded-md border border-input bg-background px-2 text-[12.5px]"
        >
          {actors.map((a) => (
            <option key={a} value={a}>{a === "ALL" ? "All officers" : a}</option>
          ))}
        </select>
        <div className="inline-flex overflow-hidden rounded-md border border-input bg-background">
          {(["24H", "7D", "30D", "ALL"] as const).map((r) => (
            <button
              key={r}
              onClick={() => setRange(r)}
              className={cn(
                "h-8 px-2.5 text-[12px] font-medium transition-colors",
                range === r ? "bg-indigo-600 text-white" : "text-muted-foreground hover:bg-secondary",
              )}
            >
              {r}
            </button>
          ))}
        </div>
        <span className="ml-auto text-[12px] text-muted-foreground">
          Showing <span className="font-mono tabular-nums text-foreground">{filtered.length}</span> of {data.length}
        </span>
      </div>

      {/* Main: timeline + sidebar */}
      <div className="grid grid-cols-1 gap-4 px-6 py-4 lg:grid-cols-[1fr_300px]">
        {/* Timeline */}
        <div className="overflow-hidden rounded-lg border border-border/70 bg-card">
          {isLoading ? (
            <div className="px-6 py-10 text-center text-xs text-muted-foreground">Loading audit log…</div>
          ) : grouped.length === 0 ? (
            <div className="px-6 py-10 text-center text-xs text-muted-foreground">No events match the current filters.</div>
          ) : (
            grouped.map(([day, rows]) => (
              <section key={day}>
                <header className="sticky top-0 z-10 flex items-center justify-between border-y border-border/70 bg-secondary/60 px-4 py-1.5 backdrop-blur">
                  <div className="text-[11px] font-semibold uppercase tracking-wider text-foreground/80">{prettyDay(day)}</div>
                  <div className="text-[11px] text-muted-foreground">{rows.length} event{rows.length === 1 ? "" : "s"}</div>
                </header>
                <ul className="relative divide-y divide-border/60">
                  <div className="pointer-events-none absolute bottom-0 left-[27.5px] top-0 w-px bg-border/60" />
                  {rows.map((r) => <EventRow key={r.id} row={r} />)}
                </ul>
              </section>
            ))
          )}
        </div>

        {/* Sidebar */}
        <aside className="flex flex-col gap-4">
          <div className="rounded-lg border border-border/70 bg-card p-4">
            <div className="mb-3 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">By target type</div>
            <ul className="space-y-2.5">
              {breakdown.map(({ k, v, pct }) => {
                const t = TARGET_ICON[k] ?? { icon: FileText, tone: "text-muted-foreground bg-muted" };
                const Icon = t.icon;
                return (
                  <li key={k}>
                    <div className="flex items-center justify-between text-[12.5px]">
                      <span className="inline-flex items-center gap-1.5">
                        <span className={cn("flex h-5 w-5 items-center justify-center rounded", t.tone)}>
                          <Icon className="h-3 w-3" />
                        </span>
                        <span className="font-medium">{k}</span>
                      </span>
                      <span className="tabular-nums text-muted-foreground">{v} · {pct}%</span>
                    </div>
                    <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-secondary">
                      <div className="h-full rounded-full bg-indigo-500/70" style={{ width: `${pct}%` }} />
                    </div>
                  </li>
                );
              })}
            </ul>
          </div>

          <div className="rounded-lg border border-border/70 bg-card p-4">
            <div className="mb-3 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">Top officers</div>
            <ul className="space-y-2">
              {Object.entries(
                data.reduce<Record<string, number>>((acc, r) => {
                  const k = r.actor_name ?? r.actor;
                  acc[k] = (acc[k] ?? 0) + 1;
                  return acc;
                }, {}),
              )
                .sort((a, b) => b[1] - a[1])
                .slice(0, 6)
                .map(([name, n]) => (
                  <li key={name} className="flex items-center justify-between text-[12.5px]">
                    <span className="flex items-center gap-2">
                      <span className="flex h-6 w-6 items-center justify-center rounded-full bg-indigo-100 text-[10.5px] font-semibold text-indigo-700">
                        {name.split(" ").map((s) => s[0]).slice(0, 2).join("")}
                      </span>
                      <span className="truncate">{name}</span>
                    </span>
                    <span className="tabular-nums text-muted-foreground">{n}</span>
                  </li>
                ))}
            </ul>
          </div>

          <div className="rounded-lg border border-border/70 bg-gradient-to-br from-indigo-50 to-sky-50 p-4">
            <div className="flex items-center gap-2 text-[12.5px] font-semibold text-indigo-900">
              <ShieldCheck className="h-4 w-4" /> Integrity status
            </div>
            <p className="mt-1.5 text-[11.5px] leading-relaxed text-indigo-900/80">
              All {data.length} events are write-once — entries cannot be edited or deleted once recorded.
            </p>
            <button className="mt-2 inline-flex items-center gap-1 text-[11.5px] font-medium text-indigo-700 hover:underline">
              Verify chain <ChevronRight className="h-3 w-3" />
            </button>
          </div>
        </aside>
      </div>
    </div>
  );
}
