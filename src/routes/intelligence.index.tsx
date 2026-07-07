import { createFileRoute } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { claims } from "@/mock/claims";
import { PageHeader, Mono, inr } from "@/components/shared/Primitives";
import { StatusPill } from "@/components/shared/Chips";
import {
  FileSearch, ShieldCheck, Copy, GitCompare, Fingerprint, AlertOctagon,
  CheckCircle2, XCircle, FileText, Link2, Network, Sparkles,
} from "lucide-react";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/intelligence/")({ component: Intelligence });

type Tab = "overview" | "authenticity" | "duplicates" | "crossref" | "linkage";

const tabs: { id: Tab; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { id: "overview",     label: "Overview",            icon: Sparkles },
  { id: "authenticity", label: "Authenticity checks", icon: ShieldCheck },
  { id: "duplicates",   label: "Duplicate detection", icon: Copy },
  { id: "crossref",     label: "DB cross-reference",  icon: GitCompare },
  { id: "linkage",      label: "Entity linkage",      icon: Network },
];

// ----- derived demo data from claims -----
const allDocs = claims.flatMap((c) =>
  c.documents.map((d) => ({ ...d, claimId: c.id, gstin: c.gstin, taxpayer: c.taxpayerName, amount: c.amount })),
);

const authenticityRows = [
  { doc: "INV-2024-04412.pdf", claim: "CLM-2026-0001238", gstin: "29AAFCS1004R1Z4", signal: "Font inconsistency in tax row", severity: "High",     verdict: "TAMPERED" },
  { doc: "GSTR3B-Q2.pdf",      claim: "CLM-2026-0001240", gstin: "29AAACB1006K1Z6", signal: "PDF metadata edited 3× after issue date", severity: "Critical", verdict: "TAMPERED" },
  { doc: "BANK-HDFC-0412.pdf", claim: "CLM-2026-0001236", gstin: "29AAJCA1002P1Z2", signal: "Watermark missing — likely re-export", severity: "Medium", verdict: "SUSPECT" },
  { doc: "INV-2024-09123.pdf", claim: "CLM-2026-0001241", gstin: "29AAJCA1007P1Z7", signal: "Signature ELA delta 0.08", severity: "Medium", verdict: "SUSPECT" },
  { doc: "INV-2024-07781.pdf", claim: "CLM-2026-0001234", gstin: "29AAACG1000H1Z0", signal: "All checks passed", severity: "Low", verdict: "AUTHENTIC" },
];

const duplicateClusters = [
  { id: "DUP-001", hash: "a91f…3c2d", count: 4, span: "Jan–Mar 2024", amount: 1840000, gstins: ["29AAFCS1004R1Z4", "29AAACB1006K1Z6"], note: "Same invoice number reused across 4 claims with cosmetic edits." },
  { id: "DUP-002", hash: "7b04…f1a8", count: 2, span: "Feb 2024",     amount: 412000,  gstins: ["29AABCP1029K1ZP"], note: "Re-submitted after rejection with date altered." },
  { id: "DUP-003", hash: "2e55…9b71", count: 3, span: "Q1 2024",      amount: 2740000, gstins: ["29AAACG8821H1Z2", "29ACMPN3318B1Z8"], note: "Shared invoice template across affiliated entities." },
];

const crossrefRows = [
  { field: "Invoice total",   doc: "₹1,18,000", gstn: "₹1,18,000", pfms: "₹1,18,000", icegate: "—",        status: "MATCH" },
  { field: "Supplier GSTIN",  doc: "29ABCDE1234F1Z5", gstn: "29ABCDE1234F1Z5", pfms: "—", icegate: "—", status: "MATCH" },
  { field: "Transaction date",doc: "15-Apr-2026", gstn: "—", pfms: "18-Apr-2026", icegate: "—", status: "DELAY-3D" },
  { field: "Shipping bill #", doc: "SB-7741-2024", gstn: "—", pfms: "—", icegate: "SB-7741-2024", status: "MATCH" },
  { field: "BRC realisation", doc: "$14,200",   gstn: "—", pfms: "—", icegate: "Pending", status: "OPEN" },
  { field: "Tax amount",      doc: "₹18,000",   gstn: "₹16,200", pfms: "—", icegate: "—", status: "VARIANCE" },
];

const linkageEntities = [
  { gstin: "29AAFCS1004R1Z4", entity: "Globe Logistics India", link: "Shared director (PAN AABCD1234E)", linked: "29AABCP1029K1ZP — Phoenix Trading", risk: 88 },
  { gstin: "29AAACB1006K1Z6", entity: "Skyline Trading Co",    link: "Shared registered address",         linked: "29AAACG8821H1Z2 — Gemini Exports",   risk: 92 },
  { gstin: "29ACMPN3318B1Z8", entity: "Nova Chem",             link: "Common bank account UTR prefix",    linked: "29AALCS9912F1Z3 — Sundar Mills",     risk: 74 },
];

function Intelligence() {
  const [tab, setTab] = useState<Tab>("overview");

  const counts = useMemo(() => ({
    docs:          allDocs.length,
    authenticity:  authenticityRows.filter((r) => r.verdict !== "AUTHENTIC").length,
    duplicates:    duplicateClusters.reduce((s, c) => s + c.count, 0),
    crossref:      crossrefRows.filter((r) => r.status !== "MATCH").length,
    linkage:       linkageEntities.length,
  }), []);

  return (
    <div>
      <PageHeader
        eyebrow="AI Engine"
        title="Document Intelligence"
        subtitle="Verify authenticity, surface duplicates, reconcile claim documents against GSTN, PFMS and ICEGATE — before an officer opens the case."
      />

      {/* Top tiles */}
      <div className="grid gap-3 px-6 py-4 md:grid-cols-2 xl:grid-cols-5">
        <Tile icon={FileText}     label="Documents under watch" value={counts.docs} />
        <Tile icon={ShieldCheck}  label="Authenticity alerts"   value={counts.authenticity} tone="danger" />
        <Tile icon={Copy}         label="Duplicate hits"        value={counts.duplicates}   tone="warning" />
        <Tile icon={GitCompare}   label="Cross-ref variances"   value={counts.crossref}     tone="warning" />
        <Tile icon={Network}      label="Linked entity webs"    value={counts.linkage}      tone="info" />
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap items-center gap-2 px-6 pb-3">
        {tabs.map((t) => {
          const Icon = t.icon;
          const active = tab === t.id;
          return (
            <button
              key={t.id}
              onClick={() => setTab(t.id)}
              className={cn(
                "inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-[12.5px] font-medium ring-1 ring-inset transition-colors",
                active
                  ? "bg-indigo-600 text-white ring-indigo-600"
                  : "bg-card text-foreground/80 ring-border/70 hover:bg-secondary",
              )}
            >
              <Icon className="h-3.5 w-3.5" />
              {t.label}
            </button>
          );
        })}
      </div>

      <div className="px-6 pb-8">
        {tab === "overview"     && <OverviewPanel />}
        {tab === "authenticity" && <AuthenticityPanel />}
        {tab === "duplicates"   && <DuplicatesPanel />}
        {tab === "crossref"     && <CrossRefPanel />}
        {tab === "linkage"      && <LinkagePanel />}
      </div>
    </div>
  );
}

// ===================== Panels =====================

function OverviewPanel() {
  return (
    <div className="grid gap-4 xl:grid-cols-3">
      <Card title="Today's high-priority signals" subtitle="Auto-ranked by exposure × confidence">
        <ul className="divide-y divide-border/60">
          {[
            { icon: AlertOctagon, tone: "danger",  title: "Tampered bank statement detected", body: "CLM-2026-0001240 · Skyline Trading Co · ₹12.9 L at risk." },
            { icon: Copy,         tone: "warning", title: "Duplicate cluster expanded", body: "DUP-001 now spans 4 claims, ₹18.4 L cumulative." },
            { icon: GitCompare,   tone: "warning", title: "GSTR-2B ↔ 3B variance > 5%", body: "Nova Chem (29ACMPN3318B1Z8) — exposure ₹84.9 L." },
            { icon: Network,      tone: "info",    title: "New shell-entity linkage",  body: "Phoenix ↔ Globe Logistics via shared director PAN." },
          ].map((s, i) => {
            const Icon = s.icon;
            const c = s.tone === "danger" ? "text-rose-600" : s.tone === "warning" ? "text-amber-600" : "text-sky-600";
            return (
              <li key={i} className="flex gap-3 px-4 py-3 text-[12.5px]">
                <Icon className={cn("mt-0.5 h-4 w-4 shrink-0", c)} />
                <div>
                  <div className="font-medium text-foreground">{s.title}</div>
                  <div className="text-muted-foreground">{s.body}</div>
                </div>
              </li>
            );
          })}
        </ul>
      </Card>

      <Card title="Verification mix" subtitle="Document throughput by category">
        <div className="space-y-3 p-4 text-[12.5px]">
          {[
            { label: "Invoices",        v: 62, n: 184 },
            { label: "GSTR-3B / 2B",    v: 78, n: 92 },
            { label: "Bank statements", v: 41, n: 56 },
            { label: "Shipping bills",  v: 88, n: 38 },
            { label: "BRC / FIRC",      v: 33, n: 21 },
          ].map((r) => (
            <div key={r.label}>
              <div className="mb-1 flex items-center justify-between">
                <span className="text-foreground/90">{r.label}</span>
                <Mono className="text-[11px] text-muted-foreground">{r.n} docs · {r.v}% verified</Mono>
              </div>
              <div className="h-1.5 overflow-hidden rounded-full bg-secondary">
                <div className="h-full rounded-full bg-indigo-600" style={{ width: `${r.v}%` }} />
              </div>
            </div>
          ))}
        </div>
      </Card>

      <Card title="Pipeline status" subtitle="Where each document sits in the engine">
        <div className="grid grid-cols-2 gap-2 p-4">
          {[
            { label: "Ingested",        n: 391, tone: "info" },
            { label: "Field-extracted", n: 358, tone: "info" },
            { label: "Rule-evaluated",  n: 312, tone: "info" },
            { label: "Cleared",         n: 246, tone: "success" },
            { label: "Flagged",         n: 48,  tone: "warning" },
            { label: "Blocked",         n: 18,  tone: "danger" },
          ].map((p) => {
            const tone = p.tone === "success" ? "bg-emerald-50 text-emerald-700" : p.tone === "warning" ? "bg-amber-50 text-amber-800" : p.tone === "danger" ? "bg-rose-50 text-rose-700" : "bg-sky-50 text-sky-700";
            return (
              <div key={p.label} className={cn("rounded-md px-3 py-2", tone)}>
                <div className="text-[10.5px] font-semibold uppercase tracking-wider opacity-80">{p.label}</div>
                <div className="mt-0.5 text-lg font-semibold">{p.n}</div>
              </div>
            );
          })}
        </div>
      </Card>
    </div>
  );
}

function AuthenticityPanel() {
  return (
    <Card
      title="Document authenticity verdicts"
      subtitle="Vision + metadata + ELA + signature analysis. Officer can override after review."
    >
      <div className="overflow-x-auto">
        <table className="w-full text-[12.5px]">
          <thead className="bg-muted/50 text-[10.5px] uppercase tracking-wider text-muted-foreground">
            <tr>
              <th className="px-3 py-2 text-left">Document</th>
              <th className="px-3 py-2 text-left">Claim · GSTIN</th>
              <th className="px-3 py-2 text-left">Signal</th>
              <th className="px-3 py-2 text-left">Severity</th>
              <th className="px-3 py-2 text-left">Verdict</th>
              <th className="px-3 py-2 text-right">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border/60">
            {authenticityRows.map((r, i) => (
              <tr key={i} className="hover:bg-muted/30">
                <td className="px-3 py-2.5">
                  <div className="flex items-center gap-2">
                    <Fingerprint className="h-3.5 w-3.5 text-indigo-600" />
                    <span className="font-medium">{r.doc}</span>
                  </div>
                </td>
                <td className="px-3 py-2.5">
                  <div>{r.claim}</div>
                  <Mono className="text-[10.5px] text-muted-foreground">{r.gstin}</Mono>
                </td>
                <td className="px-3 py-2.5 text-muted-foreground">{r.signal}</td>
                <td className="px-3 py-2.5">
                  <SeverityPill s={r.severity} />
                </td>
                <td className="px-3 py-2.5">
                  <VerdictPill v={r.verdict} />
                </td>
                <td className="px-3 py-2.5 text-right">
                  <button className="rounded-md border border-border/70 px-2 py-1 text-[11.5px] hover:bg-secondary">Review</button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Card>
  );
}

function DuplicatesPanel() {
  return (
    <div className="grid gap-3 lg:grid-cols-2">
      {duplicateClusters.map((d) => (
        <div key={d.id} className="rounded-xl border border-border/70 bg-card">
          <div className="flex items-start justify-between border-b border-border/70 px-4 py-3">
            <div>
              <div className="flex items-center gap-2">
                <Copy className="h-4 w-4 text-amber-600" />
                <span className="text-[13px] font-semibold">{d.id}</span>
                <Mono className="text-[10.5px] text-muted-foreground">phash {d.hash}</Mono>
              </div>
              <div className="mt-0.5 text-[11.5px] text-muted-foreground">{d.span} · {d.count} matching documents</div>
            </div>
            <div className="text-right">
              <div className="text-[10.5px] uppercase tracking-wider text-muted-foreground">Exposure</div>
              <div className="text-[14px] font-semibold tabular-nums">{inr(d.amount)}</div>
            </div>
          </div>
          <div className="space-y-2 px-4 py-3 text-[12.5px]">
            <p className="text-foreground/90">{d.note}</p>
            <div className="flex flex-wrap items-center gap-1.5">
              {d.gstins.map((g) => (
                <span key={g} className="inline-flex items-center gap-1 rounded-md bg-secondary px-2 py-0.5 text-[11px] font-mono">
                  <Link2 className="h-3 w-3 text-muted-foreground" />{g}
                </span>
              ))}
            </div>
          </div>
          <div className="flex items-center justify-end gap-2 border-t border-border/70 px-4 py-2.5">
            <button className="rounded-md border border-border/70 px-2.5 py-1 text-[11.5px] hover:bg-secondary">Mark unique</button>
            <button className="rounded-md bg-indigo-600 px-2.5 py-1 text-[11.5px] font-medium text-white hover:bg-indigo-700">Open cluster</button>
          </div>
        </div>
      ))}
    </div>
  );
}

function CrossRefPanel() {
  return (
    <Card
      title="Field-level reconciliation"
      subtitle="Claim documents vs GSTN · PFMS · ICEGATE — pulled live during pre-screening."
    >
      <div className="overflow-x-auto">
        <table className="w-full text-[12.5px]">
          <thead className="bg-muted/50 text-[10.5px] uppercase tracking-wider text-muted-foreground">
            <tr>
              <th className="px-3 py-2 text-left">Field</th>
              <th className="px-3 py-2 text-left">Claim doc</th>
              <th className="px-3 py-2 text-left">GSTN</th>
              <th className="px-3 py-2 text-left">PFMS</th>
              <th className="px-3 py-2 text-left">ICEGATE</th>
              <th className="px-3 py-2 text-left">Status</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border/60">
            {crossrefRows.map((r) => (
              <tr key={r.field} className="hover:bg-muted/30">
                <td className="px-3 py-2 font-medium">{r.field}</td>
                <td className="px-3 py-2 font-mono text-[11.5px]">{r.doc}</td>
                <td className="px-3 py-2 font-mono text-[11.5px]">{r.gstn}</td>
                <td className="px-3 py-2 font-mono text-[11.5px]">{r.pfms}</td>
                <td className="px-3 py-2 font-mono text-[11.5px]">{r.icegate}</td>
                <td className="px-3 py-2"><MatchPill s={r.status} /></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Card>
  );
}

function LinkagePanel() {
  return (
    <Card title="Entity linkage radar" subtitle="Cross-entity shell-graph signals from MCA, GSTN and bank metadata.">
      <ul className="divide-y divide-border/60">
        {linkageEntities.map((e) => (
          <li key={e.gstin} className="flex flex-wrap items-center gap-3 px-4 py-3 text-[12.5px]">
            <Network className="h-4 w-4 text-indigo-600" />
            <div className="min-w-[200px]">
              <div className="font-medium">{e.entity}</div>
              <Mono className="text-[10.5px] text-muted-foreground">{e.gstin}</Mono>
            </div>
            <div className="flex-1 text-muted-foreground">
              <span className="font-medium text-foreground">Signal:</span> {e.link}
              <div className="text-[11.5px]"><span className="text-muted-foreground">Linked to: </span><span className="font-mono">{e.linked}</span></div>
            </div>
            <div className="flex items-center gap-2">
              <span className="rounded bg-rose-50 px-1.5 py-0.5 font-mono text-[10.5px] font-semibold text-rose-700">risk {e.risk}</span>
              <button className="rounded-md border border-border/70 px-2.5 py-1 text-[11.5px] hover:bg-secondary">Open graph</button>
            </div>
          </li>
        ))}
      </ul>
    </Card>
  );
}

// ===================== Bits =====================

function Card({ title, subtitle, children }: { title: string; subtitle?: string; children: React.ReactNode }) {
  return (
    <section className="rounded-xl border border-border/70 bg-card">
      <div className="border-b border-border/70 px-4 py-3">
        <h2 className="text-[13.5px] font-semibold">{title}</h2>
        {subtitle ? <p className="text-[11.5px] text-muted-foreground">{subtitle}</p> : null}
      </div>
      {children}
    </section>
  );
}

function Tile({
  icon: Icon, label, value, tone,
}: { icon: React.ComponentType<{ className?: string }>; label: string; value: string | number; tone?: "success" | "warning" | "info" | "danger" }) {
  const c =
    tone === "success" ? "text-emerald-600" :
    tone === "warning" ? "text-amber-600" :
    tone === "danger"  ? "text-rose-600" :
    tone === "info"    ? "text-sky-600" : "text-indigo-600";
  return (
    <div className="rounded-xl border border-border/70 bg-card p-3.5">
      <div className="flex items-start justify-between">
        <div>
          <div className="text-[10.5px] font-medium uppercase tracking-wider text-muted-foreground">{label}</div>
          <div className="mt-1 text-[22px] font-semibold tracking-tight tabular-nums">{value}</div>
        </div>
        <Icon className={cn("h-4 w-4", c)} />
      </div>
    </div>
  );
}

function SeverityPill({ s }: { s: string }) {
  const tone = s === "Critical" ? "bg-rose-50 text-rose-700 ring-rose-300/60"
    : s === "High" ? "bg-orange-50 text-orange-800 ring-orange-300/60"
    : s === "Medium" ? "bg-amber-50 text-amber-800 ring-amber-300/60"
    : "bg-emerald-50 text-emerald-700 ring-emerald-300/60";
  return <span className={cn("inline-flex rounded-md px-1.5 py-0.5 text-[10.5px] font-semibold uppercase ring-1 ring-inset", tone)}>{s}</span>;
}

function VerdictPill({ v }: { v: string }) {
  const tone = v === "TAMPERED" ? "bg-rose-50 text-rose-700 ring-rose-300/60"
    : v === "SUSPECT" ? "bg-amber-50 text-amber-800 ring-amber-300/60"
    : "bg-emerald-50 text-emerald-700 ring-emerald-300/60";
  const Icon = v === "AUTHENTIC" ? CheckCircle2 : XCircle;
  return (
    <span className={cn("inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[10.5px] font-semibold uppercase ring-1 ring-inset", tone)}>
      <Icon className="h-3 w-3" /> {v}
    </span>
  );
}

function MatchPill({ s }: { s: string }) {
  if (s === "MATCH") return <StatusPill status="MATCH" tone="success" />;
  if (s.startsWith("DELAY") || s === "OPEN") return <StatusPill status={s} tone="warning" />;
  return <StatusPill status={s} tone="danger" />;
}

// avoid TS unused import warnings if any panel removed in future
void FileSearch;
