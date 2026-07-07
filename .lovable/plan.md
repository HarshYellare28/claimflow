
# GSTShield — GST Claims Verification & Fraud Investigation Console

A frontend-only product (mock data, no backend) that re-implements the spirit of the attached spec as a clean, navigable workspace. Renamed from "SAMVEDA" to **GSTShield** (working name — easy to change).

The PDF describes ~28 workflows and 23 modules. Building all of them faithfully would be a multi-month project. This plan delivers a coherent, demo-ready slice that exercises the core investigative loop end-to-end with connected flow cards and linked screens, plus stubbed entry points for the rest so navigation feels complete.

---

## Scope: what gets built

### Core modules (fully interactive with mock data)
1. **Command Center / "My Day"** — KPI tiles, jurisdictional pulse heatmap, today's queue, pending approvals, alerts feed.
2. **Triage & Reconciliation Workbench** — list of GSTR-2A vs 2B vs 3B mismatch tickets; side-by-side reconciliation view; classify → resolve → escalate actions.
3. **Refund Scrutiny Lane** — refund claims (IGST export, inverted duty), risk-tagged, with verification checklist and sanction/withhold flow.
4. **Entity 360 (GSTIN profile)** — header, risk score breakdown, filings, ITC chain, bank accounts, related entities, associated cases, timeline.
5. **Investigation Workspace (Case file)** — case header, narrative, entities, evidence vault, tasks, notes, timeline, audit trail.
6. **Network Graph Explorer** — interactive nodes/edges (entities, invoices, bank accounts) with selection → side panel → "add to case".
7. **Notices & Adjudication** — DRC-01 / ASMT-10 drafter (templated), tracker (Sent → Acknowledged → Responded → Closed).
8. **Watchlists & Alerts** — saved cohorts, alert rules, alerts inbox.
9. **Audit Trail viewer** — append-only log filtered per case/entity.

### Stubbed (visible in nav, render a "Coming soon" panel with intended workflow)
Enforcement / Field Ops, Treasury Console, Intelligence Lab, Reporting, Admin, Help.

### Cross-cutting
- Role switcher (top-right) — L1 Officer, Refund Officer, FIO, Supervisor, Commissioner — toggles visible nav and dashboard tiles.
- Global command palette (Cmd+K) — jump to GSTIN / case / invoice.
- Connected flow: every list row links to its detail; detail screens link to related entities and cases (Entity 360 ↔ Case ↔ Graph ↔ Notice).
- Audit-trail entries auto-generated on key actions (stored in client state).

---

## Information architecture

```text
GSTShield
├── Command Center (My Day)
├── Queues
│   ├── Reconciliation Workbench
│   ├── Refund Scrutiny Lane
│   └── Procurement Compliance
├── Entities
│   └── Entity 360 (search → profile)
├── Investigations
│   ├── My Cases
│   ├── Case File (workspace)
│   └── Network Graph
├── Notices & Adjudication
├── Watchlists & Alerts
├── Intelligence Lab          (stub)
├── Field Ops / Enforcement   (stub)
├── Treasury Console          (stub)
├── Reports & Analytics       (stub)
└── Admin & Help              (stub)
```

---

## Key user flows (connected)

1. **Triage → Case:** Officer opens reconciliation ticket → opens supplier in Entity 360 → "Create Case" → lands in Case Workspace with the ticket pre-attached as evidence.
2. **Case → Graph:** From Case Workspace, "Open in Graph" pivots to network around case entities; selecting a node offers "Add to case".
3. **Case → Notice:** "Draft DRC-01" opens templated drafter pre-filled with case + entity data; submission moves notice to tracker and adds audit entry.
4. **Refund → Sanction/Withhold:** Refund claim opens with checklist; "Withhold" requires reason → creates linked case; "Sanction" routes to supervisor approvals queue on Command Center.

---

## Mock data design

Single `src/mock/` module exporting typed fixtures, loaded into a lightweight Zustand store so actions across screens stay consistent:
- `entities.ts` — 25 GSTINs with risk scores, addresses, bank accounts, directors (some sharing addresses/PANs to make graph interesting).
- `invoices.ts`, `eWayBills.ts`, `returns.ts` — interlinked by GSTIN/period.
- `reconciliationTickets.ts` — 40 tickets, mix of mismatch types.
- `refundClaims.ts` — 15 claims, IGST/inverted-duty mix.
- `cases.ts` — 8 cases with entities, evidence, tasks, notes.
- `notices.ts`, `alerts.ts`, `watchlists.ts`, `auditTrail.ts`.
- `users.ts` — 5 roles for the switcher.

Schemas follow the spec's JSON shapes (entity, invoice, e-way bill, return, refund claim, case, evidence, task, audit entry).

---

## Visual / UX direction

Dense but calm investigative console — closer to Linear / Palantir than a marketing dashboard.
- Light theme with high-contrast text; restrained accent (deep indigo) + risk semantic colors (green/amber/red).
- Inter for UI, JetBrains Mono for IDs / GSTINs / amounts.
- Layout: persistent left nav + top context bar + main work area + optional right inspector panel.
- Risk chips, status pills, sticky bulk-action bars on lists, tabs inside detail screens.
- All shadcn/ui primitives; recharts for KPI sparklines; react-flow for the network graph.

---

## Technical notes

- Stack: existing Vite + React + TS + Tailwind + shadcn/ui (already in project).
- Routing: `react-router-dom` with nested routes per module.
- State: `zustand` for cross-screen mutations (cases, audit trail, notices). Static fixtures imported directly.
- Graph: `reactflow` for the explorer.
- No backend, no auth — role switcher is purely client state.
- File layout:
  - `src/pages/<module>/...`
  - `src/components/<module>/...` + `src/components/shared/`
  - `src/mock/` fixtures, `src/store/` zustand slices, `src/lib/` formatters.

---

## What I'll need from you before building

1. **Name:** OK with **GSTShield**, or prefer another (e.g., NEXUS-GST, Drishti, Pratiraksha)?
2. **Scope confirmation:** happy with the "core fully built + others stubbed" split above, or want a specific stubbed module promoted into core?
3. **Visual tone:** light dense console (default), or dark investigative theme?

Once you confirm, I'll implement in this order: mock data + store → shell/nav/role switcher → Command Center → Reconciliation → Entity 360 → Case Workspace → Graph → Refund Lane → Notices → Watchlists/Alerts → Audit Trail → stub pages → polish pass.
