export type RiskBand = "low" | "medium" | "high" | "critical";

export type Role =
  | "L1_OFFICER"
  | "REFUND_OFFICER"
  | "FRAUD_INVESTIGATOR"
  | "SUPERVISOR"
  | "COMMISSIONER";

export interface User {
  id: string;
  name: string;
  role: Role;
  designation: string;
  jurisdiction: string;
  initials: string;
}

export interface Entity {
  gstin: string;
  legalName: string;
  tradeName: string;
  pan: string;
  state: string;
  city: string;
  address: string;
  entityType: string;
  registrationDate: string;
  status: "ACTIVE" | "CANCELLED" | "SUSPENDED" | "PROVISIONAL";
  turnoverFY26: number;
  riskScore: number; // 0-100
  riskBand: RiskBand;
  riskFactors: { factor: string; contribution: number; note: string }[];
  directors: string[];
  bankAccounts: { ifsc: string; accountNumber: string; bankName: string }[];
  relatedGstins: string[]; // shared address / director / bank
  watchlisted: boolean;
}

export interface Return {
  id: string;
  gstin: string;
  type: "GSTR-1" | "GSTR-3B" | "GSTR-2A" | "GSTR-2B" | "GSTR-9";
  period: string; // 2025-04
  filedOn: string | null;
  turnoverDeclared: number;
  taxPaid: number;
  lateFiling: boolean;
}

export interface Invoice {
  id: string;
  supplierGstin: string;
  recipientGstin: string;
  invoiceNumber: string;
  invoiceDate: string;
  taxableValue: number;
  igst: number;
  cgst: number;
  sgst: number;
  status: "MATCHED" | "MISMATCH" | "MISSING_IN_2B" | "MISSING_IN_3B";
}

export interface ReconciliationTicket {
  id: string;
  gstin: string;
  period: string;
  mismatchType:
    | "ITC_2B_VS_3B"
    | "OUTWARD_GSTR1_VS_3B"
    | "EWB_VS_INVOICE"
    | "TURNOVER_VS_FILING";
  amount: number;
  riskBand: RiskBand;
  status: "OPEN" | "IN_REVIEW" | "ESCALATED" | "RESOLVED" | "NOTICE_ISSUED";
  assignedTo: string;
  createdOn: string;
  dueOn: string;
  invoiceIds: string[];
  summary: string;
  caseId?: string;
}

export interface RefundClaim {
  id: string;
  gstin: string;
  type: "EXPORT_LUT" | "IGST_EXPORT" | "INVERTED_DUTY" | "EXCESS_BALANCE";
  amount: number;
  period: string;
  filedOn: string;
  status: "PENDING" | "UNDER_REVIEW" | "SANCTIONED" | "WITHHELD" | "REJECTED";
  riskBand: RiskBand;
  shippingBills?: string[];
  checklist: { id: string; label: string; done: boolean }[];
  caseId?: string;
}

export interface CaseEvidence {
  id: string;
  type: "INVOICE" | "RETURN" | "TICKET" | "EWB" | "BANK_STMT" | "NOTE" | "DOCUMENT";
  refId: string;
  title: string;
  addedOn: string;
  addedBy: string;
  classification: "PRIMARY" | "CORROBORATIVE" | "BACKGROUND";
}

export interface CaseTask {
  id: string;
  title: string;
  status: "TODO" | "IN_PROGRESS" | "DONE";
  assignee: string;
  dueOn: string;
}

export interface CaseNote {
  id: string;
  author: string;
  createdOn: string;
  body: string;
}

export interface Case {
  id: string;
  title: string;
  status: "OPEN" | "ACTIVE" | "ESCALATED" | "PENDING_ADJUDICATION" | "CLOSED";
  priority: "P1" | "P2" | "P3";
  alleged: string;
  exposure: number;
  jurisdiction: string;
  lead: string;
  createdOn: string;
  entities: string[]; // gstins
  evidence: CaseEvidence[];
  tasks: CaseTask[];
  notes: CaseNote[];
  noticeIds: string[];
}

export interface Notice {
  id: string;
  form: "DRC-01" | "ASMT-10" | "DRC-22" | "ADT-01";
  caseId: string;
  gstin: string;
  amount: number;
  draftedBy: string;
  draftedOn: string;
  status: "DRAFT" | "SENT" | "ACKNOWLEDGED" | "RESPONDED" | "CLOSED";
  body: string;
}

export interface Watchlist {
  id: string;
  name: string;
  description: string;
  ownerId: string;
  gstins: string[];
  rule: string;
  createdOn: string;
}

export interface Alert {
  id: string;
  severity: "info" | "warning" | "critical";
  title: string;
  body: string;
  gstin?: string;
  caseId?: string;
  createdOn: string;
  read: boolean;
}

export interface AuditEntry {
  id: string;
  actor: string;
  action: string;
  target: string;
  targetType: "CASE" | "ENTITY" | "TICKET" | "REFUND" | "NOTICE";
  timestamp: string;
  meta?: string;
}
