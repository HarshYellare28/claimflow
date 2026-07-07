import { createFileRoute, Link } from "@tanstack/react-router";
import { useApp } from "@/store/app";
import { currentUser } from "@/store/app";
import { users, roleLabels } from "@/mock/users";
import { PageHeader, inr } from "@/components/shared/Primitives";
import { RiskChip, StatusPill, statusTone } from "@/components/shared/Chips";
import { entities } from "@/mock/entities";
import {
  ArrowUpRight, Timer, AlertTriangle, ShieldCheck, TrendingUp, Banknote, Inbox, Folder,
} from "lucide-react";

export const Route = createFileRoute("/")({ component: CommandCenter });

function CommandCenter() {
  const tickets = useApp((s) => s.tickets);
  const refunds = useApp((s) => s.refunds);
  const cases = useApp((s) => s.cases);
  const alerts = useApp((s) => s.alerts);
  const uid = useApp((s) => s.currentUserId);
  const user = users.find((u) => u.id === uid)!;

  const openTickets = tickets.filter((t) => t.status === "OPEN" || t.status === "IN_REVIEW");
  const pendingRefunds = refunds.filter((r) => r.status === "PENDING" || r.status === "UNDER_REVIEW");
  const refundExposure = pendingRefunds.reduce((s, r) => s + r.amount, 0);
  const activeCases = cases.filter((c) => c.status !== "CLOSED");
  const exposure = activeCases.reduce((s, c) => s + c.exposure, 0);

  const myQueue = [
    ...openTickets.slice(0, 4).map((t) => ({
      kind: "Reconciliation",
      id: t.id,
      to: `/reconciliation/${t.id}`,
      title: t.summary,
      meta: `${t.gstin} · ${t.period} · ${inr(t.amount)}`,
      band: t.riskBand,
      status: t.status,
    })),
    ...pendingRefunds.slice(0, 3).map((r) => ({
      kind: "Refund",
      id: r.id,
      to: `/refunds/${r.id}`,
      title: `${r.type.replace("_", " ")} — ${r.gstin}`,
      meta: `${r.period} · ${inr(r.amount)} · filed ${r.filedOn}`,
      band: r.riskBand,
      status: r.status,
    })),
  ];

  return (
    <div>
      <PageHeader
        eyebrow={`${roleLabels[user.role]} · ${user.jurisdiction}`}
        title={`Good morning, ${user.name.split(" ")[0]}.`}
        subtitle="Your queues, approvals and high-risk signals for today. Cleared items move to closed lanes automatically."
      />

      <div className="grid gap-4 px-6 py-5 lg:grid-cols-4">
        <Kpi icon={Inbox} label="Open reconciliation" value={openTickets.length} sub={`${tickets.filter((t) => t.status === "ESCALATED").length} escalated`} accent="indigo" />
        <Kpi icon={Banknote} label="Refund queue" value={pendingRefunds.length} sub={`${inr(refundExposure)} pending`} accent="amber" />
        <Kpi icon={Folder} label="Active cases" value={activeCases.length} sub={`${inr(exposure)} total exposure`} accent="rose" />
        <Kpi icon={AlertTriangle} label="Unread alerts" value={alerts.filter((a) => !a.read).length} sub={`${alerts.filter((a) => a.severity === "critical").length} critical`} accent="emerald" />
      </div>

      <div className="grid grid-cols-1 gap-4 px-6 pb-6 xl:grid-cols-3">
        <section className="xl:col-span-2 rounded-xl border border-border/70 bg-card">
          <div className="flex items-center justify-between border-b border-border/70 px-4 py-3">
            <div>
              <h2 className="text-[14px] font-semibold tracking-tight">My day · top of queue</h2>
              <p className="text-xs text-muted-foreground">Triage-sorted by risk × age. Click to open the work surface.</p>
            </div>
            <Link to="/reconciliation" className="inline-flex items-center gap-1 text-xs font-medium text-indigo-600 hover:underline">
              All queues <ArrowUpRight className="h-3 w-3" />
            </Link>
          </div>
          <ul className="divide-y divide-border/70">
            {myQueue.map((row) => (
              <li key={row.id}>
                <Link to={row.to} className="flex items-start gap-3 px-4 py-3 hover:bg-accent/50">
                  <div className="mt-0.5"><RiskChip band={row.band} /></div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <span className="text-[11px] font-medium uppercase tracking-wider text-muted-foreground">
                        {row.kind}
                      </span>
                      <span className="font-mono text-[11px] text-muted-foreground">{row.id}</span>
                      <StatusPill status={row.status} tone={statusTone(row.status)} />
                    </div>
                    <p className="mt-0.5 line-clamp-2 text-[13px] text-foreground">{row.title}</p>
                    <p className="mt-0.5 text-[11.5px] text-muted-foreground">{row.meta}</p>
                  </div>
                  <ArrowUpRight className="mt-1 h-3.5 w-3.5 text-muted-foreground" />
                </Link>
              </li>
            ))}
          </ul>
        </section>

        <section className="rounded-xl border border-border/70 bg-card">
          <div className="flex items-center justify-between border-b border-border/70 px-4 py-3">
            <div>
              <h2 className="text-[14px] font-semibold tracking-tight">Live alerts</h2>
              <p className="text-xs text-muted-foreground">Pattern engine + rule-based watch.</p>
            </div>
          </div>
          <ul className="divide-y divide-border/70">
            {alerts.map((a) => (
              <li key={a.id} className="px-4 py-3">
                <div className="flex items-center gap-2">
                  <span
                    className={
                      "inline-flex h-1.5 w-1.5 rounded-full " +
                      (a.severity === "critical" ? "bg-rose-500" : a.severity === "warning" ? "bg-amber-500" : "bg-sky-500")
                    }
                  />
                  <span className="text-[13px] font-medium">{a.title}</span>
                </div>
                <p className="mt-0.5 text-[12px] text-muted-foreground">{a.body}</p>
                {a.gstin ? (
                  <Link
                    to="/entities/$gstin"
                    params={{ gstin: a.gstin }}
                    className="mt-1 inline-block font-mono text-[11px] text-indigo-600 hover:underline"
                  >
                    {a.gstin}
                  </Link>
                ) : null}
              </li>
            ))}
          </ul>
        </section>
      </div>

      <div className="grid grid-cols-1 gap-4 px-6 pb-8 lg:grid-cols-3">
        <section className="rounded-xl border border-border/70 bg-card p-4">
          <div className="flex items-center gap-2">
            <TrendingUp className="h-4 w-4 text-indigo-600" />
            <h3 className="text-[13.5px] font-semibold">Jurisdictional pulse</h3>
          </div>
          <p className="mt-1 text-xs text-muted-foreground">Risk concentration across your division (last 30 days).</p>
          <div className="mt-4 grid grid-cols-4 gap-1.5">
            {["Bengaluru", "Mysuru", "Mangaluru", "Hubballi", "Belagavi", "Ballari", "Tumakuru", "Shivamogga"].map((c, i) => {
              const intensity = [94, 38, 71, 62, 44, 81, 22, 17][i];
              return (
                <div key={c} className="flex flex-col items-stretch gap-1">
                  <div
                    className="h-16 rounded-md"
                    style={{
                      background: `linear-gradient(180deg, rgba(220,38,38,${intensity / 110}) 0%, rgba(220,38,38,${intensity / 220}) 100%)`,
                    }}
                  />
                  <div className="truncate text-center text-[10.5px] font-medium text-muted-foreground">{c}</div>
                  <div className="text-center font-mono text-[10px] text-muted-foreground/80">{intensity}</div>
                </div>
              );
            })}
          </div>
        </section>

        <section className="rounded-xl border border-border/70 bg-card p-4">
          <div className="flex items-center gap-2">
            <Timer className="h-4 w-4 text-amber-600" />
            <h3 className="text-[13.5px] font-semibold">Time-bound items</h3>
          </div>
          <ul className="mt-3 space-y-2.5 text-[12.5px]">
            <li className="flex items-center justify-between">
              <span>Refund clock expiring</span>
              <span className="font-mono text-rose-700">4 days · ₹87.4 L</span>
            </li>
            <li className="flex items-center justify-between">
              <span>SCN response window</span>
              <span className="font-mono text-amber-700">11 days · 3 cases</span>
            </li>
            <li className="flex items-center justify-between">
              <span>Adjudication hearings</span>
              <span className="font-mono text-sky-700">Nov 05 · CASE-…-2210</span>
            </li>
            <li className="flex items-center justify-between">
              <span>Limitation period (Sec 73)</span>
              <span className="font-mono text-muted-foreground">62 days</span>
            </li>
          </ul>
        </section>

        <section className="rounded-xl border border-border/70 bg-card p-4">
          <div className="flex items-center gap-2">
            <ShieldCheck className="h-4 w-4 text-emerald-600" />
            <h3 className="text-[13.5px] font-semibold">High-risk entities (watch)</h3>
          </div>
          <ul className="mt-3 space-y-2">
            {entities
              .slice()
              .sort((a, b) => b.riskScore - a.riskScore)
              .slice(0, 5)
              .map((e) => (
                <li key={e.gstin}>
                  <Link
                    to="/entities/$gstin"
                    params={{ gstin: e.gstin }}
                    className="flex items-center justify-between rounded-md px-2 py-1.5 hover:bg-accent"
                  >
                    <div className="min-w-0">
                      <div className="truncate text-[12.5px] font-medium">{e.tradeName}</div>
                      <div className="font-mono text-[10.5px] text-muted-foreground">{e.gstin}</div>
                    </div>
                    <RiskChip band={e.riskBand} score={e.riskScore} />
                  </Link>
                </li>
              ))}
          </ul>
        </section>
      </div>
    </div>
  );
}

function Kpi({
  icon: Icon, label, value, sub, accent,
}: {
  icon: React.ComponentType<{ className?: string }>;
  label: string; value: number | string; sub: string;
  accent: "indigo" | "amber" | "rose" | "emerald";
}) {
  const ring = {
    indigo: "from-indigo-500/15 to-transparent text-indigo-600",
    amber: "from-amber-500/15 to-transparent text-amber-600",
    rose: "from-rose-500/15 to-transparent text-rose-600",
    emerald: "from-emerald-500/15 to-transparent text-emerald-600",
  }[accent];
  return (
    <div className="relative overflow-hidden rounded-xl border border-border/70 bg-card p-4">
      <div className={`pointer-events-none absolute inset-x-0 top-0 h-24 bg-gradient-to-b ${ring}`} />
      <div className="relative flex items-start justify-between">
        <div>
          <div className="text-[11px] font-medium uppercase tracking-wider text-muted-foreground">{label}</div>
          <div className="mt-1 text-[26px] font-semibold tracking-tight">{value}</div>
          <div className="mt-0.5 text-[11.5px] text-muted-foreground">{sub}</div>
        </div>
        <Icon className={"h-4 w-4 " + ring.split(" ").slice(-1)[0]} />
      </div>
    </div>
  );
}
