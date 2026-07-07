import { create } from "zustand";
import { users } from "@/mock/users";
import { cases as seedCases } from "@/mock/cases";
import { notices as seedNotices, alerts as seedAlerts, auditTrail as seedAudit } from "@/mock/cases";
import { reconciliationTickets as seedTickets } from "@/mock/transactions";
import { refundClaims as seedRefunds } from "@/mock/refunds";
import { insertAudit } from "@/lib/api";
import type {
  Case, Notice, Alert, AuditEntry, ReconciliationTicket, RefundClaim, CaseEvidence, CaseNote, User,
} from "@/lib/types";

interface AppState {
  currentUserId: string;
  setCurrentUser: (id: string) => void;
  cases: Case[];
  tickets: ReconciliationTicket[];
  refunds: RefundClaim[];
  notices: Notice[];
  alerts: Alert[];
  audit: AuditEntry[];
  addAudit: (e: Omit<AuditEntry, "id" | "timestamp">) => void;
  updateTicket: (id: string, patch: Partial<ReconciliationTicket>) => void;
  updateRefund: (id: string, patch: Partial<RefundClaim>) => void;
  addCase: (c: Case) => void;
  addEvidence: (caseId: string, ev: CaseEvidence) => void;
  addCaseNote: (caseId: string, n: CaseNote) => void;
  addNotice: (n: Notice) => void;
  markAlertRead: (id: string) => void;
}

let auditSeq = seedAudit.length;
let caseSeq = seedCases.length;
let noticeSeq = seedNotices.length;

export const useApp = create<AppState>((set, get) => ({
  currentUserId: "U-001",
  setCurrentUser: (id) => set({ currentUserId: id }),
  cases: seedCases,
  tickets: seedTickets,
  refunds: seedRefunds,
  notices: seedNotices,
  alerts: seedAlerts,
  audit: seedAudit,
  addAudit: (e) => {
    auditSeq += 1;
    set((s) => ({
      audit: [
        { ...e, id: `AT-${auditSeq}`, timestamp: new Date().toISOString() },
        ...s.audit,
      ],
    }));
    // fire-and-forget persistence to DB
    void insertAudit({
      actor: e.actor,
      action: e.action,
      target: e.target,
      target_type: e.targetType,
      meta: e.meta ?? null,
    });
  },
  updateTicket: (id, patch) =>
    set((s) => ({ tickets: s.tickets.map((t) => (t.id === id ? { ...t, ...patch } : t)) })),
  updateRefund: (id, patch) =>
    set((s) => ({ refunds: s.refunds.map((r) => (r.id === id ? { ...r, ...patch } : r)) })),
  addCase: (c) => {
    caseSeq += 1;
    set((s) => ({ cases: [c, ...s.cases] }));
    get().addAudit({ actor: get().currentUserId, action: "CASE_CREATED", target: c.id, targetType: "CASE", meta: c.title });
  },
  addEvidence: (caseId, ev) => {
    set((s) => ({
      cases: s.cases.map((c) => (c.id === caseId ? { ...c, evidence: [...c.evidence, ev] } : c)),
    }));
    get().addAudit({ actor: get().currentUserId, action: "EVIDENCE_ADDED", target: caseId, targetType: "CASE", meta: ev.title });
  },
  addCaseNote: (caseId, n) =>
    set((s) => ({
      cases: s.cases.map((c) => (c.id === caseId ? { ...c, notes: [n, ...c.notes] } : c)),
    })),
  addNotice: (n) => {
    noticeSeq += 1;
    set((s) => ({
      notices: [n, ...s.notices],
      cases: s.cases.map((c) => (c.id === n.caseId ? { ...c, noticeIds: [...c.noticeIds, n.id] } : c)),
    }));
    get().addAudit({ actor: get().currentUserId, action: "NOTICE_DRAFTED", target: n.id, targetType: "NOTICE", meta: `${n.form} — ${n.gstin}` });
  },
  markAlertRead: (id) =>
    set((s) => ({ alerts: s.alerts.map((a) => (a.id === id ? { ...a, read: true } : a)) })),
}));

export const currentUser = (): User => {
  const id = useApp.getState().currentUserId;
  return users.find((u) => u.id === id) ?? users[0];
};
