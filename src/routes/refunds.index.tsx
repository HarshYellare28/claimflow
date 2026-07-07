import { createFileRoute, Link } from "@tanstack/react-router";
import { useApp } from "@/store/app";
import { PageHeader, inr } from "@/components/shared/Primitives";
import { RiskChip, StatusPill, statusTone } from "@/components/shared/Chips";
import { entityByGstin } from "@/mock/entities";

export const Route = createFileRoute("/refunds/")({ component: RefundList });

function RefundList() {
  const refunds = useApp((s) => s.refunds);
  return (
    <div>
      <PageHeader
        eyebrow="Verification Queue"
        title="Refund Scrutiny Lane"
        subtitle="IGST export, inverted-duty and excess-balance claims. Time-bound — sanction or withhold within statutory window."
      />
      <div className="grid grid-cols-1 gap-3 p-6 lg:grid-cols-2">
        {refunds.map((r) => {
          const e = entityByGstin(r.gstin);
          const done = r.checklist.filter((c) => c.done).length;
          return (
            <Link
              key={r.id}
              to="/refunds/$id"
              params={{ id: r.id }}
              className="group rounded-xl border border-border/70 bg-card p-4 transition-colors hover:border-indigo-300"
            >
              <div className="flex items-center justify-between">
                <div className="font-mono text-[11.5px] text-muted-foreground">{r.id}</div>
                <div className="flex items-center gap-2">
                  <RiskChip band={r.riskBand} />
                  <StatusPill status={r.status} tone={statusTone(r.status)} />
                </div>
              </div>
              <div className="mt-1 text-[14px] font-semibold tracking-tight group-hover:text-indigo-700">
                {r.type.replace("_", " ")} — {inr(r.amount)}
              </div>
              <div className="mt-0.5 text-[12.5px] text-muted-foreground">
                {e?.tradeName ?? "—"} · <span className="font-mono">{r.gstin}</span>
              </div>
              <div className="mt-3 flex items-center justify-between text-[12px] text-muted-foreground">
                <span>Filed {r.filedOn}</span>
                <span>
                  Checklist <span className="font-mono text-foreground">{done}/{r.checklist.length}</span>
                </span>
              </div>
              <div className="mt-2 h-1 overflow-hidden rounded-full bg-secondary">
                <div className="h-full bg-indigo-500" style={{ width: `${(done / r.checklist.length) * 100}%` }} />
              </div>
            </Link>
          );
        })}
      </div>
    </div>
  );
}
