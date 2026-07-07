import { createFileRoute, Link } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { claims, claimStatusLabel, claimStatusTone } from "@/mock/claims";
import type { ClaimStatus, ClaimType } from "@/mock/claims";
import { PageHeader, Mono, inr } from "@/components/shared/Primitives";
import { RiskChip, StatusPill } from "@/components/shared/Chips";
import { Input } from "@/components/ui/input";
import { Search, Download, ArrowUpRight, Timer } from "lucide-react";
import { Button } from "@/components/ui/button";

export const Route = createFileRoute("/claims/")({ component: ClaimsList });

function slaLeft(deadline: string) {
  const ms = new Date(deadline).getTime() - Date.now();
  const hrs = Math.round(ms / 3600000);
  if (hrs < 0) return { label: `${Math.abs(hrs)}h overdue`, tone: "text-rose-700" };
  if (hrs < 24) return { label: `${hrs}h left`, tone: "text-amber-700" };
  return { label: `${Math.round(hrs / 24)}d left`, tone: "text-emerald-700" };
}

function ClaimsList() {
  const [q, setQ] = useState("");
  const [status, setStatus] = useState<ClaimStatus | "ALL">("ALL");
  const [type, setType] = useState<ClaimType | "ALL">("ALL");

  const filtered = useMemo(() => {
    return claims.filter((c) => {
      if (status !== "ALL" && c.status !== status) return false;
      if (type !== "ALL" && c.type !== type) return false;
      if (q) {
        const s = q.toLowerCase();
        if (!c.id.toLowerCase().includes(s) && !c.gstin.toLowerCase().includes(s) && !c.taxpayerName.toLowerCase().includes(s))
          return false;
      }
      return true;
    });
  }, [q, status, type]);

  const stats = useMemo(() => ({
    total: claims.length,
    pending: claims.filter((c) => c.status === "PENDING_REVIEW").length,
    auto: claims.filter((c) => c.status === "AUTO_APPROVED").length,
    exposure: claims.filter((c) => c.status === "PENDING_REVIEW").reduce((s, c) => s + c.amount, 0),
  }), []);

  return (
    <div>
      <PageHeader
        eyebrow="Returns Scrutiny"
        title="Scrutiny Queue"
        subtitle="Risk-flagged ITC and refund claims selected for scrutiny. The AI rule engine pre-screens every return before it reaches the officer."
        actions={
          <Button variant="outline" size="sm" className="gap-1.5">
            <Download className="h-3.5 w-3.5" /> Export Excel
          </Button>
        }
      />

      <div className="grid gap-3 px-6 py-4 md:grid-cols-4">
        <Tile label="Flagged for scrutiny" value={stats.total} />
        <Tile label="Under scrutiny" value={stats.pending} tone="info" />
        <Tile label="Auto-cleared" value={stats.auto} tone="success" />
        <Tile label="Pending exposure" value={inr(stats.exposure)} tone="warning" />
      </div>

      <div className="flex flex-wrap items-center gap-2 px-6 pb-3">
        <div className="relative">
          <Search className="absolute left-2.5 top-2.5 h-3.5 w-3.5 text-muted-foreground" />
          <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search claim ID, GSTIN, taxpayer…" className="h-9 w-[280px] pl-8 text-[13px]" />
        </div>
        <select value={status} onChange={(e) => setStatus(e.target.value as ClaimStatus | "ALL")} className="h-9 rounded-md border border-input bg-background px-2 text-[13px]">
          <option value="ALL">All statuses</option>
          {Object.entries(claimStatusLabel).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
        </select>
        <select value={type} onChange={(e) => setType(e.target.value as ClaimType | "ALL")} className="h-9 rounded-md border border-input bg-background px-2 text-[13px]">
          <option value="ALL">All types</option>
          <option value="ITC">ITC</option>
          <option value="REFUND">Refund</option>
          <option value="INV_DUTY">Inverted duty</option>
        </select>
        <span className="ml-auto text-[12px] text-muted-foreground">{filtered.length} of {claims.length}</span>
      </div>

      <div className="mx-6 mb-6 overflow-hidden rounded-xl border border-border/70 bg-card">
        <table className="w-full text-[13px]">
          <thead className="bg-muted/50 text-[11px] uppercase tracking-wider text-muted-foreground">
            <tr>
              <th className="px-3 py-2.5 text-left">Claim ID</th>
              <th className="px-3 py-2.5 text-left">Taxpayer</th>
              <th className="px-3 py-2.5 text-left">Type</th>
              <th className="px-3 py-2.5 text-right">Amount</th>
              <th className="px-3 py-2.5 text-left">Period</th>
              <th className="px-3 py-2.5 text-left">Status</th>
              <th className="px-3 py-2.5 text-left">Risk</th>
              <th className="px-3 py-2.5 text-left">SLA</th>
              <th className="px-3 py-2.5"></th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border/60">
            {filtered.map((c) => {
              const sla = slaLeft(c.slaDeadline);
              return (
                <tr key={c.id} className="hover:bg-accent/40">
                  <td className="px-3 py-2.5"><Mono className="text-[11.5px]">{c.id}</Mono></td>
                  <td className="px-3 py-2.5">
                    <div className="font-medium">{c.taxpayerName}</div>
                    <Mono className="text-[10.5px] text-muted-foreground">{c.gstin}</Mono>
                  </td>
                  <td className="px-3 py-2.5">
                    <span className="rounded bg-indigo-50 px-1.5 py-0.5 text-[10.5px] font-semibold uppercase text-indigo-700">{c.type.replace("_", " ")}</span>
                  </td>
                  <td className="px-3 py-2.5 text-right font-mono text-[12.5px]">{inr(c.amount)}</td>
                  <td className="px-3 py-2.5 text-muted-foreground">{c.taxPeriod}</td>
                  <td className="px-3 py-2.5"><StatusPill status={claimStatusLabel[c.status]} tone={claimStatusTone(c.status)} /></td>
                  <td className="px-3 py-2.5"><RiskChip band={c.riskBand} score={c.riskScore} /></td>
                  <td className="px-3 py-2.5">
                    <div className={"flex items-center gap-1 text-[11.5px] font-medium " + sla.tone}>
                      <Timer className="h-3 w-3" />{sla.label}
                    </div>
                  </td>
                  <td className="px-3 py-2.5 text-right">
                    <Link to="/claims/$id" params={{ id: c.id }} className="inline-flex items-center gap-0.5 text-[12px] font-medium text-indigo-600 hover:underline">
                      Open <ArrowUpRight className="h-3 w-3" />
                    </Link>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function Tile({ label, value, tone = "neutral" }: { label: string; value: string | number; tone?: "neutral" | "info" | "success" | "warning" }) {
  const color = {
    neutral: "from-slate-500/10",
    info: "from-indigo-500/15",
    success: "from-emerald-500/15",
    warning: "from-amber-500/15",
  }[tone];
  return (
    <div className="relative overflow-hidden rounded-xl border border-border/70 bg-card p-3.5">
      <div className={`pointer-events-none absolute inset-x-0 top-0 h-16 bg-gradient-to-b ${color} to-transparent`} />
      <div className="relative">
        <div className="text-[10.5px] font-medium uppercase tracking-wider text-muted-foreground">{label}</div>
        <div className="mt-1 text-[22px] font-semibold tracking-tight">{value}</div>
      </div>
    </div>
  );
}
