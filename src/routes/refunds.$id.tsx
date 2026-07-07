import { createFileRoute, Link } from "@tanstack/react-router";
import { useApp } from "@/store/app";
import { PageHeader, inr, inrFull, Field, Mono } from "@/components/shared/Primitives";
import { RiskChip, StatusPill, statusTone } from "@/components/shared/Chips";
import { entityByGstin } from "@/mock/entities";
import { Button } from "@/components/ui/button";
import { Check, X, ArrowRight } from "lucide-react";
import { toast } from "sonner";
import { SourcesCard } from "@/components/shared/SourcesCard";

export const Route = createFileRoute("/refunds/$id")({ component: RefundDetail });

function RefundDetail() {
  const { id } = Route.useParams();
  const refund = useApp((s) => s.refunds.find((r) => r.id === id));
  const updateRefund = useApp((s) => s.updateRefund);
  const addAudit = useApp((s) => s.addAudit);
  const uid = useApp((s) => s.currentUserId);
  if (!refund) return <div className="p-6 text-sm text-muted-foreground">Refund not found.</div>;
  const e = entityByGstin(refund.gstin);

  const toggleChecklistItem = (itemId: string) => {
    const latest = useApp.getState().refunds.find((r) => r.id === refund.id);
    const item = latest?.checklist.find((c) => c.id === itemId);
    if (!latest || !item) return;
    updateRefund(refund.id, {
      checklist: latest.checklist.map((c) => (c.id === itemId ? { ...c, done: !c.done } : c)),
    });
    if (!item.done) {
      addAudit({ actor: uid, action: "REFUND_CHECK_CLEARED", target: refund.id, targetType: "REFUND", meta: item.label });
    }
  };

  const sanction = () => {
    const pending = refund.checklist.filter((c) => !c.done);
    if (pending.length > 0) {
      toast.error("RFD-06 sanction blocked", {
        description: `${pending.length} verification item(s) pending: ${pending.map((c) => c.label).join("; ")}`,
      });
      return;
    }
    updateRefund(refund.id, { status: "SANCTIONED" });
    addAudit({ actor: uid, action: "REFUND_SANCTIONED_RFD06", target: refund.id, targetType: "REFUND", meta: inrFull(refund.amount) });
    toast.success("Refund sanctioned — RFD-06 order recorded");
  };
  const withhold = () => {
    const reason = prompt("Reasons for withholding (recorded on RFD-07 Part B — required):");
    if (!reason?.trim()) return;
    updateRefund(refund.id, { status: "WITHHELD" });
    addAudit({ actor: uid, action: "REFUND_WITHHELD_RFD07B", target: refund.id, targetType: "REFUND", meta: reason.trim() });
    toast.warning("Refund withheld — RFD-07 Part B order recorded");
  };

  return (
    <div>
      <PageHeader
        eyebrow={`Refund Scrutiny · ${refund.id}`}
        title={`${refund.type.replace("_", " ")} — ${inrFull(refund.amount)}`}
        subtitle={`${e?.tradeName ?? refund.gstin} · Period ${refund.period}`}
        actions={
          <>
            <RiskChip band={refund.riskBand} />
            <StatusPill status={refund.status} tone={statusTone(refund.status)} />
            <Button onClick={sanction} className="gap-1.5 bg-emerald-600 hover:bg-emerald-700"><Check className="h-3.5 w-3.5" />Sanction (RFD-06)</Button>
            <Button onClick={withhold} variant="outline" className="gap-1.5 border-rose-200 text-rose-700 hover:bg-rose-50"><X className="h-3.5 w-3.5" />Withhold (RFD-07B)</Button>
          </>
        }
      />

      <div className="grid grid-cols-1 gap-4 p-6 xl:grid-cols-3">
        <section className="xl:col-span-2 rounded-xl border border-border/70 bg-card">
          <div className="border-b border-border/70 px-4 py-3">
            <h3 className="text-[13.5px] font-semibold">Verification checklist</h3>
            <p className="text-xs text-muted-foreground">All items must be cleared before RFD-06 sanction — enforced. Withholding requires recorded reasons (RFD-07 Part B).</p>
          </div>
          <ul className="divide-y divide-border/60">
            {refund.checklist.map((c) => (
              <li key={c.id}>
                <button
                  onClick={() => toggleChecklistItem(c.id)}
                  className="flex w-full items-center justify-between px-4 py-2.5 text-left text-[13px] hover:bg-accent/40"
                  title={c.done ? "Click to reopen" : "Click to mark verified"}
                >
                  <span className="flex items-center gap-2">
                    <span
                      className={
                        "grid h-4 w-4 place-items-center rounded-full border " +
                        (c.done ? "border-emerald-600 bg-emerald-600 text-white" : "border-muted-foreground/40")
                      }
                    >
                      {c.done ? <Check className="h-2.5 w-2.5" /> : null}
                    </span>
                    {c.label}
                  </span>
                  <span className={c.done ? "text-emerald-700" : "text-amber-700"}>
                    {c.done ? "Cleared" : "Pending"}
                  </span>
                </button>
              </li>
            ))}
          </ul>

          {refund.shippingBills?.length ? (
            <div className="border-t border-border/70 px-4 py-3">
              <div className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">Shipping bills (ICEGATE)</div>
              <div className="mt-2 flex flex-wrap gap-2">
                {refund.shippingBills.map((sb) => (
                  <span key={sb} className="rounded-md border border-border/70 bg-secondary px-2 py-0.5 font-mono text-[11.5px]">{sb}</span>
                ))}
              </div>
            </div>
          ) : null}
        </section>

        <aside className="space-y-4">
          {e ? (
            <div className="rounded-xl border border-border/70 bg-card p-4">
              <div className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">Claimant</div>
              <Link to="/entities/$gstin" params={{ gstin: e.gstin }} className="mt-0.5 block text-[14px] font-semibold hover:underline">
                {e.tradeName}
              </Link>
              <div className="font-mono text-[11px] text-muted-foreground">{e.gstin}</div>
              <div className="mt-3 grid grid-cols-2 gap-3">
                <Field label="Status"><StatusPill status={e.status} tone={statusTone(e.status)} /></Field>
                <Field label="Risk"><RiskChip band={e.riskBand} score={e.riskScore} /></Field>
                <Field label="Turnover FY26"><Mono>{inr(e.turnoverFY26)}</Mono></Field>
                <Field label="State">{e.state}</Field>
              </div>
              <Link
                to="/entities/$gstin"
                params={{ gstin: e.gstin }}
                className="mt-3 inline-flex items-center gap-1 text-[12px] font-medium text-indigo-600 hover:underline"
              >
                Open Entity 360 <ArrowRight className="h-3 w-3" />
              </Link>
            </div>
          ) : null}

          <div className="rounded-xl border border-border/70 bg-card p-4 text-[12px] text-muted-foreground">
            <div className="mb-1 text-[11px] font-semibold uppercase tracking-wider text-foreground">Time-bound</div>
            Statutory window: <Mono>60 days from RFD-01 filing</Mono>. Beyond this, interest accrues to the taxpayer at 6% p.a.
          </div>
          <SourcesCard entityType="REFUND" entityId={refund.id} gstin={refund.gstin} />
        </aside>
      </div>
    </div>
  );
}
