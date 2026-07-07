import type { Invoice, Return, ReconciliationTicket, RiskBand } from "@/lib/types";

const band = (s: number): RiskBand =>
  s >= 80 ? "critical" : s >= 60 ? "high" : s >= 35 ? "medium" : "low";

export const returns: Return[] = [
  { id: "R-1", gstin: "29AABCP1029K1ZP", type: "GSTR-3B", period: "2026-04", filedOn: "2026-05-22", turnoverDeclared: 28_400_000, taxPaid: 1_316_000, lateFiling: true },
  { id: "R-2", gstin: "29AABCP1029K1ZP", type: "GSTR-1", period: "2026-04", filedOn: "2026-05-12", turnoverDeclared: 31_200_000, taxPaid: 0, lateFiling: false },
  { id: "R-3", gstin: "29AABCP1029K1ZP", type: "GSTR-2B", period: "2026-04", filedOn: "2026-05-14", turnoverDeclared: 0, taxPaid: 0, lateFiling: false },
  { id: "R-4", gstin: "29AAACG8821H1Z2", type: "GSTR-3B", period: "2026-04", filedOn: "2026-05-20", turnoverDeclared: 18_900_000, taxPaid: 0, lateFiling: false },
  { id: "R-5", gstin: "29AAFCS4419K1ZQ", type: "GSTR-3B", period: "2026-04", filedOn: "2026-05-09", turnoverDeclared: 102_400_000, taxPaid: 18_200_000, lateFiling: false },
  { id: "R-6", gstin: "29AAACB1100K1ZA", type: "GSTR-3B", period: "2026-04", filedOn: "2026-05-08", turnoverDeclared: 412_000_000, taxPaid: 71_900_000, lateFiling: false },
  { id: "R-7", gstin: "29ACMPN3318B1Z8", type: "GSTR-3B", period: "2026-04", filedOn: "2026-05-21", turnoverDeclared: 8_900_000, taxPaid: 410_000, lateFiling: true },
];

export const invoices: Invoice[] = [
  { id: "INV-001", supplierGstin: "29AABCP1029K1ZP", recipientGstin: "29AAACG8821H1Z2", invoiceNumber: "PHX/0211", invoiceDate: "2026-04-04", taxableValue: 8_400_000, igst: 1_512_000, cgst: 0, sgst: 0, status: "MISMATCH" },
  { id: "INV-002", supplierGstin: "29AABCP1029K1ZP", recipientGstin: "29ACMPN3318B1Z8", invoiceNumber: "PHX/0212", invoiceDate: "2026-04-07", taxableValue: 2_100_000, igst: 0, cgst: 189_000, sgst: 189_000, status: "MISSING_IN_2B" },
  { id: "INV-003", supplierGstin: "29AAFCS4419K1ZQ", recipientGstin: "29AAJCA0091P1ZK", invoiceNumber: "SRP/9912", invoiceDate: "2026-04-12", taxableValue: 4_810_000, igst: 0, cgst: 432_900, sgst: 432_900, status: "MATCHED" },
  { id: "INV-004", supplierGstin: "29AAACG8821H1Z2", recipientGstin: "29AABCP1029K1ZP", invoiceNumber: "GEM/4401", invoiceDate: "2026-04-18", taxableValue: 8_350_000, igst: 1_503_000, cgst: 0, sgst: 0, status: "MISMATCH" },
  { id: "INV-005", supplierGstin: "29AALCS9912F1Z3", recipientGstin: "29AAJCA0091P1ZK", invoiceNumber: "SUN/0091", invoiceDate: "2026-04-22", taxableValue: 1_180_000, igst: 0, cgst: 106_200, sgst: 106_200, status: "MISSING_IN_3B" },
  { id: "INV-006", supplierGstin: "29AAACB1100K1ZA", recipientGstin: "29AAFCS4419K1ZQ", invoiceNumber: "BST/77129", invoiceDate: "2026-04-25", taxableValue: 9_800_000, igst: 0, cgst: 882_000, sgst: 882_000, status: "MATCHED" },
];

const t = (
  id: string,
  gstin: string,
  type: ReconciliationTicket["mismatchType"],
  amount: number,
  status: ReconciliationTicket["status"],
  score: number,
  daysOld: number,
  summary: string,
  invoiceIds: string[] = [],
): ReconciliationTicket => ({
  id,
  gstin,
  period: "2026-04",
  mismatchType: type,
  amount,
  riskBand: band(score),
  status,
  assignedTo: "U-001",
  createdOn: new Date(Date.now() - daysOld * 86400_000).toISOString(),
  dueOn: new Date(Date.now() + (7 - daysOld) * 86400_000).toISOString(),
  invoiceIds,
  summary,
});

export const reconciliationTickets: ReconciliationTicket[] = [
  t("TKT-2026-04-1011", "29AABCP1029K1ZP", "ITC_2B_VS_3B", 3_015_000, "OPEN", 86, 2,
    "DRC-01C intimation candidate — ITC in 3B exceeds GSTR-2B by ₹30.15 L. Supplier Gemini Exports invoiced ₹83.5L but entry not reflected in GSTR-2B.",
    ["INV-001", "INV-004"]),
  t("TKT-2026-04-1012", "29AABCP1029K1ZP", "OUTWARD_GSTR1_VS_3B", 2_800_000, "IN_REVIEW", 72, 5,
    "DRC-01B intimation candidate — outward supplies in GSTR-1 exceed 3B by ₹28L. Possible under-reporting of tax liability.",
    ["INV-002"]),
  t("TKT-2026-04-1013", "29AAACG8821H1Z2", "EWB_VS_INVOICE", 1_503_000, "OPEN", 78, 1,
    "12 e-way bills generated without preceding tax invoice in same period.",
    ["INV-004"]),
  t("TKT-2026-04-1014", "29ACMPN3318B1Z8", "TURNOVER_VS_FILING", 8_490_000, "OPEN", 64, 3,
    "Turnover declared in 3B (₹84.9L) inconsistent with bank credit signals from data-share feed (~₹4.2Cr).",
    []),
  t("TKT-2026-04-1015", "29AALCS9912F1Z3", "ITC_2B_VS_3B", 2_106_000, "ESCALATED", 71, 8,
    "Suspended GSTIN — downstream buyers continued claiming ITC for invoices post-suspension date.",
    ["INV-005"]),
  t("TKT-2026-04-1016", "29AAJCA0091P1ZK", "ITC_2B_VS_3B", 840_000, "OPEN", 33, 4,
    "Minor ITC mismatch — possible vendor late-filing; rec recommendation: auto-resolve after 15-day buffer.",
    []),
  t("TKT-2026-04-1017", "29AAFCS4419K1ZQ", "ITC_2B_VS_3B", 412_000, "RESOLVED", 22, 12,
    "Resolved — supplier amended GSTR-1, reconciled within tolerance.",
    ["INV-003"]),
  t("TKT-2026-04-1018", "29AABCV2210M2ZN", "EWB_VS_INVOICE", 1_220_000, "IN_REVIEW", 41, 2,
    "Vehicle KA01AB1234 logged in 41 e-way bills this month — physical capacity inconsistent.",
    []),
  t("TKT-2026-04-1019", "29AABCP1029K1ZP", "TURNOVER_VS_FILING", 5_900_000, "NOTICE_ISSUED", 86, 14,
    "DRC-01A intimation served; response unsatisfactory — DRC-01 SCN issued u/s 74 for ITC reversal of ₹59L (circular invoicing chain).",
    ["INV-001", "INV-004"]),
  t("TKT-2026-04-1020", "29AAACB1100K1ZA", "ITC_2B_VS_3B", 218_000, "OPEN", 14, 1,
    "Trivial mismatch — well within tolerance; flagged for monitoring only.",
    ["INV-006"]),
];
