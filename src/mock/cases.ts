import type { Case, Notice, Alert, Watchlist, AuditEntry } from "@/lib/types";

export const cases: Case[] = [
  {
    id: "CASE-2026-KA-CR-1098",
    title: "Operation Phoenix — circular invoicing ring (Peenya cluster)",
    status: "ACTIVE",
    priority: "P1",
    alleged: "Fake invoicing, circular ITC, fraudulent IGST refund (~₹6.1 Cr exposure)",
    exposure: 61_200_000,
    jurisdiction: "Bengaluru South / Enforcement (South Zone)",
    lead: "U-003",
    createdOn: "2026-05-08T09:14:00Z",
    entities: ["29AABCP1029K1ZP", "29AAACG8821H1Z2", "29AABCV2210M2ZN", "29ACMPN3318B1Z8"],
    evidence: [
      { id: "EV-1", type: "TICKET", refId: "TKT-2026-04-1011", title: "ITC mismatch ticket — Phoenix Trading Apr'26", addedOn: "2026-05-08T09:18:00Z", addedBy: "U-003", classification: "PRIMARY" },
      { id: "EV-2", type: "INVOICE", refId: "INV-001", title: "Phoenix → Gemini invoice PHX/0211 (₹84L)", addedOn: "2026-05-08T09:22:00Z", addedBy: "U-003", classification: "PRIMARY" },
      { id: "EV-3", type: "INVOICE", refId: "INV-004", title: "Gemini → Phoenix invoice GEM/4401 (₹83.5L) — return leg", addedOn: "2026-05-08T09:23:00Z", addedBy: "U-003", classification: "PRIMARY" },
      { id: "EV-4", type: "RETURN", refId: "R-1", title: "Phoenix GSTR-3B Apr'26 — late filing, abnormal ITC ratio", addedOn: "2026-05-09T11:02:00Z", addedBy: "U-003", classification: "CORROBORATIVE" },
      { id: "EV-5", type: "NOTE", refId: "N-1", title: "Field visit memo — Peenya premises shared by 7 GSTINs", addedOn: "2026-05-10T15:30:00Z", addedBy: "U-003", classification: "CORROBORATIVE" },
    ],
    tasks: [
      { id: "TSK-1", title: "Issue summons under Sec 70 to Mahesh Variya", status: "IN_PROGRESS", assignee: "U-003", dueOn: "2026-05-25" },
      { id: "TSK-2", title: "Summon bank statements (HDFC, ICICI) u/s 70", status: "TODO", assignee: "U-003", dueOn: "2026-05-28" },
      { id: "TSK-3", title: "Draft DRC-01 — ITC reversal ₹59L", status: "DONE", assignee: "U-001", dueOn: "2026-05-18" },
      { id: "TSK-4", title: "Coordinate with Customs on shipping bill SB-2026-0492110", status: "TODO", assignee: "U-002", dueOn: "2026-05-30" },
    ],
    notes: [
      { id: "N-1", author: "U-003", createdOn: "2026-05-10T15:35:00Z", body: "Premises visit confirms only one operational entity at Plot 14. Remaining 7 GSTINs are paper. Photographs filed in evidence vault." },
      { id: "N-2", author: "U-001", createdOn: "2026-05-12T10:18:00Z", body: "ITC chain trace: Phoenix → Gemini → Phoenix forms closed loop of ₹16.7Cr across 4 months. No goods movement verified via FasTag." },
    ],
    noticeIds: ["NOT-1"],
  },
  {
    id: "CASE-2026-KA-RF-2210",
    title: "IGST export refund withholding — Phoenix Trading",
    status: "PENDING_ADJUDICATION",
    priority: "P1",
    alleged: "Fraudulent IGST refund claim of ₹1.29 Cr with circular ITC backing",
    exposure: 12_900_000,
    jurisdiction: "Bengaluru Refund Cell",
    lead: "U-002",
    createdOn: "2026-05-12T08:00:00Z",
    entities: ["29AABCP1029K1ZP"],
    evidence: [
      { id: "EV-10", type: "DOCUMENT", refId: "RFD-2026-IGST-44024", title: "Refund claim RFD-2026-IGST-44024", addedOn: "2026-05-12T08:05:00Z", addedBy: "U-002", classification: "PRIMARY" },
    ],
    tasks: [
      { id: "TSK-10", title: "Cross-verify shipping bill on ICEGATE", status: "DONE", assignee: "U-002", dueOn: "2026-05-14" },
      { id: "TSK-11", title: "Hearing before Adjudicating Authority", status: "TODO", assignee: "U-004", dueOn: "2026-07-05" },
    ],
    notes: [],
    noticeIds: [],
  },
  {
    id: "CASE-2026-KA-SU-3041",
    title: "Suspended GSTIN — downstream ITC unwinding (Sundar Mills)",
    status: "OPEN",
    priority: "P2",
    alleged: "ITC claimed by 11 downstream buyers post-suspension",
    exposure: 21_060_000,
    jurisdiction: "Bengaluru South Range II",
    lead: "U-001",
    createdOn: "2026-05-15T11:00:00Z",
    entities: ["29AALCS9912F1Z3", "29AAJCA0091P1ZK"],
    evidence: [
      { id: "EV-20", type: "TICKET", refId: "TKT-2026-04-1015", title: "Escalated reconciliation ticket", addedOn: "2026-05-15T11:02:00Z", addedBy: "U-001", classification: "PRIMARY" },
    ],
    tasks: [
      { id: "TSK-20", title: "Identify all downstream buyers and quantify ITC", status: "IN_PROGRESS", assignee: "U-001", dueOn: "2026-05-26" },
    ],
    notes: [],
    noticeIds: [],
  },
];

export const notices: Notice[] = [
  {
    id: "NOT-1",
    form: "DRC-01",
    caseId: "CASE-2026-KA-CR-1098",
    gstin: "29AABCP1029K1ZP",
    amount: 5_900_000,
    draftedBy: "U-001",
    draftedOn: "2026-05-18T14:00:00Z",
    status: "SENT",
    body: "You are hereby called upon to show cause as to why the Input Tax Credit of ₹59,00,000 (Rupees Fifty Nine Lakhs only) availed during the tax period April 2026 should not be denied/reversed under Section 74 of the CGST Act, 2017...",
  },
  {
    id: "NOT-2",
    form: "ASMT-10",
    caseId: "CASE-2026-KA-SU-3041",
    gstin: "29AAJCA0091P1ZK",
    amount: 840_000,
    draftedBy: "U-001",
    draftedOn: "2026-05-16T10:00:00Z",
    status: "DRAFT",
    body: "Discrepancies noted in the return filed by you for the tax period April 2026 are enumerated below. You are required to furnish your explanation...",
  },
];

export const alerts: Alert[] = [
  { id: "AL-1", severity: "critical", title: "Circular ITC chain confirmed", body: "Round-tripping pattern detected: Phoenix ↔ Gemini, ₹16.7 Cr looped.", gstin: "29AABCP1029K1ZP", caseId: "CASE-2026-KA-CR-1098", createdOn: "2026-05-19T08:14:00Z", read: false },
  { id: "AL-2", severity: "warning", title: "Refund clock: 12 days to statutory deadline", body: "RFD-2026-EXP-44021 — statutory 60-day window closing.", gstin: "29AAACG8821H1Z2", createdOn: "2026-05-20T09:00:00Z", read: false },
  { id: "AL-3", severity: "warning", title: "Suspended GSTIN issued invoice", body: "Sundar Mills (suspended on 2026-03-31) appears in 5 buyer GSTR-2B statements for Apr'26.", gstin: "29AALCS9912F1Z3", createdOn: "2026-05-21T11:32:00Z", read: false },
  { id: "AL-4", severity: "info", title: "New high-risk registrant", body: "Nova Chem (29ACMPN3318B1Z8) crossed risk threshold 60.", gstin: "29ACMPN3318B1Z8", createdOn: "2026-05-22T07:10:00Z", read: true },
];

export const watchlists: Watchlist[] = [
  { id: "WL-1", name: "Peenya colocation cluster", description: "GSTINs registered at Plot 14, Peenya Ph-II", ownerId: "U-003", gstins: ["29AABCP1029K1ZP", "29AAACG8821H1Z2"], rule: "address.matches('Plot 14, Peenya Industrial Area')", createdOn: "2026-05-08" },
  { id: "WL-2", name: "New high-ITC registrants <12mo", description: "Auto-populated; ITC/turnover > 60% AND age < 12 months", ownerId: "U-005", gstins: ["29ACMPN3318B1Z8"], rule: "age_months < 12 AND itc_ratio > 0.6", createdOn: "2026-04-12" },
  { id: "WL-3", name: "Suspended-but-active suppliers", description: "Cancelled/suspended GSTINs whose buyers continue ITC", ownerId: "U-001", gstins: ["29AALCS9912F1Z3"], rule: "status IN ('SUSPENDED','CANCELLED') AND downstream_itc_30d > 0", createdOn: "2026-05-01" },
];

export const auditTrail: AuditEntry[] = [
  { id: "AT-1", actor: "U-003", action: "CASE_CREATED", target: "CASE-2026-KA-CR-1098", targetType: "CASE", timestamp: "2026-05-08T09:14:00Z", meta: "Created from ticket TKT-2026-04-1011" },
  { id: "AT-2", actor: "U-003", action: "EVIDENCE_ADDED", target: "CASE-2026-KA-CR-1098", targetType: "CASE", timestamp: "2026-05-08T09:22:00Z", meta: "Added invoice INV-001 (PRIMARY)" },
  { id: "AT-3", actor: "U-001", action: "NOTICE_DRAFTED", target: "NOT-1", targetType: "NOTICE", timestamp: "2026-05-18T14:00:00Z", meta: "DRC-01 — ₹59L ITC reversal" },
  { id: "AT-4", actor: "U-004", action: "NOTICE_APPROVED", target: "NOT-1", targetType: "NOTICE", timestamp: "2026-05-18T17:42:00Z" },
  { id: "AT-5", actor: "U-002", action: "REFUND_WITHHELD", target: "RFD-2026-IGST-44024", targetType: "REFUND", timestamp: "2026-05-12T10:00:00Z", meta: "Linked to CASE-2026-KA-RF-2210" },
];
