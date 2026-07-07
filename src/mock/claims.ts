import type { RiskBand } from "@/lib/types";

export type ClaimStatus =
  | "PENDING_REVIEW"
  | "AUTO_APPROVED"
  | "APPROVED"
  | "REJECTED"
  | "CLARIFICATION"
  | "ESCALATED";

export type ClaimType = "ITC" | "REFUND" | "INV_DUTY";

export type DocType = "INVOICE" | "GSTR3B" | "GSTR1" | "BANK_STMT" | "SHIPPING_BILL" | "BRC" | "OTHER";

export interface ExtractedField {
  key: string;
  value: string;
  confidence: number; // 0-100
  verified: boolean;
}

export interface ClaimDocument {
  id: string;
  type: DocType;
  fileName: string;
  fileSize: number; // bytes
  pages: number;
  uploadedOn: string;
  ocrStatus: "PENDING" | "PROCESSING" | "DONE" | "FAILED";
  ocrConfidence: number;
  qualityScore: number;
  flags: string[];
  extracted: ExtractedField[];
}

export type RuleStatus = "PENDING" | "RUNNING" | "PASS" | "FAIL" | "WARN";

export interface ClaimRuleResult {
  ruleId: string;
  category: "Basic" | "Document" | "Cross-match" | "Anomaly";
  severity: "Low" | "Medium" | "High" | "Critical";
  name: string;
  detail: string;
  expected?: string;
  observed?: string;
  weight: number;
  status: RuleStatus;
  overridden?: boolean;
  overrideReason?: string;
}

export interface ClaimTimelineEvent {
  id: string;
  ts: string;
  actor: string;
  action: string;
  detail?: string;
}

export interface ClaimComment {
  id: string;
  author: string;
  ts: string;
  body: string;
}

export interface Claim {
  id: string;
  gstin: string;
  taxpayerName: string;
  address: string;
  businessType: string;
  type: ClaimType;
  amount: number;
  taxPeriod: string;
  submittedOn: string;
  status: ClaimStatus;
  riskScore: number;
  riskBand: RiskBand;
  assignee: string;
  slaDeadline: string;
  complianceScore: number;
  documents: ClaimDocument[];
  rules: ClaimRuleResult[];
  timeline: ClaimTimelineEvent[];
  comments: ClaimComment[];
}

const band = (s: number): RiskBand =>
  s >= 75 ? "critical" : s >= 55 ? "high" : s >= 30 ? "medium" : "low";

const hoursFromNow = (h: number) =>
  new Date(Date.now() + h * 3600 * 1000).toISOString();
const daysAgo = (d: number) =>
  new Date(Date.now() - d * 86400 * 1000).toISOString();

const ef = (k: string, v: string, c: number, ok = true): ExtractedField => ({
  key: k, value: v, confidence: c, verified: ok && c >= 90,
});

const makeDocs = (seed: string, amount: number): ClaimDocument[] => [
  {
    id: `${seed}-D1`,
    type: "INVOICE",
    fileName: `Invoice_${seed}.pdf`,
    fileSize: 245600,
    pages: 2,
    uploadedOn: daysAgo(3),
    ocrStatus: "DONE",
    ocrConfidence: 94,
    qualityScore: 88,
    flags: [],
    extracted: [
      ef("Invoice Number", `INV/2026/${seed.slice(-4)}`, 98),
      ef("Invoice Date", "15-Apr-2026", 95),
      ef("Supplier Name", "ABC Industries Pvt Ltd", 97),
      ef("Supplier GSTIN", "29ABCDE1234F1Z5", 89, false),
      ef("Taxable Amount", `₹${Math.round(amount / 1.18).toLocaleString("en-IN")}`, 92),
      ef("CGST (9%)", `₹${Math.round((amount - amount / 1.18) / 2).toLocaleString("en-IN")}`, 93),
      ef("SGST (9%)", `₹${Math.round((amount - amount / 1.18) / 2).toLocaleString("en-IN")}`, 93),
      ef("Total Amount", `₹${amount.toLocaleString("en-IN")}`, 96),
      ef("Payment Terms", "Net 30 Days", 78, false),
    ],
  },
  {
    id: `${seed}-D2`,
    type: "GSTR3B",
    fileName: `GSTR-3B_${seed}.pdf`,
    fileSize: 138400,
    pages: 4,
    uploadedOn: daysAgo(3),
    ocrStatus: "DONE",
    ocrConfidence: 91,
    qualityScore: 92,
    flags: [],
    extracted: [
      ef("Return Period", "Apr 2026", 99),
      ef("Total ITC Claimed", `₹${amount.toLocaleString("en-IN")}`, 95),
      ef("Filing Date", "20-May-2026", 96),
    ],
  },
  {
    id: `${seed}-D3`,
    type: "BANK_STMT",
    fileName: `BankStatement_${seed}.pdf`,
    fileSize: 412300,
    pages: 6,
    uploadedOn: daysAgo(3),
    ocrStatus: "DONE",
    ocrConfidence: 87,
    qualityScore: 76,
    flags: ["Low resolution scan (150 DPI)"],
    extracted: [
      ef("Account Number", "XXXX-XXXX-7821", 92),
      ef("Transaction Ref", "TXN987654321", 88, false),
      ef("Amount Debited", `₹${amount.toLocaleString("en-IN")}`, 90),
      ef("Transaction Date", "18-Apr-2026", 86, false),
    ],
  },
];

const makeRules = (riskScore: number): ClaimRuleResult[] => {
  const failHeavy = riskScore >= 70;
  const mediumRisk = riskScore >= 40 && riskScore < 70;
  return [
    // Basic
    { ruleId: "R-001", category: "Basic", severity: "Low", name: "GSTIN Format Valid", detail: "Pattern matches standard 15-char GSTIN", weight: 2, status: "PASS" },
    { ruleId: "R-002", category: "Basic", severity: "Low", name: "Tax Period Valid", detail: "Within permissible claim window", weight: 2, status: "PASS" },
    { ruleId: "R-003", category: "Basic", severity: "Medium", name: "Claim Amount Threshold", detail: "Auto-clearance limit ₹10,00,000", expected: "≤ ₹10,00,000", observed: "₹15,00,000", weight: 8, status: failHeavy ? "FAIL" : "PASS" },
    { ruleId: "R-004", category: "Basic", severity: "Low", name: "Taxpayer Registration Active", detail: "GSTIN status check on GSTN portal", weight: 3, status: "PASS" },
    // Document
    { ruleId: "R-010", category: "Document", severity: "Medium", name: "Invoice Signature Detected", detail: "Authorized signatory signature presence", weight: 5, status: failHeavy ? "WARN" : "PASS" },
    { ruleId: "R-011", category: "Document", severity: "Low", name: "Invoice Date Valid", detail: "15-Apr-2026 within tax period", weight: 3, status: "PASS" },
    { ruleId: "R-012", category: "Document", severity: "High", name: "Document Quality Check", detail: "Manipulation / tampering detection", weight: 10, status: "PASS" },
    { ruleId: "R-013", category: "Document", severity: "High", name: "Duplicate Invoice Detection", detail: "Checksum match against last 12 months", weight: 12, status: failHeavy ? "FAIL" : "PASS" },
    // Cross-match
    { ruleId: "R-030", category: "Cross-match", severity: "High", name: "GSTR-1 Invoice Amount Match", detail: "Supplier filing vs claimed amount", expected: "₹1,50,000", observed: failHeavy ? "₹1,45,000" : "₹1,50,000", weight: 15, status: failHeavy ? "FAIL" : "PASS" },
    { ruleId: "R-031", category: "Cross-match", severity: "Medium", name: "Bank Transaction Matched", detail: "Payment trace via UTR", weight: 8, status: mediumRisk ? "WARN" : "PASS" },
    { ruleId: "R-032", category: "Cross-match", severity: "High", name: "Supplier Compliance Rating", detail: "Supplier GSTR-3B filing on time", weight: 10, status: failHeavy ? "FAIL" : "PASS" },
    { ruleId: "R-033", category: "Cross-match", severity: "Medium", name: "ITC Ledger Reconciliation", detail: "2B vs 3B variance (Rule 88D)", weight: 8, status: "PASS" },
    // Anomaly
    { ruleId: "R-050", category: "Anomaly", severity: "Medium", name: "Unusual Claim Pattern", detail: "Frequency vs taxpayer baseline", weight: 6, status: mediumRisk || failHeavy ? "WARN" : "PASS" },
    { ruleId: "R-051", category: "Anomaly", severity: "High", name: "Circular Invoicing Detection", detail: "Network analysis on supplier-buyer graph", weight: 14, status: failHeavy ? "FAIL" : "PASS" },
    { ruleId: "R-052", category: "Anomaly", severity: "Critical", name: "Shell Entity Linkage", detail: "Shared address / director / bank account", weight: 18, status: riskScore >= 85 ? "FAIL" : "PASS" },
    { ruleId: "R-053", category: "Anomaly", severity: "Medium", name: "Geographic Anomaly", detail: "Supplier and buyer state mismatch pattern", weight: 5, status: "PASS" },
  ];
};

const makeTimeline = (id: string, status: ClaimStatus): ClaimTimelineEvent[] => {
  const base: ClaimTimelineEvent[] = [
    { id: `${id}-T1`, ts: daysAgo(3), actor: "system", action: "Return flagged by risk engine (scrutiny selection)" },
    { id: `${id}-T2`, ts: daysAgo(3), actor: "system", action: "Documents queued for OCR processing" },
    { id: `${id}-T3`, ts: daysAgo(2.9), actor: "system", action: "OCR extraction completed", detail: "3 documents · avg 91% confidence" },
    { id: `${id}-T4`, ts: daysAgo(2.9), actor: "system", action: "Rule engine triggered", detail: "16 rules evaluated" },
    { id: `${id}-T5`, ts: daysAgo(2.5), actor: "U-001", action: "Assigned to officer", detail: "Aarti Deshpande" },
  ];
  if (status === "CLARIFICATION") base.push({ id: `${id}-T6`, ts: daysAgo(1), actor: "U-001", action: "ASMT-10 issued", detail: "Supplier GSTIN verification sought" });
  if (status === "APPROVED") base.push({ id: `${id}-T6`, ts: daysAgo(0.2), actor: "U-001", action: "Explanation accepted — proceedings dropped", detail: "Closure memo recorded (ASMT-12)" });
  if (status === "REJECTED") base.push({ id: `${id}-T6`, ts: daysAgo(0.5), actor: "U-001", action: "SCN recommended (DRC-01A)", detail: "GSTR-1 mismatch beyond tolerance" });
  if (status === "ESCALATED") base.push({ id: `${id}-T6`, ts: daysAgo(0.8), actor: "U-001", action: "Escalated to Senior Officer", detail: "Amount exceeds officer limit" });
  return base.reverse();
};

const seed = [
  { type: "ITC" as ClaimType, amount: 1_18_000, risk: 22, status: "AUTO_APPROVED" as ClaimStatus, name: "Bharat Steel Traders" },
  { type: "REFUND" as ClaimType, amount: 8_74_000, risk: 78, status: "PENDING_REVIEW" as ClaimStatus, name: "Sundar Exports LLP" },
  { type: "ITC" as ClaimType, amount: 15_00_000, risk: 65, status: "PENDING_REVIEW" as ClaimStatus, name: "MetroParts Pvt Ltd" },
  { type: "INV_DUTY" as ClaimType, amount: 4_25_000, risk: 18, status: "APPROVED" as ClaimStatus, name: "Krishna Agro Inputs" },
  { type: "REFUND" as ClaimType, amount: 41_20_000, risk: 88, status: "ESCALATED" as ClaimStatus, name: "Globe Logistics India" },
  { type: "ITC" as ClaimType, amount: 2_67_500, risk: 12, status: "AUTO_APPROVED" as ClaimStatus, name: "Vidya Textiles" },
  { type: "REFUND" as ClaimType, amount: 12_90_000, risk: 92, status: "REJECTED" as ClaimStatus, name: "Skyline Trading Co" },
  { type: "ITC" as ClaimType, amount: 5_50_000, risk: 45, status: "CLARIFICATION" as ClaimStatus, name: "Hindustan Polymers" },
  { type: "REFUND" as ClaimType, amount: 18_75_000, risk: 58, status: "PENDING_REVIEW" as ClaimStatus, name: "Eastern Cargo Movers" },
  { type: "ITC" as ClaimType, amount: 95_000, risk: 8, status: "AUTO_APPROVED" as ClaimStatus, name: "Rohit Auto Spares" },
  { type: "INV_DUTY" as ClaimType, amount: 3_15_000, risk: 28, status: "APPROVED" as ClaimStatus, name: "Patel Pharma Distributors" },
  { type: "ITC" as ClaimType, amount: 6_80_000, risk: 72, status: "PENDING_REVIEW" as ClaimStatus, name: "NexGen Electronics" },
  { type: "REFUND" as ClaimType, amount: 22_40_000, risk: 35, status: "PENDING_REVIEW" as ClaimStatus, name: "Coromandel Marine Foods" },
  { type: "ITC" as ClaimType, amount: 1_45_000, risk: 15, status: "AUTO_APPROVED" as ClaimStatus, name: "Saraswati Stationers" },
  { type: "ITC" as ClaimType, amount: 9_50_000, risk: 52, status: "CLARIFICATION" as ClaimStatus, name: "DeepBlue Chemicals" },
];

export const claims: Claim[] = seed.map((s, i) => {
  const id = `CLM-2026-${(1234 + i).toString().padStart(7, "0")}`;
  const gstin = `29${["AAACG", "AAACB", "AAJCA", "AABCP", "AAFCS"][i % 5]}${1000 + i}${"HKPQR"[i % 5]}1Z${i % 10}`;
  return {
    id,
    gstin,
    taxpayerName: s.name,
    address: `${100 + i}, MG Road, ${["Bangalore", "Mysore", "Hubli", "Mangalore"][i % 4]} - 56000${i % 9}`,
    businessType: ["Manufacturing", "Trading", "Services", "Export"][i % 4],
    type: s.type,
    amount: s.amount,
    taxPeriod: ["2026-03", "2026-04", "2026-05"][i % 3],
    submittedOn: daysAgo(3 + (i % 7)),
    status: s.status,
    riskScore: s.risk,
    riskBand: band(s.risk),
    assignee: ["U-001", "U-002", "U-001", "U-004"][i % 4],
    slaDeadline: hoursFromNow(24 - i * 2),
    complianceScore: Math.max(40, 100 - s.risk - (i % 5) * 3),
    documents: makeDocs(id.slice(-4), s.amount),
    rules: makeRules(s.risk),
    timeline: makeTimeline(id, s.status),
    comments: i % 3 === 0
      ? [{ id: `${id}-C1`, author: "U-001", ts: daysAgo(1), body: "Requested additional bank statement clarification from taxpayer." }]
      : [],
  };
});

export const claimById = (id: string) => claims.find((c) => c.id === id);

export const claimStatusTone = (s: ClaimStatus): "success" | "warning" | "danger" | "info" | "neutral" => {
  switch (s) {
    case "APPROVED":
    case "AUTO_APPROVED": return "success";
    case "REJECTED": return "danger";
    case "CLARIFICATION":
    case "ESCALATED": return "warning";
    case "PENDING_REVIEW": return "info";
    default: return "neutral";
  }
};

export const claimStatusLabel: Record<ClaimStatus, string> = {
  PENDING_REVIEW: "Under Scrutiny",
  AUTO_APPROVED: "Auto-Cleared",
  APPROVED: "Accepted · Dropped",
  REJECTED: "SCN Recommended",
  CLARIFICATION: "ASMT-10 Issued",
  ESCALATED: "Escalated",
};
