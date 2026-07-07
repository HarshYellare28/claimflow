export interface RuleDef {
  id: string;
  name: string;
  category: "Basic" | "Document" | "Cross-match" | "Anomaly" | "Sector";
  severity: "Low" | "Medium" | "High" | "Critical";
  description: string;
  config: { label: string; value: string }[];
  weight: number;
  active: boolean;
  applied: number;
  failed: number;
  overridden: number;
}

export const ruleLibrary: RuleDef[] = [
  { id: "R-001", name: "GSTIN Format Valid", category: "Basic", severity: "Low", description: "Verifies 15-character GSTIN format and check digit.", config: [{ label: "Pattern", value: "[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z]{1}[1-9A-Z]{1}Z[0-9A-Z]{1}" }, { label: "Weight", value: "2 pts" }], weight: 2, active: true, applied: 12480, failed: 4, overridden: 0 },
  { id: "R-002", name: "Tax Period Valid", category: "Basic", severity: "Low", description: "Ensures claim falls within permissible filing window.", config: [{ label: "Window", value: "≤ 2 years" }], weight: 2, active: true, applied: 12480, failed: 18, overridden: 2 },
  { id: "R-003", name: "Claim Amount Threshold", category: "Basic", severity: "Medium", description: "Routes claims above auto-clearance limit to officer scrutiny.", config: [{ label: "Auto-clear limit", value: "₹10,00,000" }, { label: "Action", value: "Flag" }], weight: 8, active: true, applied: 12480, failed: 1245, overridden: 0 },
  { id: "R-004", name: "Taxpayer Registration Active", category: "Basic", severity: "Low", description: "GSTN registration status check.", config: [{ label: "Source", value: "GSTN API" }], weight: 3, active: true, applied: 12480, failed: 22, overridden: 0 },
  { id: "R-010", name: "Invoice Signature Detected", category: "Document", severity: "Medium", description: "Authorized signatory signature presence via vision model.", config: [{ label: "Confidence", value: "≥ 70%" }], weight: 5, active: true, applied: 8420, failed: 412, overridden: 18 },
  { id: "R-011", name: "Invoice Date Valid", category: "Document", severity: "Low", description: "Invoice date falls within tax period.", config: [{ label: "Tolerance", value: "±15 days" }], weight: 3, active: true, applied: 8420, failed: 76, overridden: 3 },
  { id: "R-012", name: "Document Quality Check", category: "Document", severity: "High", description: "Image manipulation detection — font, metadata, ELA.", config: [{ label: "Threshold", value: "Quality ≥ 60" }], weight: 10, active: true, applied: 8420, failed: 64, overridden: 8 },
  { id: "R-013", name: "Duplicate Invoice Detection", category: "Document", severity: "High", description: "Perceptual hash + checksum across last 12 months.", config: [{ label: "Similarity", value: "≥ 85%" }], weight: 12, active: true, applied: 8420, failed: 31, overridden: 1 },
  { id: "R-030", name: "GSTR-1 Invoice Amount Match", category: "Cross-match", severity: "High", description: "Validates claimed amount against supplier's GSTR-1.", config: [{ label: "Variance tolerance", value: "2%" }, { label: "Auto-reject", value: "> 10%" }], weight: 15, active: true, applied: 8450, failed: 324, overridden: 12 },
  { id: "R-031", name: "Bank Transaction Matched", category: "Cross-match", severity: "Medium", description: "UTR / NEFT trace to supplier account.", config: [{ label: "Source", value: "PFMS" }], weight: 8, active: true, applied: 6230, failed: 187, overridden: 4 },
  { id: "R-032", name: "Supplier Compliance Rating", category: "Cross-match", severity: "High", description: "Supplier GSTR-3B filing record over last 12 months.", config: [{ label: "Min rating", value: "B+" }], weight: 10, active: true, applied: 6230, failed: 254, overridden: 6 },
  { id: "R-033", name: "GSTR-2B vs 3B Reconciliation", category: "Cross-match", severity: "Medium", description: "ITC claimed in 3B vs GSTR-2B statement per Rule 88D; excess flags a DRC-01C intimation.", config: [{ label: "Threshold", value: "5%" }], weight: 8, active: true, applied: 6230, failed: 142, overridden: 2 },
  { id: "R-050", name: "Unusual Claim Pattern", category: "Anomaly", severity: "Medium", description: "Frequency outlier vs taxpayer baseline.", config: [{ label: "Sigma", value: "3σ" }], weight: 6, active: true, applied: 12480, failed: 89, overridden: 11 },
  { id: "R-051", name: "Circular Invoicing Detection", category: "Anomaly", severity: "High", description: "Network graph analysis of supplier-buyer cycles.", config: [{ label: "Depth", value: "5 hops" }], weight: 14, active: true, applied: 12480, failed: 41, overridden: 3 },
  { id: "R-052", name: "Shell Entity Linkage", category: "Anomaly", severity: "Critical", description: "Shared address, director, or bank account with flagged entity.", config: [{ label: "Linkage score", value: "≥ 0.7" }], weight: 18, active: true, applied: 12480, failed: 18, overridden: 0 },
  { id: "R-053", name: "Geographic Anomaly", category: "Anomaly", severity: "Medium", description: "Supplier-buyer state combination unusual for sector.", config: [{ label: "Z-score", value: "≥ 2" }], weight: 5, active: true, applied: 12480, failed: 64, overridden: 8 },
  { id: "R-070", name: "Inverted Duty Formula Check", category: "Sector", severity: "High", description: "Refund formula per Rule 89(5) for inverted duty.", config: [{ label: "Formula", value: "Rule 89(5)" }], weight: 12, active: true, applied: 1420, failed: 86, overridden: 4 },
  { id: "R-071", name: "Export BRC Realisation", category: "Sector", severity: "High", description: "Foreign exchange realisation within timeline.", config: [{ label: "Window", value: "9 months" }], weight: 12, active: true, applied: 1840, failed: 142, overridden: 7 },
  { id: "R-072", name: "Shipping Bill ICEGATE Match", category: "Sector", severity: "Critical", description: "Cross-verify shipping bill against ICEGATE.", config: [{ label: "Source", value: "ICEGATE API" }], weight: 16, active: true, applied: 1840, failed: 38, overridden: 1 },
  { id: "R-080", name: "Director Disqualification Check", category: "Anomaly", severity: "Critical", description: "MCA disqualified director registry match.", config: [{ label: "Source", value: "MCA21" }], weight: 16, active: false, applied: 0, failed: 0, overridden: 0 },
];

export const ruleCategoryCounts = () => {
  const m = new Map<string, number>();
  ruleLibrary.forEach((r) => m.set(r.category, (m.get(r.category) ?? 0) + 1));
  return m;
};
