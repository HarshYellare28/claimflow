import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useMemo, useRef, useState } from "react";
import { claimById, claimStatusLabel, claimStatusTone } from "@/mock/claims";
import type { ClaimDocument, ClaimRuleResult, RuleStatus } from "@/mock/claims";
import { PageHeader, Mono, inrFull, Field } from "@/components/shared/Primitives";
import { RiskChip, StatusPill } from "@/components/shared/Chips";
import { Button } from "@/components/ui/button";
import { users } from "@/mock/users";
import {
  FileText, FileSpreadsheet, Landmark, FileCheck2, FileImage,
  ZoomIn, ZoomOut, RotateCw, Download as DLIcon, Eye, EyeOff,
  Check, X, AlertTriangle, Loader2, Play, ShieldCheck, MessageSquare,
  ArrowLeft, ChevronRight, Sparkles,
} from "lucide-react";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/claims/$id")({ component: ClaimDetail });

const docIcon = (t: ClaimDocument["type"]) => {
  switch (t) {
    case "INVOICE": return FileText;
    case "GSTR3B":
    case "GSTR1": return FileSpreadsheet;
    case "BANK_STMT": return Landmark;
    case "SHIPPING_BILL":
    case "BRC": return FileCheck2;
    default: return FileImage;
  }
};

function ClaimDetail() {
  const { id } = Route.useParams();
  const initial = claimById(id);
  const [activeDocId, setActiveDocId] = useState(initial?.documents[0]?.id ?? "");
  const [zoom, setZoom] = useState(100);
  const [rotate, setRotate] = useState(0);
  const [showOCR, setShowOCR] = useState(true);
  const [rules, setRules] = useState<ClaimRuleResult[]>(
    initial ? initial.rules.map((r) => ({ ...r, status: "PENDING" as RuleStatus })) : [],
  );
  const [running, setRunning] = useState(false);
  const [decisionOpen, setDecisionOpen] = useState<null | "approve" | "reject" | "clarify" | "escalate">(null);

  // Run engine on mount with staggered timing for the "AI is working" effect
  useEffect(() => {
    if (!initial) return;
    setRunning(true);
    let cancelled = false;
    (async () => {
      for (let i = 0; i < initial.rules.length; i++) {
        if (cancelled) return;
        await new Promise((r) => setTimeout(r, 220 + Math.random() * 180));
        setRules((prev) => prev.map((r, idx) => idx === i ? { ...r, status: "RUNNING" } : r));
        await new Promise((r) => setTimeout(r, 320 + Math.random() * 220));
        setRules((prev) => prev.map((r, idx) => idx === i ? { ...r, status: initial.rules[i].status } : r));
      }
      if (!cancelled) setRunning(false);
    })();
    return () => { cancelled = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  const summary = useMemo(() => {
    const passed = rules.filter((r) => r.status === "PASS" || r.overridden).length;
    const failed = rules.filter((r) => r.status === "FAIL" && !r.overridden).length;
    const warned = rules.filter((r) => r.status === "WARN" && !r.overridden).length;
    const done = rules.filter((r) => r.status !== "PENDING" && r.status !== "RUNNING").length;
    return { passed, failed, warned, done, total: rules.length };
  }, [rules]);

  if (!initial) return <div className="p-6 text-sm text-muted-foreground">Claim not found. <Link to="/claims" className="text-indigo-600 hover:underline">Back to claims</Link></div>;

  const c = initial;
  const activeDoc = c.documents.find((d) => d.id === activeDocId) ?? c.documents[0];
  const assignee = users.find((u) => u.id === c.assignee);

  const overrideRule = (ruleId: string) => {
    const reason = prompt("Override reason (required):");
    if (!reason?.trim()) return;
    setRules((prev) => prev.map((r) => r.ruleId === ruleId ? { ...r, overridden: true, overrideReason: reason } : r));
  };

  return (
    <div>
      <div className="flex items-center gap-2 border-b border-border/70 px-6 py-3">
        <Link to="/claims" className="inline-flex items-center gap-1 text-[12px] text-muted-foreground hover:text-foreground">
          <ArrowLeft className="h-3.5 w-3.5" /> Claims
        </Link>
        <ChevronRight className="h-3 w-3 text-muted-foreground" />
        <Mono className="text-[11.5px]">{c.id}</Mono>
        <span className="ml-auto inline-flex items-center gap-2">
          <StatusPill status={claimStatusLabel[c.status]} tone={claimStatusTone(c.status)} />
          <RiskChip band={c.riskBand} score={c.riskScore} />
        </span>
      </div>

      <PageHeader
        eyebrow={`${c.type.replace("_", " ")} CLAIM · ${c.taxpayerName}`}
        title={inrFull(c.amount)}
        subtitle={`GSTIN ${c.gstin} · Period ${c.taxPeriod} · Assigned to ${assignee?.name ?? c.assignee}`}
      />

      <div className="grid grid-cols-12 gap-4 px-6 py-4">
        {/* LEFT — claim info */}
        <aside className="col-span-12 space-y-3 xl:col-span-3">
          <Card title="Taxpayer">
            <div className="space-y-2 text-[12.5px]">
              <Field label="Legal name">{c.taxpayerName}</Field>
              <Field label="GSTIN"><Mono>{c.gstin}</Mono></Field>
              <Field label="Address">{c.address}</Field>
              <Field label="Business type">{c.businessType}</Field>
              <div className="flex items-center justify-between pt-1">
                <span className="text-[10.5px] uppercase tracking-wider text-muted-foreground">Compliance score</span>
                <span className={cn("font-mono text-[12px] font-semibold", c.complianceScore >= 80 ? "text-emerald-700" : c.complianceScore >= 60 ? "text-amber-700" : "text-rose-700")}>{c.complianceScore}/100</span>
              </div>
            </div>
          </Card>

          <Card title={`Documents (${c.documents.length})`}>
            <ul className="-mx-1 space-y-0.5">
              {c.documents.map((d) => {
                const Icon = docIcon(d.type);
                const active = d.id === activeDocId;
                return (
                  <li key={d.id}>
                    <button onClick={() => setActiveDocId(d.id)} className={cn("flex w-full items-start gap-2 rounded-md px-2 py-1.5 text-left text-[12px] hover:bg-accent/60", active && "bg-indigo-50 text-indigo-900")}>
                      <Icon className="mt-0.5 h-3.5 w-3.5 shrink-0 text-indigo-600" />
                      <div className="min-w-0 flex-1">
                        <div className="truncate font-medium">{d.fileName}</div>
                        <div className="font-mono text-[10px] text-muted-foreground">{(d.fileSize / 1024).toFixed(0)} KB · {d.pages}p · OCR {d.ocrConfidence}%</div>
                      </div>
                    </button>
                  </li>
                );
              })}
            </ul>
          </Card>

          <Card title="Activity timeline">
            <ul className="relative ml-1.5 space-y-3 border-l border-border/70 pl-3 text-[11.5px]">
              {c.timeline.map((t) => (
                <li key={t.id} className="relative">
                  <span className="absolute -left-[15px] top-1 h-2 w-2 rounded-full bg-indigo-500 ring-2 ring-background" />
                  <div className="font-medium text-foreground">{t.action}</div>
                  {t.detail ? <div className="text-muted-foreground">{t.detail}</div> : null}
                  <div className="font-mono text-[10px] text-muted-foreground/80">{t.ts.slice(0, 16).replace("T", " ")} · {t.actor}</div>
                </li>
              ))}
            </ul>
          </Card>
        </aside>

        {/* CENTER — Document preview */}
        <section className="col-span-12 xl:col-span-6">
          <div className="overflow-hidden rounded-xl border border-border/70 bg-card">
            <div className="flex flex-wrap items-center gap-1.5 border-b border-border/70 bg-muted/40 px-3 py-2 text-[11.5px]">
              <span className="mr-2 font-medium">{activeDoc.fileName}</span>
              <span className="rounded bg-emerald-50 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-700">OCR {activeDoc.ocrConfidence}%</span>
              <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-semibold text-slate-700">Quality {activeDoc.qualityScore}</span>
              <div className="ml-auto flex items-center gap-1">
                <IconBtn onClick={() => setZoom(Math.max(50, zoom - 25))}><ZoomOut className="h-3.5 w-3.5" /></IconBtn>
                <span className="w-10 text-center font-mono text-[10.5px]">{zoom}%</span>
                <IconBtn onClick={() => setZoom(Math.min(200, zoom + 25))}><ZoomIn className="h-3.5 w-3.5" /></IconBtn>
                <IconBtn onClick={() => setRotate((rotate + 90) % 360)}><RotateCw className="h-3.5 w-3.5" /></IconBtn>
                <IconBtn onClick={() => setShowOCR(!showOCR)} active={showOCR} title="Toggle OCR overlay">
                  {showOCR ? <Eye className="h-3.5 w-3.5" /> : <EyeOff className="h-3.5 w-3.5" />}
                </IconBtn>
                <IconBtn><DLIcon className="h-3.5 w-3.5" /></IconBtn>
              </div>
            </div>
            <div className="relative grid place-items-center overflow-auto bg-[radial-gradient(circle_at_center,rgba(0,0,0,0.04)_1px,transparent_1px)] [background-size:14px_14px]" style={{ minHeight: 420, maxHeight: 540 }}>
              <DocumentPreview doc={activeDoc} zoom={zoom} rotate={rotate} />
            </div>

            <div className="border-t border-border/70 p-3">
              <div className="mb-2 flex items-center gap-2">
                <Sparkles className="h-3.5 w-3.5 text-indigo-600" />
                <h4 className="text-[12px] font-semibold">Extracted fields</h4>
                <span className="text-[10.5px] text-muted-foreground">AI extraction · {activeDoc.extracted.length} fields</span>
              </div>
              <div className="overflow-hidden rounded-md border border-border/70">
                <table className="w-full text-[11.5px]">
                  <thead className="bg-muted/50 text-[10px] uppercase tracking-wider text-muted-foreground">
                    <tr>
                      <th className="px-2 py-1.5 text-left">Field</th>
                      <th className="px-2 py-1.5 text-left">Value</th>
                      <th className="px-2 py-1.5 text-right">Conf.</th>
                      <th className="px-2 py-1.5 text-center">Verified</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border/60">
                    {activeDoc.extracted.map((f) => (
                      <tr key={f.key}>
                        <td className="px-2 py-1.5 font-medium">{f.key}</td>
                        <td className="px-2 py-1.5 font-mono">{f.value}</td>
                        <td className={cn("px-2 py-1.5 text-right font-mono", f.confidence >= 90 ? "text-emerald-700" : f.confidence >= 70 ? "text-amber-700" : "text-rose-700")}>{f.confidence}%</td>
                        <td className="px-2 py-1.5 text-center">{f.verified ? <Check className="mx-auto h-3 w-3 text-emerald-600" /> : <AlertTriangle className="mx-auto h-3 w-3 text-amber-600" />}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              {activeDoc.flags.length > 0 && (
                <div className="mt-2 rounded-md bg-amber-50 px-2 py-1.5 text-[11px] text-amber-800 ring-1 ring-amber-200">
                  ⚠ {activeDoc.flags.join(" · ")}
                </div>
              )}
            </div>
          </div>
        </section>

        {/* RIGHT — AI Verification Checklist */}
        <aside className="col-span-12 xl:col-span-3">
          <div className="rounded-xl border border-border/70 bg-card">
            <div className="border-b border-border/70 p-3">
              <div className="flex items-center justify-between">
                <div>
                  <div className="flex items-center gap-1.5">
                    <ShieldCheck className="h-3.5 w-3.5 text-indigo-600" />
                    <h3 className="text-[13px] font-semibold">AI Verification</h3>
                    {running && <Loader2 className="h-3 w-3 animate-spin text-indigo-600" />}
                  </div>
                  <p className="text-[11px] text-muted-foreground">{running ? "Rule engine running…" : "Engine completed"}</p>
                </div>
                <RiskGauge score={c.riskScore} />
              </div>
              <div className="mt-3 flex items-center gap-2 text-[11px]">
                <Stat label="Passed" value={summary.passed} tone="success" />
                <Stat label="Failed" value={summary.failed} tone="danger" />
                <Stat label="Warn" value={summary.warned} tone="warning" />
              </div>
              <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-muted">
                <div className="h-full bg-indigo-600 transition-all" style={{ width: `${(summary.done / summary.total) * 100}%` }} />
              </div>
            </div>
            <div className="max-h-[640px] overflow-auto">
              <RulesAccordion rules={rules} onOverride={overrideRule} />
            </div>
          </div>

          <div className="mt-3 rounded-xl border border-border/70 bg-card p-3">
            <div className="flex items-center gap-1.5">
              <MessageSquare className="h-3.5 w-3.5 text-indigo-600" />
              <h4 className="text-[12px] font-semibold">Officer notes</h4>
            </div>
            {c.comments.length === 0 ? (
              <p className="mt-2 text-[11.5px] text-muted-foreground">No notes yet.</p>
            ) : (
              <ul className="mt-2 space-y-2 text-[11.5px]">
                {c.comments.map((cm) => (
                  <li key={cm.id} className="rounded-md bg-muted/50 p-2">
                    <div className="font-mono text-[10px] text-muted-foreground">{users.find((u) => u.id === cm.author)?.name} · {cm.ts.slice(0, 10)}</div>
                    <div className="mt-0.5">{cm.body}</div>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </aside>
      </div>

      {/* Action bar */}
      <div className="sticky bottom-0 mt-2 border-t border-border/70 bg-background/95 px-6 py-3 backdrop-blur">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="text-[12px] text-muted-foreground">
            {running ? <>Running rules · {summary.done}/{summary.total}</> : <>Engine complete · {summary.passed} passed · {summary.failed} failed · {summary.warned} warnings</>}
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Button variant="outline" size="sm" onClick={() => setDecisionOpen("clarify")} className="border-amber-300 text-amber-800 hover:bg-amber-50">Issue ASMT-10</Button>
            <Button variant="outline" size="sm" onClick={() => setDecisionOpen("escalate")} className="border-sky-300 text-sky-800 hover:bg-sky-50">Escalate</Button>
            <Button variant="outline" size="sm" onClick={() => setDecisionOpen("reject")} className="border-rose-300 text-rose-800 hover:bg-rose-50">Recommend SCN</Button>
            <Button size="sm" onClick={() => setDecisionOpen("approve")} className="bg-emerald-600 text-white hover:bg-emerald-700">Accept &amp; Drop</Button>
          </div>
        </div>
      </div>

      {decisionOpen && (
        <DecisionModal kind={decisionOpen} amount={c.amount} onClose={() => setDecisionOpen(null)} />
      )}
    </div>
  );
}

/* ───── Subcomponents ───── */

function Card({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="rounded-xl border border-border/70 bg-card p-3">
      <div className="mb-2 text-[10.5px] font-semibold uppercase tracking-wider text-muted-foreground">{title}</div>
      {children}
    </div>
  );
}

function IconBtn({ children, onClick, active, title }: { children: React.ReactNode; onClick?: () => void; active?: boolean; title?: string }) {
  return (
    <button title={title} onClick={onClick} className={cn("inline-flex h-7 w-7 items-center justify-center rounded-md text-muted-foreground hover:bg-accent hover:text-foreground", active && "bg-indigo-50 text-indigo-700")}>
      {children}
    </button>
  );
}

function Stat({ label, value, tone }: { label: string; value: number; tone: "success" | "danger" | "warning" }) {
  const cls = {
    success: "bg-emerald-50 text-emerald-700 ring-emerald-200",
    danger: "bg-rose-50 text-rose-700 ring-rose-200",
    warning: "bg-amber-50 text-amber-800 ring-amber-200",
  }[tone];
  return (
    <div className={cn("flex-1 rounded-md px-2 py-1 text-center ring-1 ring-inset", cls)}>
      <div className="font-mono text-[14px] font-semibold leading-none">{value}</div>
      <div className="mt-0.5 text-[9.5px] uppercase tracking-wider opacity-80">{label}</div>
    </div>
  );
}

function RiskGauge({ score }: { score: number }) {
  const color = score >= 75 ? "#e11d48" : score >= 55 ? "#ea580c" : score >= 30 ? "#d97706" : "#059669";
  const dash = (score / 100) * 113;
  return (
    <div className="relative h-12 w-12">
      <svg viewBox="0 0 44 44" className="h-full w-full -rotate-90">
        <circle cx="22" cy="22" r="18" fill="none" stroke="rgba(0,0,0,0.08)" strokeWidth="4" />
        <circle cx="22" cy="22" r="18" fill="none" stroke={color} strokeWidth="4" strokeDasharray={`${dash} 113`} strokeLinecap="round" />
      </svg>
      <div className="absolute inset-0 grid place-items-center">
        <div className="text-center">
          <div className="font-mono text-[13px] font-bold leading-none" style={{ color }}>{score}</div>
          <div className="text-[8px] uppercase tracking-wider text-muted-foreground">risk</div>
        </div>
      </div>
    </div>
  );
}

function RulesAccordion({ rules, onOverride }: { rules: ClaimRuleResult[]; onOverride: (id: string) => void }) {
  const cats = ["Basic", "Document", "Cross-match", "Anomaly"] as const;
  const [open, setOpen] = useState<Record<string, boolean>>({ Basic: true, Document: true, "Cross-match": true, Anomaly: true });
  return (
    <div>
      {cats.map((cat) => {
        const items = rules.filter((r) => r.category === cat);
        const fail = items.filter((r) => r.status === "FAIL" && !r.overridden).length;
        return (
          <div key={cat} className="border-b border-border/60 last:border-b-0">
            <button onClick={() => setOpen({ ...open, [cat]: !open[cat] })} className="flex w-full items-center justify-between px-3 py-2 text-left text-[12px] font-medium hover:bg-accent/40">
              <span>{cat} <span className="text-muted-foreground">({items.length})</span></span>
              <span className="flex items-center gap-2">
                {fail > 0 && <span className="rounded bg-rose-100 px-1.5 py-0.5 text-[10px] font-semibold text-rose-700">{fail} fail</span>}
                <ChevronRight className={cn("h-3 w-3 transition-transform", open[cat] && "rotate-90")} />
              </span>
            </button>
            {open[cat] && (
              <ul className="space-y-0.5 px-2 pb-2">
                {items.map((r) => <RuleRow key={r.ruleId} r={r} onOverride={onOverride} />)}
              </ul>
            )}
          </div>
        );
      })}
    </div>
  );
}

function RuleRow({ r, onOverride }: { r: ClaimRuleResult; onOverride: (id: string) => void }) {
  const Icon = r.status === "PASS" || r.overridden ? Check
    : r.status === "FAIL" ? X
    : r.status === "WARN" ? AlertTriangle
    : r.status === "RUNNING" ? Loader2
    : Play;
  const cls = r.overridden ? "text-slate-600 bg-slate-50 ring-slate-200"
    : r.status === "PASS" ? "text-emerald-700 bg-emerald-50 ring-emerald-200"
    : r.status === "FAIL" ? "text-rose-700 bg-rose-50 ring-rose-200"
    : r.status === "WARN" ? "text-amber-800 bg-amber-50 ring-amber-200"
    : r.status === "RUNNING" ? "text-indigo-700 bg-indigo-50 ring-indigo-200 animate-pulse"
    : "text-slate-500 bg-slate-50 ring-slate-200";
  const [expand, setExpand] = useState(false);
  const failed = r.status === "FAIL" && !r.overridden;
  return (
    <li className={cn("rounded-md p-2 text-[11.5px] ring-1 ring-inset", cls)}>
      <div className="flex items-start gap-2">
        <Icon className={cn("mt-0.5 h-3.5 w-3.5 shrink-0", r.status === "RUNNING" && "animate-spin")} />
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-1.5">
            <span className="font-semibold">{r.name}</span>
            <Mono className="text-[9.5px] opacity-70">{r.ruleId}</Mono>
            {r.overridden && <span className="rounded bg-white px-1 py-0.5 text-[9px] font-semibold text-slate-600 ring-1 ring-slate-300">OVERRIDDEN</span>}
          </div>
          <div className="mt-0.5 text-[10.5px] opacity-90">{r.detail}</div>
          {expand && (r.expected || r.observed || r.overrideReason) && (
            <div className="mt-1 space-y-0.5 rounded bg-white/70 p-1.5 text-[10.5px]">
              {r.expected && <div>Expected: <span className="font-mono">{r.expected}</span></div>}
              {r.observed && <div>Observed: <span className="font-mono">{r.observed}</span></div>}
              {r.overrideReason && <div>Override reason: <span className="italic">{r.overrideReason}</span></div>}
            </div>
          )}
          {failed && (
            <div className="mt-1.5 flex gap-1.5">
              <button onClick={() => onOverride(r.ruleId)} className="rounded bg-white px-1.5 py-0.5 text-[10px] font-semibold ring-1 ring-current hover:bg-rose-100">Override</button>
              <button onClick={() => setExpand(!expand)} className="rounded px-1.5 py-0.5 text-[10px] font-medium hover:bg-white/60">Details</button>
            </div>
          )}
          {!failed && (r.expected || r.observed) && (
            <button onClick={() => setExpand(!expand)} className="mt-1 text-[10px] underline opacity-70 hover:opacity-100">{expand ? "Hide" : "Show"} details</button>
          )}
        </div>
        <span className="font-mono text-[9.5px] opacity-70">+{r.weight}</span>
      </div>
    </li>
  );
}

/* Skeuomorphic document preview using HTML/SVG so it looks like a real invoice / statement */
function DocumentPreview({ doc, zoom, rotate }: { doc: ClaimDocument; zoom: number; rotate: number }) {
  const ref = useRef<HTMLDivElement>(null);
  const transform = `scale(${zoom / 100}) rotate(${rotate}deg)`;
  return (
    <div ref={ref} className="my-6 origin-center transition-transform" style={{ transform }}>
      <div className="mx-auto w-[420px] rounded-md bg-white p-5 text-[10.5px] text-slate-800 shadow-[0_8px_30px_rgba(0,0,0,0.12)] ring-1 ring-slate-200">
        {doc.type === "INVOICE" && <InvoiceRender doc={doc} />}
        {doc.type === "GSTR3B" && <Gstr3bRender doc={doc} />}
        {doc.type === "BANK_STMT" && <BankRender doc={doc} />}
        {!["INVOICE", "GSTR3B", "BANK_STMT"].includes(doc.type) && <GenericRender doc={doc} />}
      </div>
      <div className="mx-auto mt-2 w-[420px] text-center font-mono text-[10px] text-muted-foreground">Page 1 of {doc.pages}</div>
    </div>
  );
}

function InvoiceRender({ doc }: { doc: ClaimDocument }) {
  const v = (k: string) => doc.extracted.find((e) => e.key === k)?.value ?? "—";
  return (
    <>
      <div className="flex items-start justify-between border-b border-slate-200 pb-2">
        <div>
          <div className="text-[14px] font-bold tracking-tight">TAX INVOICE</div>
          <div className="text-[9px] uppercase tracking-wider text-slate-500">Original for Recipient</div>
        </div>
        <div className="text-right text-[9.5px]">
          <div className="font-semibold">{v("Supplier Name")}</div>
          <div className="font-mono text-[9px] text-slate-500">{v("Supplier GSTIN")}</div>
        </div>
      </div>
      <div className="mt-2 grid grid-cols-2 gap-2 text-[9.5px]">
        <div><span className="text-slate-500">Invoice No</span><div className="font-semibold">{v("Invoice Number")}</div></div>
        <div><span className="text-slate-500">Date</span><div className="font-semibold">{v("Invoice Date")}</div></div>
      </div>
      <table className="mt-3 w-full text-[9.5px]">
        <thead className="bg-slate-50 text-[8.5px] uppercase tracking-wider text-slate-600">
          <tr><th className="px-1 py-1 text-left">Description</th><th className="px-1 py-1 text-right">Amount</th></tr>
        </thead>
        <tbody className="divide-y divide-slate-100">
          <tr><td className="px-1 py-1">Industrial components — bulk</td><td className="px-1 py-1 text-right font-mono">{v("Taxable Amount")}</td></tr>
          <tr><td className="px-1 py-1">CGST @ 9%</td><td className="px-1 py-1 text-right font-mono">{v("CGST (9%)")}</td></tr>
          <tr><td className="px-1 py-1">SGST @ 9%</td><td className="px-1 py-1 text-right font-mono">{v("SGST (9%)")}</td></tr>
        </tbody>
        <tfoot><tr className="border-t-2 border-slate-300"><td className="px-1 py-1.5 font-bold">TOTAL</td><td className="px-1 py-1.5 text-right font-mono font-bold">{v("Total Amount")}</td></tr></tfoot>
      </table>
      <div className="mt-3 flex justify-between text-[8.5px] text-slate-500">
        <span>Payment terms: {v("Payment Terms")}</span>
        <span className="italic">Authorized signatory</span>
      </div>
    </>
  );
}

function Gstr3bRender({ doc }: { doc: ClaimDocument }) {
  const v = (k: string) => doc.extracted.find((e) => e.key === k)?.value ?? "—";
  return (
    <>
      <div className="border-b border-slate-200 pb-2 text-center">
        <div className="text-[13px] font-bold">FORM GSTR-3B</div>
        <div className="text-[8.5px] uppercase tracking-wider text-slate-500">Monthly Return — {v("Return Period")}</div>
      </div>
      <div className="mt-3 space-y-1.5 text-[9.5px]">
        <Row k="3.1 Outward supplies (taxable)" val="₹12,45,600" />
        <Row k="4(A) ITC available — All other" val={v("Total ITC Claimed")} highlight />
        <Row k="4(B) ITC reversed" val="₹0" />
        <Row k="5 Exempt / Nil-rated inwards" val="₹0" />
        <Row k="6.1 Tax payable (cash)" val="₹0" />
        <Row k="Filing date" val={v("Filing Date")} />
      </div>
      <div className="mt-3 rounded bg-emerald-50 px-2 py-1 text-[8.5px] text-emerald-700">✓ Successfully filed on GST portal</div>
    </>
  );
}

function BankRender({ doc }: { doc: ClaimDocument }) {
  const v = (k: string) => doc.extracted.find((e) => e.key === k)?.value ?? "—";
  return (
    <>
      <div className="flex items-start justify-between border-b border-slate-200 pb-2">
        <div>
          <div className="text-[12px] font-bold">STATE BANK OF INDIA</div>
          <div className="text-[8.5px] text-slate-500">Statement of Account · Current Account</div>
        </div>
        <div className="text-right text-[9px] font-mono">{v("Account Number")}</div>
      </div>
      <table className="mt-2 w-full text-[9px]">
        <thead className="bg-slate-50 text-[8px] uppercase tracking-wider text-slate-600">
          <tr><th className="px-1 py-1 text-left">Date</th><th className="px-1 py-1 text-left">Narration</th><th className="px-1 py-1 text-right">Debit</th><th className="px-1 py-1 text-right">Balance</th></tr>
        </thead>
        <tbody className="divide-y divide-slate-100">
          <tr><td className="px-1 py-1 font-mono">10-Apr-26</td><td className="px-1 py-1">Opening balance</td><td></td><td className="px-1 py-1 text-right font-mono">₹8,42,100</td></tr>
          <tr className="bg-indigo-50/60"><td className="px-1 py-1 font-mono">{v("Transaction Date")}</td><td className="px-1 py-1">NEFT · {v("Transaction Ref")} · ABC Industries</td><td className="px-1 py-1 text-right font-mono text-rose-700">{v("Amount Debited")}</td><td className="px-1 py-1 text-right font-mono">₹6,92,100</td></tr>
          <tr><td className="px-1 py-1 font-mono">22-Apr-26</td><td className="px-1 py-1">UPI · misc</td><td className="px-1 py-1 text-right font-mono text-rose-700">₹12,400</td><td className="px-1 py-1 text-right font-mono">₹6,79,700</td></tr>
        </tbody>
      </table>
      <div className="mt-2 text-[8px] italic text-slate-500">*** This is a system-generated statement. Computer-printed. ***</div>
    </>
  );
}

function GenericRender({ doc }: { doc: ClaimDocument }) {
  return (
    <div>
      <div className="text-[12px] font-bold">{doc.fileName}</div>
      <div className="text-[9px] uppercase tracking-wider text-slate-500">{doc.type}</div>
      <div className="mt-3 space-y-1">
        {doc.extracted.map((e) => <Row key={e.key} k={e.key} val={e.value} />)}
      </div>
    </div>
  );
}

function Row({ k, val, highlight }: { k: string; val: string; highlight?: boolean }) {
  return (
    <div className={cn("flex items-center justify-between border-b border-dashed border-slate-200 py-0.5", highlight && "bg-amber-50/60 px-1 rounded")}>
      <span className="text-slate-600">{k}</span>
      <span className="font-mono font-semibold">{val}</span>
    </div>
  );
}

function DecisionModal({ kind, amount, onClose }: { kind: "approve" | "reject" | "clarify" | "escalate"; amount: number; onClose: () => void }) {
  const titles = {
    approve: { t: "Accept & Drop Proceedings", c: "bg-emerald-600", desc: "Explanation accepted. Proceedings are dropped and a closure memo (ASMT-12) is recorded on the file." },
    reject: { t: "Recommend Show-Cause Notice", c: "bg-rose-600", desc: "Drafts a DRC-01A intimation for approval by the jurisdictional AC. On non-payment, a DRC-01 SCN under Section 73/74 follows." },
    clarify: { t: "Issue ASMT-10 Scrutiny Notice", c: "bg-amber-600", desc: "ASMT-10 notice will be served on the portal. The taxpayer must explain the discrepancy in ASMT-11 within 30 days." },
    escalate: { t: "Escalate to Senior Officer", c: "bg-sky-600", desc: "Forward with escalation notes to the Assistant Commissioner. The item stays in the active queue." },
  }[kind];
  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-black/40 p-4">
      <div className="w-full max-w-md rounded-xl bg-card p-5 shadow-2xl">
        <h3 className="text-[15px] font-semibold">{titles.t}</h3>
        <p className="mt-1 text-[12.5px] text-muted-foreground">{titles.desc}</p>
        <div className="mt-3 rounded-md bg-muted/50 p-2.5 text-[12px]">
          <div className="flex justify-between"><span>Claim amount</span><Mono className="font-semibold">{inrFull(amount)}</Mono></div>
        </div>
        <textarea placeholder="Notes / reason…" className="mt-3 h-24 w-full rounded-md border border-input bg-background p-2 text-[12px] focus:outline-none focus:ring-2 focus:ring-indigo-600/40" />
        <div className="mt-4 flex justify-end gap-2">
          <Button size="sm" variant="outline" onClick={onClose}>Cancel</Button>
          <Button size="sm" onClick={onClose} className={cn("text-white", titles.c)}>{titles.t}</Button>
        </div>
      </div>
    </div>
  );
}
