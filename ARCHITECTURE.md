# ClaimFlow Studio - Architecture & Product Design

## System Overview

ClaimFlow Studio is a **GST Compliance & Refund Management Platform** designed for tax authorities to manage reconciliation tickets, refund claims, investigations, and audit trails for Indian GST-registered entities.

---

## High-Level Architecture Diagram

```
┌─────────────────────────────────────────────────────────────────────┐
│                         WEB BROWSER (Client)                        │
│                                                                       │
│  ┌──────────────────────────────────────────────────────────────┐  │
│  │                    TanStack Start (React)                    │  │
│  │                                                              │  │
│  │  ┌─────────────────────────────────────────────────────┐    │  │
│  │  │              Application Shell (AppShell)          │    │  │
│  │  │  ┌──────────────┐  ┌──────────┐  ┌────────────┐   │    │  │
│  │  │  │   Topbar     │  │ Sidebar  │  │  Main View │   │    │  │
│  │  │  └──────────────┘  └──────────┘  └────────────┘   │    │  │
│  │  └─────────────────────────────────────────────────────┘    │  │
│  │                                                              │  │
│  │  ┌─────────────────────────────────────────────────────┐    │  │
│  │  │            Pages/Routes (React Router)             │    │  │
│  │  │  ┌──────────────────────────────────────────────┐  │    │  │
│  │  │  │ • Dashboard (/)      - Command Center       │  │    │  │
│  │  │  │ • Claims (/claims)   - ITC/Refund Claims    │  │    │  │
│  │  │  │ • Cases (/cases)     - Fraud Investigations │  │    │  │
│  │  │  │ • Entities (/entities) - GST Registration  │  │    │  │
│  │  │  │ • Reconciliation - Return/Invoice Matching │  │    │  │
│  │  │  │ • Refunds - Refund Claim Processing         │  │    │  │
│  │  │  │ • Rules (/rules)     - Audit Rules Config   │  │    │  │
│  │  │  │ • Intelligence (/intelligence) - Analytics  │  │    │  │
│  │  │  │ • Audit (/audit)     - Activity Trail       │  │    │  │
│  │  │  └──────────────────────────────────────────────┘  │    │  │
│  │  └─────────────────────────────────────────────────────┘    │  │
│  │                                                              │  │
│  │  ┌─────────────────────────────────────────────────────┐    │  │
│  │  │        UI Component Library (Radix UI / Tailwind)   │    │  │
│  │  │  • Cards • Dialogs • Forms • Tables • Charts        │    │  │
│  │  │  • Dropdowns • Menus • Sidebars • Panels            │    │  │
│  │  └─────────────────────────────────────────────────────┘    │  │
│  └──────────────────────────────────────────────────────────────┘  │
│                                                                      │
│  ┌──────────────────────────────────────────────────────────────┐  │
│  │            Client-Side State Management (Zustand)           │  │
│  │                                                              │  │
│  │  AppStore                                                   │  │
│  │  ├─ currentUserId (current logged-in user)                │  │
│  │  ├─ cases[] - Fraud/Compliance Investigation Cases        │  │
│  │  ├─ tickets[] - Reconciliation Tickets                    │  │
│  │  ├─ refunds[] - Refund Claims                             │  │
│  │  ├─ notices[] - Legal Notices                             │  │
│  │  ├─ alerts[] - System Alerts & Notifications              │  │
│  │  └─ audit[] - Audit Trail (Activity Log)                 │  │
│  │                                                              │  │
│  │  State Mutations: updateTicket() addCase() addEvidence()  │  │
│  │                  addNotice() markAlertRead() addAudit()   │  │
│  └──────────────────────────────────────────────────────────────┘  │
│                              │ │                                    │
└──────────────────────────────┼─┼─────────────────────────────────────┘
                               │ │
                      API Calls (HTTP/WebSocket)
                               │ │
                               ▼ ▼
┌──────────────────────────────────────────────────────────────────────┐
│                    Supabase Backend (PostgreSQL)                     │
│                                                                       │
│  ┌────────────────────────────────────────────────────────────────┐ │
│  │                    Authentication & Auth                       │ │
│  │  • Row Level Security (RLS)  • User Sessions & Tokens        │ │
│  │  • Role-Based Access Control (RBAC) - Officers, Supervisors  │ │
│  └────────────────────────────────────────────────────────────────┘ │
│                                                                       │
│  ┌────────────────────────────────────────────────────────────────┐ │
│  │                       Data Tables                             │ │
│  │  ┌───────────────┐  ┌───────────────┐  ┌─────────────────┐  │ │
│  │  │    users      │  │   entities    │  │     returns     │  │ │
│  │  │  (RBAC roles) │  │  (GST Reg #)  │  │  (GSTR-1,3B...)│  │ │
│  │  └───────────────┘  └───────────────┘  └─────────────────┘  │ │
│  │                                                               │ │
│  │  ┌────────────────┐  ┌──────────────┐  ┌────────────────┐  │ │
│  │  │   invoices     │  │   cases      │  │    notices     │  │ │
│  │  │ (ITC matching) │  │ (Fraud cases)│  │(Legal Notices) │  │ │
│  │  └────────────────┘  └──────────────┘  └────────────────┘  │ │
│  │                                                               │ │
│  │  ┌──────────────────┐  ┌──────────────────┐  ┌──────────┐  │ │
│  │  │reconciliation    │  │  refund_claims   │  │  audit   │  │ │
│  │  │_tickets          │  │                  │  │  trail   │  │ │
│  │  │ (Return Matching)│  │(ITC/Export/Duty) │  │(Activity)│  │ │
│  │  └──────────────────┘  └──────────────────┘  └──────────┘  │ │
│  │                                                               │ │
│  │  ┌──────────────────┐  ┌──────────────────┐                │ │
│  │  │ case_evidence    │  │  case_notes      │                │ │
│  │  │  (Documents,     │  │ (Investigation   │                │ │
│  │  │   EWB, Invoices) │  │  Notes & Memos)  │                │ │
│  │  └──────────────────┘  └──────────────────┘                │ │
│  └────────────────────────────────────────────────────────────────┘ │
│                                                                       │
│  ┌────────────────────────────────────────────────────────────────┐ │
│  │                  Real-time Features                           │ │
│  │  • Subscriptions (WebSocket)  • Change Feeds  • Notifications │ │
│  └────────────────────────────────────────────────────────────────┘ │
│                                                                       │
│  ┌────────────────────────────────────────────────────────────────┐ │
│  │              External GST Data Integrations                   │ │
│  │  • GSTIN Registry • Return Filings • EWB (E-way Bill) Data   │ │
│  │  • Bank Account Data • Invoice Cross-Reference DB            │ │
│  └────────────────────────────────────────────────────────────────┘ │
└──────────────────────────────────────────────────────────────────────┘

                              │
                              │ Possible Future Integration Points:
                              ├─ GST Portal APIs (Public Filings)
                              ├─ Banking APIs (AML Screening)
                              ├─ AI/ML Risk Scoring
                              ├─ Document Processing (OCR)
                              └─ Email/SMS Notifications
```

---

## Core Domains & Features

### 1. **Dashboard / Command Center**
- **Purpose**: Command center for tax officers
- **Key Metrics**: Open tickets, pending refunds, active cases, exposures, alerts
- **Data**: Real-time summary of reconciliation, refund, and case backlogs
- **Users**: All roles (L1 Officer, Supervisor, Commissioner)

### 2. **Reconciliation Management**
- **Purpose**: Match GST returns (GSTR-1, GSTR-3B, GSTR-2A, GSTR-2B)
- **Mismatch Types**: ITC vs returns, Outward invoices, E-way bills, Turnover
- **Workflow**: Open → In Review → Escalated → Resolved/Notice Issued
- **Users**: L1 Officers, Supervisors

### 3. **Refund Claim Processing**
- **Claim Types**: IGST Export, Inverted Duty, Excess Balance
- **Workflow**: Pending → Under Review → Sanctioned/Rejected/Withheld
- **Checklist**: Document validation (shipping bills, bank statements)
- **Users**: Refund Officers, Supervisors

### 4. **Case Management (Fraud Investigation)**
- **Purpose**: Open cases for suspected fraud or non-compliance
- **Evidence**: Invoices, returns, bank statements, e-way bills, documents
- **Notes**: Investigation notes and findings
- **Status**: Open, Under Review, Escalated, Closed
- **Users**: Fraud Investigators, Supervisors

### 5. **Entity Management**
- **Purpose**: GST registered entity profiles
- **Risk Scoring**: Entity risk band (Low/Medium/High/Critical)
- **Risk Factors**: Related entities, directors, bank accounts, watchlist status
- **Data**: Registration, address, turnover, bank details
- **Users**: All roles

### 6. **Intelligence & Analytics**
- **Purpose**: Risk analytics and pattern detection
- **Metrics**: High-risk entities, fraud indicators, compliance trends
- **Visualizations**: Charts and dashboards
- **Users**: Supervisors, Commissioners

### 7. **Rules & Configuration**
- **Purpose**: Configure audit rules and thresholds
- **Rules**: Risk band assignment, automated flags, escalation rules
- **Users**: Administrators, Supervisors

### 8. **Audit Trail**
- **Purpose**: Complete activity log for compliance and accountability
- **Actions**: Case creation, evidence added, refunds updated, notices drafted
- **Metadata**: Actor, action, target, timestamp
- **Users**: Supervisors, Commissioners (read-only)

---

## Data Model

### Key Entities

| Entity | Purpose | Key Fields |
|--------|---------|-----------|
| **User** | Tax officers with roles | ID, Name, Role, Jurisdiction |
| **Entity** | GST-registered business | GSTIN, Risk Score, Risk Band, Status |
| **Return** | GST return filing | GSTR-1/3B/2A, Period, Turnover, Tax Paid |
| **Invoice** | Individual transaction | Supplier/Recipient GSTIN, Amount, Status |
| **ReconciliationTicket** | Mismatch to be resolved | Mismatch Type, Risk Band, Amount, Status |
| **RefundClaim** | Refund request | Type, Amount, Status, Checklist |
| **Case** | Investigation case | Status, Evidence[], Notes[], Exposure |
| **Notice** | Legal notice | Form Type, GSTIN, Status, Case Ref |
| **CaseEvidence** | Supporting documents | Type, File, Title, Metadata |
| **AuditEntry** | Activity log | Action, Actor, Target, Timestamp |

### Risk Assessment
- **RiskBand**: `low | medium | high | critical`
- **Risk Scoring**: Entity risk score (0-100) derived from:
  - Related entities (same address/directors/bank)
  - Watchlist status
  - Return filing patterns
  - ITC/refund claim history
  - Invoice mismatches

---

## Technology Stack

| Layer | Technology |
|-------|-----------|
| **Frontend Framework** | TanStack Start + React 19 |
| **Routing** | TanStack React Router |
| **State Management** | Zustand |
| **UI Components** | Radix UI + Tailwind CSS |
| **Forms & Validation** | React Hook Form + Zod |
| **Charts & Visualizations** | Recharts |
| **Backend** | Supabase (PostgreSQL + Auth + Realtime) |
| **Build Tool** | Vite |
| **Runtime** | Bun |
| **Language** | TypeScript |

---

## Key Workflows

### Reconciliation Workflow
```
Return Filed → Mismatch Detected → Ticket Created → 
Officer Reviews → Request Clarification → 
Taxpayer Response → Resolution → Closed
```

### Refund Claim Workflow
```
Claim Filed → Risk Assessment → Document Review → 
Sanctioned/Withheld → Settlement → Closed
```

### Fraud Investigation Workflow
```
Anomaly Detected → Case Created → Evidence Collected → 
Investigation → Notice Issued → Case Closed
```

---

## User Roles & Permissions

| Role | Responsibilities |
|------|------------------|
| **L1 Officer** | Process reconciliation, manage queue |
| **Refund Officer** | Review and process refund claims |
| **Fraud Investigator** | Create and investigate fraud cases |
| **Supervisor** | Approve escalations, review cases |
| **Commissioner** | High-level oversight, final approvals |

---

## Future Enhancements

- **Real-time Notifications**: WebSocket for alerts and updates
- **Advanced Analytics**: Predictive risk modeling, fraud pattern detection
- **Integration APIs**: Public GST Portal, Banking APIs, Document Processing
- **Workflow Automation**: Auto-escalation rules, email notifications
- **Mobile App**: Field investigations and on-the-go case management
- **Blockchain Audit Trail**: Immutable activity logs for legal proceedings
