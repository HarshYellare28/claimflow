import { createFileRoute, Link } from "@tanstack/react-router";
import { useApp } from "@/store/app";
import { PageHeader, inr } from "@/components/shared/Primitives";
import { StatusPill, statusTone } from "@/components/shared/Chips";

export const Route = createFileRoute("/cases/")({ component: CaseList });

function CaseList() {
  const cases = useApp((s) => s.cases);
  return (
    <div>
      <PageHeader
        eyebrow="Investigations"
        title="Cases"
        subtitle="Active investigation files. Each case bundles entities, evidence, tasks, notes and audit trail."
      />
      <div className="grid grid-cols-1 gap-3 p-6 lg:grid-cols-2">
        {cases.map((c) => (
          <Link key={c.id} to="/cases/$id" params={{ id: c.id }}
            className="rounded-xl border border-border/70 bg-card p-4 hover:border-indigo-300">
            <div className="flex items-center justify-between">
              <span className="font-mono text-[11px] text-muted-foreground">{c.id}</span>
              <div className="flex items-center gap-2">
                <span className="rounded bg-rose-50 px-1.5 py-0.5 text-[10.5px] font-semibold text-rose-700 ring-1 ring-rose-200">
                  {c.priority}
                </span>
                <StatusPill status={c.status} tone={statusTone(c.status)} />
              </div>
            </div>
            <div className="mt-1.5 text-[14px] font-semibold">{c.title}</div>
            <div className="mt-0.5 text-[12px] text-muted-foreground">{c.alleged}</div>
            <div className="mt-3 flex items-center justify-between text-[12px] text-muted-foreground">
              <span>{c.entities.length} entities · {c.evidence.length} evidence</span>
              <span className="font-mono text-foreground">{inr(c.exposure)}</span>
            </div>
          </Link>
        ))}
      </div>
    </div>
  );
}
