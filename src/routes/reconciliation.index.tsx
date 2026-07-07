import { createFileRoute, Link } from "@tanstack/react-router";
import { useApp } from "@/store/app";
import { PageHeader, inr } from "@/components/shared/Primitives";
import { RiskChip, StatusPill, statusTone } from "@/components/shared/Chips";
import { entityByGstin } from "@/mock/entities";
import { useState } from "react";

const MISMATCH_LABELS: Record<string, string> = {
  ITC_2B_VS_3B: "2B↔3B · DRC-01C",
  OUTWARD_GSTR1_VS_3B: "1↔3B · DRC-01B",
  EWB_VS_INVOICE: "EWB↔Invoice",
  TURNOVER_VS_FILING: "Turnover↔Filing",
};

// CBIC SOP 02/2022 scrutiny stage derived from ticket status
const STAGE: Record<string, { label: string; tone: string }> = {
  OPEN: { label: "Pre-scrutiny", tone: "bg-slate-100 text-slate-700 border-slate-200" },
  IN_REVIEW: { label: "ASMT-10 draft", tone: "bg-sky-50 text-sky-700 border-sky-200" },
  ESCALATED: { label: "ASMT-10 issued", tone: "bg-amber-50 text-amber-700 border-amber-200" },
  NOTICE_ISSUED: { label: "DRC-01 issued", tone: "bg-rose-50 text-rose-700 border-rose-200" },
  RESOLVED: { label: "ASMT-12 closed", tone: "bg-emerald-50 text-emerald-700 border-emerald-200" },
};

export const Route = createFileRoute("/reconciliation/")({ component: ReconciliationList });

function ReconciliationList() {
  const tickets = useApp((s) => s.tickets);
  const [filter, setFilter] = useState<string>("ALL");
  const view = tickets.filter((t) => filter === "ALL" || t.status === filter);

  return (
    <div>
      <PageHeader
        eyebrow="Verification Queue"
        title="Reconciliation Workbench"
        subtitle="GSTR-2A · GSTR-2B · GSTR-3B mismatch tickets. Triage in order of risk × age. Bulk-select to escalate or close."
      />

      <div className="flex items-center gap-2 border-b border-border/70 bg-secondary/30 px-6 py-2.5 text-[12.5px]">
        {["ALL", "OPEN", "IN_REVIEW", "ESCALATED", "NOTICE_ISSUED", "RESOLVED"].map((f) => (
          <button
            key={f}
            onClick={() => setFilter(f)}
            className={
              "rounded-md px-2.5 py-1 transition-colors " +
              (filter === f ? "bg-indigo-600 text-white" : "text-muted-foreground hover:bg-accent hover:text-foreground")
            }
          >
            {f === "ALL" ? "All" : f.replace(/_/g, " ")}
            <span className="ml-1.5 font-mono text-[10.5px] opacity-70">
              {f === "ALL" ? tickets.length : tickets.filter((t) => t.status === f).length}
            </span>
          </button>
        ))}
      </div>

      <div className="overflow-hidden border-b border-border/70">
        <table className="w-full text-[13px]">
          <thead className="bg-secondary/40 text-[11px] uppercase tracking-wider text-muted-foreground">
            <tr>
              <th className="px-6 py-2 text-left">Ticket</th>
              <th className="px-3 py-2 text-left">GSTIN / Entity</th>
              <th className="px-3 py-2 text-left">Type</th>
              <th className="px-3 py-2 text-right">Amount</th>
              <th className="px-3 py-2 text-left">Risk</th>
              <th className="px-3 py-2 text-left">CBIC stage</th>
              <th className="px-3 py-2 text-left">Status</th>
              <th className="px-3 py-2 text-left">Age</th>
              <th className="px-3 py-2 text-left">Due</th>
              <th className="px-6 py-2" />
            </tr>
          </thead>
          <tbody className="divide-y divide-border/60">
            {view.map((t) => {
              const e = entityByGstin(t.gstin);
              const ageDays = Math.round((Date.now() - +new Date(t.createdOn)) / 86400_000);
              const dueDays = Math.round((+new Date(t.dueOn) - Date.now()) / 86400_000);
              const stage = STAGE[t.status] ?? STAGE.OPEN;
              const dueTone =
                dueDays < 0 ? "text-rose-700 font-medium"
                : dueDays <= 2 ? "text-amber-700 font-medium"
                : "text-muted-foreground";
              return (
                <tr key={t.id} className="hover:bg-accent/40">
                  <td className="px-6 py-2.5 align-top">
                    <div className="font-mono text-[12px]">{t.id}</div>
                    <div className="mt-0.5 line-clamp-2 max-w-md text-[12px] text-muted-foreground">{t.summary}</div>
                  </td>
                  <td className="px-3 py-2.5 align-top">
                    <div className="text-[12.5px] font-medium">{e?.tradeName ?? "—"}</div>
                    <div className="font-mono text-[10.5px] text-muted-foreground">{t.gstin}</div>
                  </td>
                  <td className="px-3 py-2.5 align-top text-[12px]">{MISMATCH_LABELS[t.mismatchType]}</td>
                  <td className="px-3 py-2.5 text-right align-top font-mono text-[12.5px]">{inr(t.amount)}</td>
                  <td className="px-3 py-2.5 align-top"><RiskChip band={t.riskBand} /></td>
                  <td className="px-3 py-2.5 align-top">
                    <span className={"inline-flex items-center rounded border px-1.5 py-0.5 text-[10.5px] font-medium " + stage.tone}>
                      {stage.label}
                    </span>
                  </td>
                  <td className="px-3 py-2.5 align-top"><StatusPill status={t.status} tone={statusTone(t.status)} /></td>
                  <td className="px-3 py-2.5 align-top text-[12px] text-muted-foreground">{ageDays}d</td>
                  <td className={"px-3 py-2.5 align-top text-[12px] " + dueTone}>
                    {dueDays < 0 ? `${Math.abs(dueDays)}d overdue` : `${dueDays}d left`}
                  </td>
                  <td className="px-6 py-2.5 text-right align-top">
                    <Link
                      to="/reconciliation/$id"
                      params={{ id: t.id }}
                      className="text-[12.5px] font-medium text-indigo-600 hover:underline"
                    >
                      Open →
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
