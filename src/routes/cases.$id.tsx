import { createFileRoute, Link } from "@tanstack/react-router";
import { useApp } from "@/store/app";
import { PageHeader, inr, Mono, Field } from "@/components/shared/Primitives";
import { RiskChip, StatusPill, statusTone } from "@/components/shared/Chips";
import { entityByGstin } from "@/mock/entities";
import { users } from "@/mock/users";
import { Button } from "@/components/ui/button";
import { Plus } from "lucide-react";
import { useState, useMemo } from "react";
import type { AuditEntry } from "@/lib/types";
import { SourcesCard } from "@/components/shared/SourcesCard";

export const Route = createFileRoute("/cases/$id")({ component: CaseDetail });

const TABS = ["Brief", "Entities", "Evidence", "Tasks", "Notes", "Audit"] as const;

function CaseDetail() {
  const { id } = Route.useParams();
  const c = useApp((s) => s.cases.find((x) => x.id === id));
  const allAudit = useApp((s) => s.audit);
  const audit = useMemo<AuditEntry[]>(() => allAudit.filter((a) => a.target === id), [allAudit, id]);
  const addNote = useApp((s) => s.addCaseNote);
  const uid = useApp((s) => s.currentUserId);
  const [tab, setTab] = useState<(typeof TABS)[number]>("Brief");
  const [note, setNote] = useState("");

  if (!c) return <div className="p-6 text-sm text-muted-foreground">Case not found.</div>;
  const lead = users.find((u) => u.id === c.lead);

  return (
    <div>
      <PageHeader
        eyebrow={`Case · ${c.id}`}
        title={c.title}
        subtitle={`${c.alleged} · Lead: ${lead?.name ?? c.lead}`}
        actions={
          <>
            <span className="rounded bg-rose-50 px-1.5 py-0.5 text-[10.5px] font-semibold text-rose-700 ring-1 ring-rose-200">{c.priority}</span>
            <StatusPill status={c.status} tone={statusTone(c.status)} />
          </>
        }
      />

      <div className="flex items-center gap-1 border-b border-border/70 px-6 text-[13px]">
        {TABS.map((t) => (
          <button key={t} onClick={() => setTab(t)}
            className={"border-b-2 px-3 py-2 -mb-px " +
              (tab === t ? "border-indigo-600 font-medium" : "border-transparent text-muted-foreground hover:text-foreground")}>
            {t}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-1 gap-4 p-6 xl:grid-cols-3">
        <section className="xl:col-span-2 rounded-xl border border-border/70 bg-card p-4">
          {tab === "Brief" && (
            <div className="space-y-4 text-[13px]">
              <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
                <Field label="Exposure"><Mono>{inr(c.exposure)}</Mono></Field>
                <Field label="Jurisdiction">{c.jurisdiction}</Field>
                <Field label="Created">{c.createdOn.slice(0, 10)}</Field>
                <Field label="Entities"><Mono>{c.entities.length}</Mono></Field>
              </div>
              <div>
                <div className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">Allegation</div>
                <p className="mt-1">{c.alleged}</p>
              </div>
            </div>
          )}
          {tab === "Entities" && (
            <ul className="divide-y divide-border/60 text-[13px]">
              {c.entities.map((g) => {
                const e = entityByGstin(g);
                return (
                  <li key={g} className="flex items-center justify-between py-2.5">
                    <Link to="/entities/$gstin" params={{ gstin: g }} className="hover:underline">
                      <div className="font-semibold">{e?.tradeName ?? g}</div>
                      <div className="font-mono text-[11px] text-muted-foreground">{g}</div>
                    </Link>
                    {e ? <RiskChip band={e.riskBand} score={e.riskScore} /> : null}
                  </li>
                );
              })}
            </ul>
          )}
          {tab === "Evidence" && (
            <ul className="divide-y divide-border/60 text-[13px]">
              {c.evidence.map((ev) => (
                <li key={ev.id} className="py-2.5">
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-[11px] text-muted-foreground">{ev.refId}</span>
                    <StatusPill status={ev.classification} tone={ev.classification === "PRIMARY" ? "danger" : "info"} />
                  </div>
                  <div className="mt-0.5 font-medium">{ev.title}</div>
                  <div className="text-[11.5px] text-muted-foreground">Added {ev.addedOn.slice(0, 10)} by {ev.addedBy}</div>
                </li>
              ))}
            </ul>
          )}
          {tab === "Tasks" && (
            <ul className="divide-y divide-border/60 text-[13px]">
              {c.tasks.map((t) => (
                <li key={t.id} className="flex items-center justify-between py-2.5">
                  <div>
                    <div className="font-medium">{t.title}</div>
                    <div className="text-[11.5px] text-muted-foreground">Due {t.dueOn} · Assignee {t.assignee}</div>
                  </div>
                  <StatusPill status={t.status} tone={statusTone(t.status)} />
                </li>
              ))}
            </ul>
          )}
          {tab === "Notes" && (
            <div className="space-y-3">
              <div className="flex gap-2">
                <input value={note} onChange={(e) => setNote(e.target.value)} placeholder="Add a case note…"
                  className="h-9 flex-1 rounded-md border border-input bg-background px-3 text-[13px] focus:outline-none focus:ring-2 focus:ring-indigo-600/40" />
                <Button onClick={() => {
                  if (!note.trim()) return;
                  addNote(c.id, { id: `N-${Date.now()}`, author: uid, createdOn: new Date().toISOString(), body: note });
                  setNote("");
                }} className="gap-1.5"><Plus className="h-3.5 w-3.5" />Add</Button>
              </div>
              <ul className="divide-y divide-border/60 text-[13px]">
                {c.notes.map((n) => (
                  <li key={n.id} className="py-2.5">
                    <div className="text-[11.5px] text-muted-foreground">{users.find((u) => u.id === n.author)?.name ?? n.author} · {n.createdOn.slice(0, 16).replace("T", " ")}</div>
                    <p className="mt-0.5">{n.body}</p>
                  </li>
                ))}
              </ul>
            </div>
          )}
          {tab === "Audit" && (
            <ul className="divide-y divide-border/60 text-[12.5px]">
              {audit.map((a) => (
                <li key={a.id} className="flex items-start justify-between py-2">
                  <div>
                    <div className="font-medium">{a.action.replace(/_/g, " ")}</div>
                    {a.meta ? <div className="text-[11.5px] text-muted-foreground">{a.meta}</div> : null}
                  </div>
                  <div className="text-right text-[11px] text-muted-foreground">
                    <div>{a.timestamp.slice(0, 16).replace("T", " ")}</div>
                    <div className="font-mono">{a.actor}</div>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>

        <aside className="space-y-4">
          <div className="rounded-xl border border-border/70 bg-card p-4">
            <div className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">Case stats</div>
            <div className="mt-2 grid grid-cols-2 gap-3 text-[12.5px]">
              <Field label="Evidence"><Mono>{c.evidence.length}</Mono></Field>
              <Field label="Tasks"><Mono>{c.tasks.length}</Mono></Field>
              <Field label="Notes"><Mono>{c.notes.length}</Mono></Field>
              <Field label="Entities"><Mono>{c.entities.length}</Mono></Field>
            </div>
          </div>
          <SourcesCard entityType="CASE" entityId={c.id} gstin={c.entities[0]} />
        </aside>
      </div>
    </div>
  );
}
