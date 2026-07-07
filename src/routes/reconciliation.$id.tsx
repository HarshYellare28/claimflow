import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useApp } from "@/store/app";
import { PageHeader, inr, inrFull, Field, Mono } from "@/components/shared/Primitives";
import { RiskChip, StatusPill, statusTone } from "@/components/shared/Chips";
import { entityByGstin } from "@/mock/entities";
import { invoices } from "@/mock/transactions";
import { Button } from "@/components/ui/button";
import { ArrowRight, Folder, Scale, Check, X } from "lucide-react";
import { SourcesCard } from "@/components/shared/SourcesCard";

export const Route = createFileRoute("/reconciliation/$id")({ component: TicketDetail });

function TicketDetail() {
  const { id } = Route.useParams();
  const navigate = useNavigate();
  const ticket = useApp((s) => s.tickets.find((t) => t.id === id));
  const updateTicket = useApp((s) => s.updateTicket);
  const addCase = useApp((s) => s.addCase);
  const addAudit = useApp((s) => s.addAudit);
  const uid = useApp((s) => s.currentUserId);

  if (!ticket) return <div className="p-6 text-sm text-muted-foreground">Ticket not found.</div>;
  const entity = entityByGstin(ticket.gstin);
  const inv = invoices.filter((i) => ticket.invoiceIds.includes(i.id));

  const createCase = () => {
    const newId = `CASE-2026-KA-AD-${Math.floor(1000 + Math.random() * 9000)}`;
    addCase({
      id: newId,
      title: `Investigation derived from ticket ${ticket.id}`,
      status: "OPEN",
      priority: ticket.riskBand === "critical" ? "P1" : "P2",
      alleged: ticket.summary.slice(0, 120),
      exposure: ticket.amount,
      jurisdiction: entity?.city ?? "Bengaluru South",
      lead: uid,
      createdOn: new Date().toISOString(),
      entities: [ticket.gstin],
      evidence: [
        {
          id: `EV-${Date.now()}`,
          type: "TICKET",
          refId: ticket.id,
          title: `Originating ticket ${ticket.id}`,
          addedOn: new Date().toISOString(),
          addedBy: uid,
          classification: "PRIMARY",
        },
      ],
      tasks: [],
      notes: [],
      noticeIds: [],
    });
    updateTicket(ticket.id, { caseId: newId, status: "ESCALATED" });
    navigate({ to: "/cases/$id", params: { id: newId } });
  };

  const resolve = () => {
    updateTicket(ticket.id, { status: "RESOLVED" });
    addAudit({ actor: uid, action: "TICKET_RESOLVED", target: ticket.id, targetType: "TICKET" });
  };

  return (
    <div>
      <PageHeader
        eyebrow={`Reconciliation · ${ticket.id}`}
        title={ticket.summary}
        subtitle={`${entity?.tradeName ?? ticket.gstin} · Period ${ticket.period}`}
        actions={
          <>
            <RiskChip band={ticket.riskBand} />
            <StatusPill status={ticket.status} tone={statusTone(ticket.status)} />
            {!ticket.caseId ? (
              <Button onClick={createCase} className="gap-1.5"><Folder className="h-3.5 w-3.5" />Escalate to case</Button>
            ) : (
              <Link to="/cases/$id" params={{ id: ticket.caseId }}>
                <Button variant="secondary" className="gap-1.5">View linked case <ArrowRight className="h-3.5 w-3.5" /></Button>
              </Link>
            )}
          </>
        }
      />

      <div className="grid grid-cols-1 gap-4 p-6 xl:grid-cols-3">
        <section className="xl:col-span-2 rounded-xl border border-border/70 bg-card">
          <div className="border-b border-border/70 px-4 py-3">
            <h3 className="text-[13.5px] font-semibold">Side-by-side reconciliation</h3>
            <p className="text-xs text-muted-foreground">GSTR-3B claim vs GSTR-2A source (auto-pulled from GSTN feed).</p>
          </div>
          <div className="grid grid-cols-2 divide-x divide-border/60">
            <div className="p-4">
              <div className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-indigo-700">As filed in 3B</div>
              <Field label="ITC Claimed">{inrFull(ticket.amount + 2_140_000)}</Field>
              <div className="mt-3"><Field label="Period">{ticket.period}</Field></div>
              <div className="mt-3"><Field label="Filed on">2026-05-22 (delayed 2d)</Field></div>
              <div className="mt-3"><Field label="Supporting suppliers"><Mono>14 GSTINs</Mono></Field></div>
            </div>
            <div className="p-4">
              <div className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-emerald-700">As per GSTR-2B (frozen 12th)</div>
              <Field label="ITC Available">{inrFull(2_140_000)}</Field>
              <div className="mt-3"><Field label="Auto-populated on">2026-05-14</Field></div>
              <div className="mt-3"><Field label="Suppliers matched"><Mono>9 of 14</Mono></Field></div>
              <div className="mt-3 rounded-md bg-rose-50 px-3 py-2 text-[12px] text-rose-700">
                Excess claim: <span className="font-mono">{inrFull(ticket.amount)}</span> unsupported by GSTR-2B.
              </div>
            </div>
          </div>

          {inv.length > 0 ? (
            <div className="border-t border-border/70 p-4">
              <div className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                Disputed invoices in this period
              </div>
              <table className="w-full text-[12.5px]">
                <thead className="text-left text-[11px] uppercase tracking-wider text-muted-foreground">
                  <tr>
                    <th className="py-1.5">Invoice</th>
                    <th className="py-1.5">Supplier</th>
                    <th className="py-1.5">Date</th>
                    <th className="py-1.5 text-right">Taxable</th>
                    <th className="py-1.5">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border/60">
                  {inv.map((i) => (
                    <tr key={i.id}>
                      <td className="py-2 font-mono text-[11.5px]">{i.invoiceNumber}</td>
                      <td className="py-2 font-mono text-[11.5px]">{i.supplierGstin}</td>
                      <td className="py-2">{i.invoiceDate}</td>
                      <td className="py-2 text-right font-mono">{inr(i.taxableValue)}</td>
                      <td className="py-2"><StatusPill status={i.status} tone={statusTone(i.status)} /></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : null}
        </section>

        <aside className="space-y-4">
          {entity ? (
            <div className="rounded-xl border border-border/70 bg-card p-4">
              <div className="mb-1 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">Subject entity</div>
              <Link to="/entities/$gstin" params={{ gstin: entity.gstin }} className="text-[14px] font-semibold hover:underline">
                {entity.tradeName}
              </Link>
              <div className="mt-0.5 font-mono text-[11px] text-muted-foreground">{entity.gstin}</div>
              <div className="mt-3 grid grid-cols-2 gap-3">
                <Field label="Status"><StatusPill status={entity.status} tone={statusTone(entity.status)} /></Field>
                <Field label="Risk"><RiskChip band={entity.riskBand} score={entity.riskScore} /></Field>
                <Field label="Turnover FY26"><Mono>{inr(entity.turnoverFY26)}</Mono></Field>
                <Field label="State">{entity.state}</Field>
              </div>
              <Link
                to="/entities/$gstin"
                params={{ gstin: entity.gstin }}
                className="mt-3 inline-flex items-center gap-1 text-[12px] font-medium text-indigo-600 hover:underline"
              >
                Open Entity 360 <ArrowRight className="h-3 w-3" />
              </Link>
            </div>
          ) : null}

          <div className="rounded-xl border border-border/70 bg-card p-4">
            <div className="mb-1 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">Resolution actions</div>
            <p className="mb-3 text-[12px] text-muted-foreground">
              Every action is logged in the audit trail with timestamp and officer ID.
            </p>
            <div className="grid grid-cols-1 gap-2">
              <Button onClick={resolve} variant="secondary" className="justify-start gap-2">
                <Check className="h-3.5 w-3.5 text-emerald-600" /> Mark resolved (within tolerance)
              </Button>
              <Button onClick={createCase} className="justify-start gap-2">
                <Folder className="h-3.5 w-3.5" /> Escalate to investigation case
              </Button>
              <Button variant="outline" className="justify-start gap-2">
                <Scale className="h-3.5 w-3.5" /> Draft ASMT-10 (taxpayer reply request)
              </Button>
              <Button variant="ghost" className="justify-start gap-2 text-rose-700">
                <X className="h-3.5 w-3.5" /> Reject ticket (false positive)
              </Button>
            </div>
          </div>
          <SourcesCard entityType="TICKET" entityId={ticket.id} gstin={ticket.gstin} />
        </aside>
      </div>
    </div>
  );
}
