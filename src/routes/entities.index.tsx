import { createFileRoute, Link } from "@tanstack/react-router";
import { entities } from "@/mock/entities";
import { PageHeader, inr } from "@/components/shared/Primitives";
import { RiskChip, StatusPill, statusTone } from "@/components/shared/Chips";
import { Search } from "lucide-react";
import { useState } from "react";

export const Route = createFileRoute("/entities/")({ component: EntityIndex });

function EntityIndex() {
  const [q, setQ] = useState("");
  const view = entities.filter(
    (e) =>
      !q ||
      e.gstin.toLowerCase().includes(q.toLowerCase()) ||
      e.tradeName.toLowerCase().includes(q.toLowerCase()) ||
      e.legalName.toLowerCase().includes(q.toLowerCase()),
  );
  return (
    <div>
      <PageHeader
        eyebrow="Entity Intelligence"
        title="Entity 360"
        subtitle="Search any GSTIN to open its consolidated profile: filings, ITC chain, related entities, risk decomposition and case history."
      />
      <div className="px-6 py-4">
        <div className="relative max-w-md">
          <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search GSTIN, legal name, trade name…"
            className="h-9 w-full rounded-md border border-input bg-background pl-8 pr-3 text-[13px] focus:outline-none focus:ring-2 focus:ring-indigo-600/40"
          />
        </div>
      </div>
      <div className="grid grid-cols-1 gap-3 px-6 pb-6 md:grid-cols-2 xl:grid-cols-3">
        {view.map((e) => (
          <Link
            key={e.gstin}
            to="/entities/$gstin"
            params={{ gstin: e.gstin }}
            className="group rounded-xl border border-border/70 bg-card p-4 transition-colors hover:border-indigo-300"
          >
            <div className="flex items-start justify-between">
              <div>
                <div className="text-[13.5px] font-semibold group-hover:text-indigo-700">{e.tradeName}</div>
                <div className="font-mono text-[11px] text-muted-foreground">{e.gstin}</div>
              </div>
              <RiskChip band={e.riskBand} score={e.riskScore} />
            </div>
            <div className="mt-2 text-[12px] text-muted-foreground">{e.legalName}</div>
            <div className="mt-3 flex items-center justify-between text-[11.5px]">
              <StatusPill status={e.status} tone={statusTone(e.status)} />
              <span className="text-muted-foreground">{e.city} · {e.state}</span>
            </div>
            <div className="mt-2 text-[11.5px] text-muted-foreground">
              Turnover FY26 <span className="font-mono text-foreground">{inr(e.turnoverFY26)}</span>
            </div>
          </Link>
        ))}
      </div>
    </div>
  );
}
