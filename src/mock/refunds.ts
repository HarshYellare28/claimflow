import type { RefundClaim, RiskBand } from "@/lib/types";

const band = (s: number): RiskBand =>
  s >= 80 ? "critical" : s >= 60 ? "high" : s >= 35 ? "medium" : "low";

const checklist = (items: string[]) =>
  items.map((label, i) => ({ id: `c${i}`, label, done: i < items.length - 2 }));

export const refundClaims: RefundClaim[] = [
  {
    id: "RFD-2026-EXP-44021",
    gstin: "29AAACG8821H1Z2",
    type: "EXPORT_LUT",
    amount: 8_743_000,
    period: "2026-Q1",
    filedOn: "2026-05-20",
    status: "UNDER_REVIEW",
    riskBand: band(78),
    shippingBills: ["SB-2026-0491234", "SB-2026-0491235", "SB-2026-0491401"],
    checklist: checklist([
      "Shipping bill cross-verified with ICEGATE",
      "Foreign exchange realisation (BRC) on record",
      "Supplier ITC trail validated",
      "GSTR-1 vs shipping bill quantity match",
      "Bank account pre-validation (PFMS)",
      "Anti-evasion alert clearance",
    ]),
  },
  {
    id: "RFD-2026-EXP-44022",
    gstin: "29AAACB1100K1ZA",
    type: "EXPORT_LUT",
    amount: 41_200_000,
    period: "2026-Q1",
    filedOn: "2026-05-02",
    status: "SANCTIONED",
    riskBand: "low",
    shippingBills: ["SB-2026-0491502"],
    checklist: checklist([
      "Shipping bill cross-verified with ICEGATE",
      "BRC realised within timelines",
      "Bank account pre-validation",
    ]),
  },
  {
    id: "RFD-2026-INV-44023",
    gstin: "29AAJCA0091P1ZK",
    type: "INVERTED_DUTY",
    amount: 4_120_000,
    period: "2026-Q1",
    filedOn: "2026-05-28",
    status: "PENDING",
    riskBand: "medium",
    checklist: checklist([
      "Inverted duty formula computation",
      "Input tax credit eligibility",
      "Output supply rate verification",
      "Unutilised ITC reconciliation",
    ]),
  },
  {
    id: "RFD-2026-IGST-44024",
    gstin: "29AABCP1029K1ZP",
    type: "IGST_EXPORT",
    amount: 12_900_000,
    period: "2026-Q1",
    filedOn: "2026-05-06",
    status: "WITHHELD",
    riskBand: "critical",
    shippingBills: ["SB-2026-0492110"],
    checklist: checklist([
      "Shipping bill cross-verified — DISCREPANCY",
      "BRC pending — flagged",
      "Supplier ITC trail — circular invoicing detected",
      "GSTR-1 quantity match — failed",
    ]),
  },
  {
    id: "RFD-2026-EXC-44025",
    gstin: "29AAFCS4419K1ZQ",
    type: "EXCESS_BALANCE",
    amount: 1_840_000,
    period: "2026-Q1",
    filedOn: "2026-06-05",
    status: "PENDING",
    riskBand: "low",
    checklist: checklist([
      "Ledger balance verification",
      "Liability set-off check",
    ]),
  },
];
