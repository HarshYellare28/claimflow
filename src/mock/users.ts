import type { User } from "@/lib/types";

export const users: User[] = [
  {
    id: "U-001",
    name: "Aarti Deshpande",
    role: "L1_OFFICER",
    designation: "Commercial Tax Officer",
    jurisdiction: "LGSTO-015, Bengaluru South — Range II",
    initials: "AD",
  },
  {
    id: "U-002",
    name: "Rohan Shetty",
    role: "REFUND_OFFICER",
    designation: "Commercial Tax Officer (Refunds)",
    jurisdiction: "Mangaluru Refund Cell",
    initials: "RS",
  },
  {
    id: "U-003",
    name: "Kavya Iyer",
    role: "FRAUD_INVESTIGATOR",
    designation: "Enforcement Officer",
    jurisdiction: "Enforcement Wing (South Zone) — Bengaluru",
    initials: "KI",
  },
  {
    id: "U-004",
    name: "Suresh Patil",
    role: "SUPERVISOR",
    designation: "Assistant Commissioner — Mysuru Division",
    jurisdiction: "Mysuru Commercial Taxes Division",
    initials: "SP",
  },
  {
    id: "U-005",
    name: "Nandini Rao",
    role: "COMMISSIONER",
    designation: "Commissioner of Commercial Taxes",
    jurisdiction: "Government of Karnataka — Bengaluru",
    initials: "NR",
  },
];

export const roleLabels: Record<User["role"], string> = {
  L1_OFFICER: "Commercial Tax Officer",
  REFUND_OFFICER: "CTO (Refunds)",
  FRAUD_INVESTIGATOR: "Enforcement Officer",
  SUPERVISOR: "Assistant Commissioner",
  COMMISSIONER: "Commissioner",
};
