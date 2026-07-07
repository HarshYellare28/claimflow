import { createFileRoute, Link, useNavigate, useRouter } from "@tanstack/react-router";
import { entities, entityByGstin } from "@/mock/entities";
import { useApp } from "@/store/app";
import { currentUser } from "@/store/app";
import type { Case, ReconciliationTicket, User } from "@/lib/types";
import { PageHeader, inr, inrFull, Field, Mono } from "@/components/shared/Primitives";
import { RiskChip, StatusPill, statusTone } from "@/components/shared/Chips";
import { returns, invoices } from "@/mock/transactions";
import {
  Folder, Eye, AlertTriangle, ShieldCheck, FileWarning, ArrowLeft,
  Search, Inbox, Loader2, Gavel, BellRing, RefreshCw,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";

const TABS = ["Overview", "Filings", "ITC Chain", "Related", "Bank", "Cases"] as const;
type Tab = (typeof TABS)[number];

function isTab(v: unknown): v is Tab {
  return typeof v === "string" && (TABS as readonly string[]).includes(v);
}

export const Route = createFileRoute("/entities/$gstin")({
  validateSearch: (s: Record<string, unknown>): { tab: Tab; q: string } => ({
    tab: isTab(s.tab) ? s.tab : "Overview",
    q: typeof s.q === "string" ? s.q : "",
  }),
  component: Entity360,
  notFoundComponent: () => <EntityMissing />,
  errorComponent: ({ error, reset }) => <EntityError error={error} reset={reset} />,
});

function Entity360() {
  const { gstin } = Route.useParams();
  const { tab, q } = Route.useSearch();
  const navigate = useNavigate({ from: Route.fullPath });

  const e = entityByGstin(gstin);
  const allCases = useApp((s) => s.cases);
  const allTickets = useApp((s) => s.tickets);
  const cases = useMemo<Case[]>(
    () => allCases.filter((c) => c.entities.includes(gstin)),
    [allCases, gstin],
  );
  const tickets = useMemo<ReconciliationTicket[]>(
    () => allTickets.filter((t) => t.gstin === gstin),
    [allTickets, gstin],
  );

  // Scroll restoration scoped to this gstin — survives forward/back nav.
  const scrollRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const key = `e360:scroll:${gstin}`;
    const saved = sessionStorage.getItem(key);
    if (saved && scrollRef.current) scrollRef.current.scrollTop = Number(saved) || 0;
    const onScroll = () => {
      if (scrollRef.current) sessionStorage.setItem(key, String(scrollRef.current.scrollTop));
    };
    const el = scrollRef.current;
    el?.addEventListener("scroll", onScroll, { passive: true });
    return () => el?.removeEventListener("scroll", onScroll);
  }, [gstin]);

  if (!e) return <EntityMissing gstin={gstin} />;

  const user = currentUser();
  const filings = returns.filter((r) => r.gstin === gstin);
  const inOut = invoices.filter((i) => i.supplierGstin === gstin || i.recipientGstin === gstin);
  const related = e.relatedGstins.map(entityByGstin).filter(Boolean);

  const setTab = (t: Tab) =>
    navigate({ to: ".", params: { gstin }, search: (p: { tab: Tab; q: string }) => ({ ...p, tab: t }), replace: true });
  const setQ = (v: string) =>
    navigate({ to: ".", params: { gstin }, search: (p: { tab: Tab; q: string }) => ({ ...p, q: v }), replace: true });

  return (
    <div ref={scrollRef} className="max-h-[calc(100vh-3.5rem)] overflow-y-auto">
      <PageHeader
        eyebrow={`Entity 360 · ${e.entityType}`}
        title={e.tradeName}
        subtitle={`${e.legalName} · ${e.address}`}
        actions={<EntityActions user={user} e={e} hasCases={cases.length > 0} />}
      />

      <div className="grid grid-cols-1 gap-3 px-6 pt-4 md:grid-cols-4">
        <Mini label="GSTIN" value={<Mono>{e.gstin}</Mono>} />
        <Mini label="PAN" value={<Mono>{e.pan}</Mono>} />
        <Mini label="Registered" value={e.registrationDate} />
        <Mini label="Turnover FY26" value={<Mono>{inr(e.turnoverFY26)}</Mono>} />
      </div>

      <div className="mt-5 flex items-center justify-between gap-3 border-b border-border/70 px-6 text-[13px]">
        <div className="flex items-center gap-1">
          {TABS.map((t) => (
            <button
              key={t}
              onClick={() => setTab(t)}
              className={
                "border-b-2 px-3 py-2 -mb-px transition-colors " +
                (tab === t
                  ? "border-indigo-600 text-foreground font-medium"
                  : "border-transparent text-muted-foreground hover:text-foreground")
              }
            >
              {t}
            </button>
          ))}
        </div>
        {(tab === "Filings" || tab === "ITC Chain" || tab === "Cases") && (
          <div className="relative hidden md:block">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
            <input
              value={q}
              onChange={(ev) => setQ(ev.target.value)}
              placeholder="Filter…"
              className="h-8 w-[200px] rounded-md border border-input bg-background pl-8 pr-2 text-[12.5px] focus:outline-none focus:ring-2 focus:ring-indigo-600/40"
            />
          </div>
        )}
      </div>

      <div className="px-6 py-5">
        {tab === "Overview" && (
          <div className="grid grid-cols-1 gap-4 xl:grid-cols-3">
            <section className="xl:col-span-2 rounded-xl border border-border/70 bg-card">
              <div className="border-b border-border/70 px-4 py-3">
                <h3 className="text-[13.5px] font-semibold">Risk decomposition</h3>
                <p className="text-xs text-muted-foreground">
                  Top factors contributing to score {e.riskScore}/100.
                </p>
              </div>
              {e.riskFactors.length === 0 ? (
                <EmptyState icon={ShieldCheck} title="No risk factors flagged" hint="This entity is currently clean by all configured rules." />
              ) : (
                <ul className="divide-y divide-border/60">
                  {e.riskFactors.map((f) => (
                    <li
                      key={f.factor}
                      className="grid grid-cols-[160px_1fr_60px] items-center gap-3 px-4 py-2.5 text-[12.5px]"
                    >
                      <span className="font-mono text-[11.5px] text-muted-foreground">{f.factor}</span>
                      <div>
                        <div className="h-1.5 overflow-hidden rounded-full bg-secondary">
                          <div className="h-full bg-rose-500" style={{ width: `${(f.contribution / 30) * 100}%` }} />
                        </div>
                        <p className="mt-1 text-[11.5px] text-muted-foreground">{f.note}</p>
                      </div>
                      <span className="text-right font-mono">+{f.contribution}</span>
                    </li>
                  ))}
                </ul>
              )}
            </section>
            <aside className="space-y-4">
              <div className="rounded-xl border border-border/70 bg-card p-4">
                <div className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">Directors</div>
                {e.directors.length ? (
                  <ul className="mt-2 space-y-1 text-[13px]">
                    {e.directors.map((d) => <li key={d}>· {d}</li>)}
                  </ul>
                ) : (
                  <p className="mt-2 text-[12px] text-muted-foreground">No director data on file.</p>
                )}
              </div>
              <div className="rounded-xl border border-border/70 bg-card p-4">
                <div className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">Quick stats</div>
                <div className="mt-2 grid grid-cols-2 gap-3">
                  <Field label="Open tickets"><Mono>{tickets.filter((t) => t.status !== "RESOLVED").length}</Mono></Field>
                  <Field label="Linked cases"><Mono>{cases.length}</Mono></Field>
                  <Field label="Related GSTINs"><Mono>{related.length}</Mono></Field>
                  <Field label="Bank accts"><Mono>{e.bankAccounts.length}</Mono></Field>
                </div>
              </div>
            </aside>
          </div>
        )}

        {tab === "Filings" && (
          <TableShell>
            {filings.length === 0 ? (
              <EmptyState icon={Inbox} title="No filings on record" hint="GSTR filings will appear here once returns are submitted." />
            ) : (
              <table className="w-full text-[13px]">
                <thead className="bg-secondary/40 text-[11px] uppercase tracking-wider text-muted-foreground">
                  <tr>
                    <th className="px-4 py-2 text-left">Form</th>
                    <th className="px-4 py-2 text-left">Period</th>
                    <th className="px-4 py-2 text-left">Filed on</th>
                    <th className="px-4 py-2 text-right">Turnover declared</th>
                    <th className="px-4 py-2 text-right">Tax paid</th>
                    <th className="px-4 py-2 text-left">Late?</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border/60">
                  {filings
                    .filter((r) => !q || (r.period + r.type).toLowerCase().includes(q.toLowerCase()))
                    .map((r) => (
                      <tr key={r.id}>
                        <td className="px-4 py-2.5 font-mono text-[12px]">{r.type}</td>
                        <td className="px-4 py-2.5">{r.period}</td>
                        <td className="px-4 py-2.5">{r.filedOn ?? "—"}</td>
                        <td className="px-4 py-2.5 text-right font-mono">{inr(r.turnoverDeclared)}</td>
                        <td className="px-4 py-2.5 text-right font-mono">{inrFull(r.taxPaid)}</td>
                        <td className="px-4 py-2.5">
                          {r.lateFiling ? <StatusPill status="LATE" tone="warning" /> : <StatusPill status="ON TIME" tone="success" />}
                        </td>
                      </tr>
                    ))}
                </tbody>
              </table>
            )}
          </TableShell>
        )}

        {tab === "ITC Chain" && (
          <TableShell>
            {inOut.length === 0 ? (
              <EmptyState icon={Inbox} title="No invoices in ITC chain" hint="Inward/outward supplies will appear here once invoices are matched." />
            ) : (
              <table className="w-full text-[13px]">
                <thead className="bg-secondary/40 text-[11px] uppercase tracking-wider text-muted-foreground">
                  <tr>
                    <th className="px-4 py-2 text-left">Invoice</th>
                    <th className="px-4 py-2 text-left">Counterparty</th>
                    <th className="px-4 py-2 text-left">Role</th>
                    <th className="px-4 py-2 text-right">Taxable</th>
                    <th className="px-4 py-2 text-left">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border/60">
                  {inOut
                    .filter((i) => !q || (i.invoiceNumber + i.supplierGstin + i.recipientGstin).toLowerCase().includes(q.toLowerCase()))
                    .map((i) => (
                      <tr key={i.id}>
                        <td className="px-4 py-2.5 font-mono text-[11.5px]">{i.invoiceNumber}</td>
                        <td className="px-4 py-2.5 font-mono text-[11.5px]">
                          {i.supplierGstin === gstin ? i.recipientGstin : i.supplierGstin}
                        </td>
                        <td className="px-4 py-2.5">{i.supplierGstin === gstin ? "Outward (Supplier)" : "Inward (Recipient)"}</td>
                        <td className="px-4 py-2.5 text-right font-mono">{inr(i.taxableValue)}</td>
                        <td className="px-4 py-2.5"><StatusPill status={i.status} tone={statusTone(i.status)} /></td>
                      </tr>
                    ))}
                </tbody>
              </table>
            )}
          </TableShell>
        )}

        {tab === "Related" && (
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3">
            {related.length === 0 ? (
              <div className="md:col-span-2 xl:col-span-3">
                <EmptyState
                  icon={Inbox}
                  title="No related GSTINs detected"
                  hint="Network analysis found no shared address, director or bank links."
                />
              </div>
            ) : (
              related.map((r) => (
                <Link
                  key={r!.gstin}
                  to="/entities/$gstin"
                  params={{ gstin: r!.gstin }}
                  search={{ tab: "Overview", q: "" }}
                  className="rounded-xl border border-border/70 bg-card p-4 hover:border-indigo-300"
                >
                  <div className="flex items-center justify-between">
                    <div className="text-[13.5px] font-semibold">{r!.tradeName}</div>
                    <RiskChip band={r!.riskBand} score={r!.riskScore} />
                  </div>
                  <div className="font-mono text-[11px] text-muted-foreground">{r!.gstin}</div>
                  <div className="mt-2 text-[12px] text-muted-foreground">Shared address / director / bank</div>
                </Link>
              ))
            )}
          </div>
        )}

        {tab === "Bank" && (
          <TableShell>
            {e.bankAccounts.length === 0 ? (
              <EmptyState icon={Inbox} title="No bank accounts on file" hint="Bank accounts seeded from KYC will appear here." />
            ) : (
              <table className="w-full text-[13px]">
                <thead className="bg-secondary/40 text-[11px] uppercase tracking-wider text-muted-foreground">
                  <tr>
                    <th className="px-4 py-2 text-left">Bank</th>
                    <th className="px-4 py-2 text-left">Account number</th>
                    <th className="px-4 py-2 text-left">IFSC</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border/60">
                  {e.bankAccounts.map((b) => (
                    <tr key={b.accountNumber}>
                      <td className="px-4 py-2.5">{b.bankName}</td>
                      <td className="px-4 py-2.5 font-mono">{b.accountNumber}</td>
                      <td className="px-4 py-2.5 font-mono">{b.ifsc}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </TableShell>
        )}

        {tab === "Cases" && (
          <div className="space-y-3">
            {cases.length === 0 ? (
              <EmptyState
                icon={Folder}
                title="No cases linked to this entity"
                hint={canCreateCase(user.role) ? "Use the actions above to open a fresh investigation." : "An investigator will open a case if risk thresholds are crossed."}
              />
            ) : (
              cases
                .filter((c) => !q || (c.title + c.id).toLowerCase().includes(q.toLowerCase()))
                .map((c) => (
                  <Link
                    key={c.id}
                    to="/cases/$id"
                    params={{ id: c.id }}
                    className="block rounded-xl border border-border/70 bg-card p-4 hover:border-indigo-300"
                  >
                    <div className="flex items-center gap-2">
                      <Folder className="h-3.5 w-3.5 text-indigo-600" />
                      <span className="font-mono text-[11.5px] text-muted-foreground">{c.id}</span>
                      <StatusPill status={c.status} tone={statusTone(c.status)} />
                    </div>
                    <div className="mt-1 text-[14px] font-semibold">{c.title}</div>
                    <div className="mt-0.5 text-[12px] text-muted-foreground">
                      Exposure <span className="font-mono">{inr(c.exposure)}</span> · Priority {c.priority}
                    </div>
                  </Link>
                ))
            )}
          </div>
        )}
      </div>
    </div>
  );
}

/* ---------- role-aware action bar ---------- */

function canCreateCase(role: User["role"]) {
  return role === "FRAUD_INVESTIGATOR" || role === "SUPERVISOR" || role === "COMMISSIONER";
}
function canEscalate(role: User["role"]) {
  return role === "SUPERVISOR" || role === "COMMISSIONER";
}
function canIssueNotice(role: User["role"]) {
  return role !== "L1_OFFICER";
}

function EntityActions({
  user, e, hasCases,
}: {
  user: User;
  e: NonNullable<ReturnType<typeof entityByGstin>>;
  hasCases: boolean;
}) {
  const addAudit = useApp((s) => s.addAudit);
  const onAction = (label: string, action: string) => {
    addAudit({ actor: user.id, action, target: e.gstin, targetType: "ENTITY", meta: label });
    toast.success(label, { description: `${e.tradeName} · ${e.gstin}` });
  };

  return (
    <>
      <RiskChip band={e.riskBand} score={e.riskScore} />
      <StatusPill status={e.status} tone={statusTone(e.status)} />
      <Button
        variant="outline"
        className="gap-1.5"
        onClick={() => onAction(e.watchlisted ? "Already on watchlist" : "Added to watchlist", "WATCHLIST_TOGGLED")}
      >
        <Eye className="h-3.5 w-3.5" />
        {e.watchlisted ? "On watchlist" : "Watchlist"}
      </Button>
      {canIssueNotice(user.role) && (
        <Button variant="outline" className="gap-1.5" onClick={() => onAction("Draft notice queued (DRC-01A)", "NOTICE_DRAFTED")}>
          <FileWarning className="h-3.5 w-3.5" />
          Draft notice
        </Button>
      )}
      {canCreateCase(user.role) && (
        <Button className="gap-1.5" onClick={() => onAction(hasCases ? "Opened linked case" : "New investigation drafted", "CASE_CREATED")}>
          <Gavel className="h-3.5 w-3.5" />
          {hasCases ? "Open case" : "Open investigation"}
        </Button>
      )}
      {canEscalate(user.role) && (
        <Button variant="destructive" className="gap-1.5" onClick={() => onAction("Escalated to DGGI Zonal Unit", "ESCALATED")}>
          <BellRing className="h-3.5 w-3.5" />
          Escalate
        </Button>
      )}
    </>
  );
}

/* ---------- shells, error + empty states ---------- */

function TableShell({ children }: { children: React.ReactNode }) {
  return <div className="overflow-hidden rounded-xl border border-border/70 bg-card">{children}</div>;
}

function EmptyState({
  icon: Icon, title, hint,
}: { icon: React.ComponentType<{ className?: string }>; title: string; hint?: string }) {
  return (
    <div className="flex flex-col items-center justify-center px-6 py-10 text-center">
      <div className="mb-3 grid h-10 w-10 place-items-center rounded-full bg-secondary/60">
        <Icon className="h-4 w-4 text-muted-foreground" />
      </div>
      <div className="text-[13.5px] font-medium">{title}</div>
      {hint && <p className="mt-1 max-w-sm text-[12px] text-muted-foreground">{hint}</p>}
    </div>
  );
}

export function EntitySkeleton() {
  return (
    <div className="space-y-4 p-6">
      <div className="h-8 w-1/3 animate-pulse rounded bg-muted" />
      <div className="grid grid-cols-4 gap-3">
        {Array.from({ length: 4 }).map((_, i) => (
          <div key={i} className="h-16 animate-pulse rounded-lg bg-muted/60" />
        ))}
      </div>
      <div className="flex items-center gap-2">
        <Loader2 className="h-3.5 w-3.5 animate-spin text-muted-foreground" />
        <span className="text-[12px] text-muted-foreground">Loading entity profile…</span>
      </div>
    </div>
  );
}

function EntityMissing({ gstin }: { gstin?: string }) {
  return (
    <div className="mx-auto max-w-md px-6 py-16 text-center">
      <div className="mb-3 grid h-12 w-12 place-items-center rounded-full bg-amber-50 text-amber-600 mx-auto">
        <AlertTriangle className="h-5 w-5" />
      </div>
      <h2 className="text-base font-semibold">Entity not found</h2>
      <p className="mt-1 text-[13px] text-muted-foreground">
        {gstin ? <>No record matches <Mono>{gstin}</Mono>.</> : "This GSTIN doesn't exist in the demo dataset."}
      </p>
      <div className="mt-5 flex justify-center gap-2">
        <Link
          to="/entities"
          className="inline-flex items-center gap-1.5 rounded-md border border-input bg-background px-3 py-1.5 text-[12.5px] hover:bg-accent"
        >
          <ArrowLeft className="h-3.5 w-3.5" /> Back to Entities
        </Link>
      </div>
    </div>
  );
}

function EntityError({ error, reset }: { error: Error; reset: () => void }) {
  const router = useRouter();
  return (
    <div className="mx-auto max-w-md px-6 py-16 text-center">
      <div className="mb-3 grid h-12 w-12 place-items-center rounded-full bg-rose-50 text-rose-600 mx-auto">
        <AlertTriangle className="h-5 w-5" />
      </div>
      <h2 className="text-base font-semibold">Couldn't load this entity</h2>
      <p className="mt-1 text-[13px] text-muted-foreground">{error.message || "Unexpected error in Entity 360."}</p>
      <div className="mt-5 flex justify-center gap-2">
        <button
          onClick={() => { router.invalidate(); reset(); }}
          className="inline-flex items-center gap-1.5 rounded-md bg-primary px-3 py-1.5 text-[12.5px] font-medium text-primary-foreground hover:bg-primary/90"
        >
          <RefreshCw className="h-3.5 w-3.5" /> Try again
        </button>
        <Link to="/entities" className="inline-flex items-center gap-1.5 rounded-md border border-input bg-background px-3 py-1.5 text-[12.5px] hover:bg-accent">
          <ArrowLeft className="h-3.5 w-3.5" /> Back to Entities
        </Link>
      </div>
    </div>
  );
}

function Mini({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="rounded-lg border border-border/70 bg-card px-3 py-2">
      <div className="text-[10.5px] font-medium uppercase tracking-wider text-muted-foreground">{label}</div>
      <div className="mt-0.5 text-[13px]">{value}</div>
    </div>
  );
}

// silence unused
void entities;
