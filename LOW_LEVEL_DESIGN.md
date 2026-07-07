# GSTShield — Low-Level Design & Data Model

> Companion to `BACKEND_DESIGN.md` (high-level architecture). This file owns the **detailed design**: design patterns, the full relational schema, state machines, the deterministic risk-scoring algorithm, the rule-engine internals, the audit hash-chain, API contracts and the domain event catalog.
>
> **Alignment principle:** the existing frontend types are the contract. Every schema below maps 1:1 to `src/lib/types.ts`, `src/mock/claims.ts` and `src/mock/rules.ts` — same field names, same string-enum values (including casing), so `@gstshield/contracts` can be generated from these tables and consumed by both ends without translation. Where a frontend field is a denormalized snapshot for a list view, it is called out.

---

## 1. Module map (bounded contexts)

Logical contexts (deployed as the ~3-unit modular monolith from `BACKEND_DESIGN.md` §1.1, not 14 services):

```
Identity ── Entity360/Graph ── Returns&Invoices ── Claim (intake/pre-screen/queue)
   │            │                    │                   │
   └── RuleEngine&Scoring ── ExternalValidation ── Reconciliation ── Refund ── Cases&Notices ── Audit
```

Each context owns its tables. No cross-context SQL joins in the write path — they integrate via **domain events** (§11) and **read models** (CQRS). Cross-context references are by stable string ID (e.g. `gstin`, `claim_id`).

---

## 2. ID & enum conventions

- **Human-readable string PKs** are kept where the frontend already uses them so no ID translation is needed: `users.id` = `U-001`, `rule_definitions.id` = `R-001`, `claims.id` = `CLM-2026-000123`, `entities.gstin` = the 15-char GSTIN. Internal-only child rows use `uuid`.
- **Enums are `text` + `CHECK`** (not native Postgres `enum`) so values match the frontend's string unions exactly and are cheap to evolve. Canonical value sets (casing matters — copied from the frontend):

| Enum | Values |
|---|---|
| `risk_band` | `low` `medium` `high` `critical` |
| `role` | `L1_OFFICER` `REFUND_OFFICER` `FRAUD_INVESTIGATOR` `SUPERVISOR` `COMMISSIONER` |
| `claim_type` | `ITC` `REFUND` `REBATE` |
| `claim_status` | `PENDING_REVIEW` `AUTO_APPROVED` `APPROVED` `REJECTED` `CLARIFICATION` `ESCALATED` |
| `doc_type` | `INVOICE` `GSTR3B` `GSTR1` `BANK_STMT` `SHIPPING_BILL` `BRC` `OTHER` |
| `ocr_status` | `PENDING` `PROCESSING` `DONE` `FAILED` |
| `rule_status` | `PENDING` `RUNNING` `PASS` `FAIL` `WARN` |
| `rule_category` | `Basic` `Document` `Cross-match` `Anomaly` `Sector` |
| `severity` | `Low` `Medium` `High` `Critical` |
| `entity_status` | `ACTIVE` `CANCELLED` `SUSPENDED` `PROVISIONAL` |
| `return_type` | `GSTR-1` `GSTR-3B` `GSTR-2A` `GSTR-2B` `GSTR-9` |
| `invoice_status` | `MATCHED` `MISMATCH` `MISSING_IN_2A` `MISSING_IN_3B` |
| `mismatch_type` | `ITC_2A_VS_3B` `OUTWARD_GSTR1_VS_3B` `EWB_VS_INVOICE` `TURNOVER_VS_FILING` |
| `ticket_status` | `OPEN` `IN_REVIEW` `ESCALATED` `RESOLVED` `NOTICE_ISSUED` |
| `refund_type` | `IGST_EXPORT` `INVERTED_DUTY` `EXCESS_BALANCE` |
| `refund_status` | `PENDING` `UNDER_REVIEW` `SANCTIONED` `WITHHELD` `REJECTED` |
| `case_status` | `OPEN` `ACTIVE` `ESCALATED` `PENDING_ADJUDICATION` `CLOSED` |
| `case_priority` | `P1` `P2` `P3` |
| `evidence_type` | `INVOICE` `RETURN` `TICKET` `EWB` `BANK_STMT` `NOTE` `DOCUMENT` |
| `evidence_class` | `PRIMARY` `CORROBORATIVE` `BACKGROUND` |
| `task_status` | `TODO` `IN_PROGRESS` `DONE` |
| `notice_form` | `DRC-01` `ASMT-10` `DRC-22` `ADT-01` |
| `notice_status` | `DRAFT` `SENT` `ACKNOWLEDGED` `RESPONDED` `CLOSED` |
| `alert_severity` | `info` `warning` `critical` |
| `audit_target_type` | `CASE` `ENTITY` `TICKET` `REFUND` `NOTICE` `CLAIM` |
| `external_source` | `GSTN` `ICEGATE` `PFMS` `BRC` `PAN` `MCA` `BANK` |
| `external_status` | `GREEN` `RED` `AMBER` `UNAVAILABLE` |
| `claim_source` | `GSTN_FEED` `OFFICER_UPLOAD` `BULK` |

- Every mutable-state table carries `version int not null default 0` for **optimistic concurrency** (§12) and `created_at` / `updated_at timestamptz`.

---

## 3. Design patterns

| Pattern | Where / why |
|---|---|
| **Saga / Orchestration** | Temporal workflow drives the 6-stage lifecycle; compensations for partial failures. |
| **Rules-as-data + Strategy** | Each rule = a typed, unit-tested strategy `evaluate(ClaimContext) → RuleResult` (code, version-controlled). Only its **parameters** (thresholds/weights/active) live in versioned config rows — **no DSL**. See §8. |
| **Chain of Responsibility** | Pre-screen runs categories in order Basic → Document → Cross-match → Anomaly → Sector, short-circuiting on hard auto-reject rules. |
| **Adapter + Anti-Corruption Layer** | Every external govt API (GSTN/ICEGATE/PFMS/BRC/PAN/MCA/BANK) behind a stable internal interface; their schemas never leak inward. |
| **Circuit Breaker / Retry-with-backoff / Bulkhead** | All external + LLM calls. |
| **Event Sourcing (audit) + CQRS** | Audit is the append-only event log; dashboards/queues read projections. |
| **Transactional Outbox + Idempotent Consumer** | Reliable, exactly-once-effect event delivery (§5.12, §11). |
| **State Machine** | Claim/Ticket/Refund/Case/Notice statuses are explicit FSMs with allowed-transition guards (§6). |
| **Specification** | Triage/queue filters (risk band, age, exposure, jurisdiction) compose as specifications. |
| **Strategy/Factory (LLM provider)** | `LlmProvider` interface; `OllamaProvider` / `VllmProvider` / `BedrockProvider` selected by config. |
| **Repository + Unit of Work** | Per-aggregate persistence boundaries. |
| **Hash-chain (domain rule)** | `entry.hash = SHA256(prev.hash ‖ canonical(entry))` (§9). |

---

## 4. Aggregate overview & relationships

```
users
entities ──< entity_directors, entity_bank_accounts, entity_risk_factors
entities ──< returns, invoices(as supplier/recipient)
entities ──< claims ──< claim_documents ──< document_extracted_fields
                  │   ├─< claim_rule_results        (ref rule_definitions)
                  │   ├─< claim_timeline_events
                  │   ├─< claim_comments
                  │   └─1 risk_assessments (latest immutable per run)
                  ├─ refund_claims ──< refund_checklist_items     (claim_id soft-link)
                  └─ reconciliation_tickets ──< ticket_invoices    (claim_id soft-link)
external_validations  (claim_id)
cases ──< case_entities, case_evidence, case_tasks, case_notes ; cases ──< notices
watchlists, alerts
audit_events (hash-chained), sources
graph: edge_supplies_to, edge_shares_attr   (entity ↔ entity)
infra: outbox, processed_messages, dead_letter
```

> **Claim vs RefundClaim/ReconciliationTicket.** `claims` is the unified intake/pre-screen/queue aggregate (matches `mock/claims.ts` `Claim` — drives Claims Queue, Pre-Screen, Doc-Intel, rule results). `refund_claims` (gated checklist + 60-day SLA) and `reconciliation_tickets` (2A/2B/3B workbench) are the **downstream verification artifacts** (matches `src/lib/types.ts`), soft-linked back via `claim_id`. This keeps both the unified queue *and* the specialized workbenches the frontend already has.

---

## 5. Relational schema (PostgreSQL DDL)

### 5.1 Identity
```sql
create table users (
  id          text primary key,              -- U-001
  name        text not null,
  role        text not null check (role in ('L1_OFFICER','REFUND_OFFICER','FRAUD_INVESTIGATOR','SUPERVISOR','COMMISSIONER')),
  designation text not null,
  jurisdiction text not null,                 -- Circle / Range
  initials    text not null,
  created_at  timestamptz not null default now()
);
```

### 5.2 Entity 360 + graph adjacency
```sql
create table entities (
  gstin           text primary key,           -- 15-char, the natural key the FE uses
  legal_name      text not null,
  trade_name      text,
  pan             text,
  state           text, city text, address text,
  entity_type     text,
  registration_date date,
  status          text not null check (status in ('ACTIVE','CANCELLED','SUSPENDED','PROVISIONAL')),
  turnover_fy24   numeric(18,2),
  risk_score      int  not null default 0 check (risk_score between 0 and 100),
  risk_band       text not null default 'low' check (risk_band in ('low','medium','high','critical')),
  watchlisted     boolean not null default false,
  version         int not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table entity_directors    (gstin text references entities, name text, primary key (gstin, name));
create table entity_bank_accounts(gstin text references entities, ifsc text, account_number text, bank_name text,
                                   primary key (gstin, account_number));
create table entity_risk_factors (id uuid primary key default gen_random_uuid(),
                                   gstin text references entities, factor text, contribution int, note text);

-- ITC graph as adjacency (Postgres recursive CTEs / Postgres-AGE; Neo4j only at scale)
create table edge_supplies_to (supplier_gstin text, recipient_gstin text, first_seen date, invoice_count int,
                               primary key (supplier_gstin, recipient_gstin));
create table edge_shares_attr  (gstin_a text, gstin_b text,
                               attr text check (attr in ('DIRECTOR','BANK','ADDRESS')),
                               primary key (gstin_a, gstin_b, attr));
```

### 5.3 Returns & invoices
```sql
create table returns (
  id text primary key, gstin text references entities,
  type text not null check (type in ('GSTR-1','GSTR-3B','GSTR-2A','GSTR-2B','GSTR-9')),
  period text not null,                        -- 2025-04
  filed_on timestamptz, turnover_declared numeric(18,2), tax_paid numeric(18,2),
  late_filing boolean not null default false
);
create index on returns (gstin, period, type);

create table invoices (
  id text primary key,
  supplier_gstin text, recipient_gstin text,
  invoice_number text, invoice_date date,
  taxable_value numeric(18,2), igst numeric(18,2), cgst numeric(18,2), sgst numeric(18,2),
  status text not null check (status in ('MATCHED','MISMATCH','MISSING_IN_2A','MISSING_IN_3B')),
  -- dedup support for R-013 (perceptual hash + checksum)
  content_sha256 text, perceptual_hash text
);
create index on invoices (supplier_gstin); create index on invoices (recipient_gstin);
create index on invoices (content_sha256);
```

### 5.4 Claim aggregate (matches `mock/claims.ts`)
```sql
create table claims (
  id            text primary key,             -- CLM-2026-000123
  gstin         text not null references entities,
  taxpayer_name text,                          -- denormalized snapshot for the queue list
  address       text,                          -- denormalized snapshot
  business_type text,                          -- denormalized snapshot
  type          text not null check (type in ('ITC','REFUND','REBATE')),
  amount        numeric(18,2) not null,
  tax_period    text not null,
  submitted_on  timestamptz not null,
  status        text not null check (status in
                  ('PENDING_REVIEW','AUTO_APPROVED','APPROVED','REJECTED','CLARIFICATION','ESCALATED')),
  risk_score    int  not null default 0 check (risk_score between 0 and 100),
  risk_band     text not null default 'low' check (risk_band in ('low','medium','high','critical')),
  compliance_score int,                        -- 0..100, FE field
  assignee      text references users,
  sla_deadline  timestamptz,                   -- 60-day clock (refunds)
  source        text not null default 'GSTN_FEED' check (source in ('GSTN_FEED','OFFICER_UPLOAD','BULK')),
  intake_hash   text not null,                 -- idempotency / dedup key (unique)
  workflow_id   text,                          -- Temporal handle
  version       int not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create unique index on claims (intake_hash);
create index on claims (status, risk_band);             -- queue / triage
create index on claims (assignee, status);
create index on claims (sla_deadline) where status in ('PENDING_REVIEW','UNDER_REVIEW');

create table claim_documents (
  id text primary key, claim_id text not null references claims on delete cascade,
  type text not null check (type in ('INVOICE','GSTR3B','GSTR1','BANK_STMT','SHIPPING_BILL','BRC','OTHER')),
  file_name text not null, file_size bigint, pages int, uploaded_on timestamptz not null,
  storage_path text,                           -- object store key (MinIO/S3)
  ocr_status text not null default 'PENDING' check (ocr_status in ('PENDING','PROCESSING','DONE','FAILED')),
  ocr_confidence int, quality_score int,
  flags text[] not null default '{}'
);
create index on claim_documents (claim_id);

create table document_extracted_fields (
  id uuid primary key default gen_random_uuid(),
  document_id text not null references claim_documents on delete cascade,
  key text not null, value text, confidence int,   -- 0..100
  verified boolean not null default false
);
create index on document_extracted_fields (document_id);

create table claim_rule_results (        -- one row per rule evaluated on this claim
  id uuid primary key default gen_random_uuid(),
  claim_id text not null references claims on delete cascade,
  rule_id text not null references rule_definitions,
  rule_version int not null,
  category text not null check (category in ('Basic','Document','Cross-match','Anomaly','Sector')),
  severity text not null check (severity in ('Low','Medium','High','Critical')),
  name text not null, detail text, expected text, observed text,
  weight int not null,
  status text not null check (status in ('PENDING','RUNNING','PASS','FAIL','WARN')),
  overridden boolean not null default false, override_reason text, overridden_by text references users,
  evaluated_at timestamptz not null default now()
);
create index on claim_rule_results (claim_id);

create table claim_timeline_events (
  id uuid primary key default gen_random_uuid(),
  claim_id text not null references claims on delete cascade,
  ts timestamptz not null default now(), actor text, action text not null, detail text
);
create index on claim_timeline_events (claim_id, ts);

create table claim_comments (
  id uuid primary key default gen_random_uuid(),
  claim_id text not null references claims on delete cascade,
  author text references users, ts timestamptz not null default now(), body text not null
);
```

### 5.5 Rule engine: definitions (versioned) + assessments (matches `mock/rules.ts`)
```sql
create table rule_definitions (
  id           text not null,                  -- R-001
  version      int  not null,
  name         text not null,
  category     text not null check (category in ('Basic','Document','Cross-match','Anomaly','Sector')),
  severity     text not null check (severity in ('Low','Medium','High','Critical')),
  description  text,
  params       jsonb not null default '{}',    -- ONLY tunable params (pattern, window, limit, tolerance)
  weight       int not null,
  active       boolean not null default true,
  strategy_key text not null,                  -- resolves to a typed evaluator in code (NOT a DSL)
  hard_reject  boolean not null default false, -- e.g. R-030 auto-reject > 10%, R-072
  auto_approve_eligible boolean not null default true,
  effective_from timestamptz not null default now(),
  changed_by   text references users,
  primary key (id, version)
);
-- a view exposes the current active version per rule id:
create view rule_definitions_current as
  select distinct on (id) * from rule_definitions order by id, version desc;
-- counters (applied/failed/overridden the FE shows) are a read-model projection, not stored here.

create table risk_assessments (             -- immutable: one row per evaluation run
  id uuid primary key default gen_random_uuid(),
  claim_id text not null references claims,
  rule_set_version text not null,             -- hash of the active rule_definitions set used
  score int not null check (score between 0 and 100),
  band  text not null check (band in ('low','medium','high','critical')),
  decision text not null check (decision in ('AUTO_APPROVE','MANUAL_REVIEW','AUTO_REJECT')),
  results jsonb not null,                      -- snapshot of per-rule results
  signals jsonb not null,                      -- external + graph inputs used (provenance)
  rationale_text text,                         -- LLM-written plain-English explanation
  rationale_model text,                        -- model id/version that wrote rationale
  computed_at timestamptz not null default now()
);
create index on risk_assessments (claim_id, computed_at desc);
```

### 5.6 External validation
```sql
create table external_validations (
  id uuid primary key default gen_random_uuid(),
  claim_id text not null references claims,
  source text not null check (source in ('GSTN','ICEGATE','PFMS','BRC','PAN','MCA','BANK')),
  request_hash text not null,
  response jsonb,
  status text not null check (status in ('GREEN','RED','AMBER','UNAVAILABLE')),
  cached boolean not null default false,
  fetched_at timestamptz not null default now(),
  ttl_expires_at timestamptz
);
create index on external_validations (claim_id, source);
create index on external_validations (request_hash);   -- cache lookup
```

### 5.7 Reconciliation (matches `ReconciliationTicket`)
```sql
create table reconciliation_tickets (
  id text primary key,
  claim_id text references claims,             -- soft link to unified claim (nullable)
  gstin text not null references entities, period text not null,
  mismatch_type text not null check (mismatch_type in ('ITC_2A_VS_3B','OUTWARD_GSTR1_VS_3B','EWB_VS_INVOICE','TURNOVER_VS_FILING')),
  amount numeric(18,2), risk_band text check (risk_band in ('low','medium','high','critical')),
  status text not null check (status in ('OPEN','IN_REVIEW','ESCALATED','RESOLVED','NOTICE_ISSUED')),
  assigned_to text references users, created_on timestamptz, due_on timestamptz,
  summary text, case_id text references cases,
  version int not null default 0
);
create table ticket_invoices (ticket_id text references reconciliation_tickets, invoice_id text references invoices,
                              primary key (ticket_id, invoice_id));
```

### 5.8 Refund scrutiny (matches `RefundClaim` + gated checklist)
```sql
create table refund_claims (
  id text primary key,
  claim_id text references claims,             -- soft link to unified claim (nullable)
  gstin text not null references entities,
  type text not null check (type in ('IGST_EXPORT','INVERTED_DUTY','EXCESS_BALANCE')),
  amount numeric(18,2), period text, filed_on timestamptz,
  status text not null check (status in ('PENDING','UNDER_REVIEW','SANCTIONED','WITHHELD','REJECTED')),
  risk_band text check (risk_band in ('low','medium','high','critical')),
  shipping_bills text[],
  case_id text references cases,
  sla_due_on timestamptz,                      -- 60-day clock
  version int not null default 0
);
create table refund_checklist_items (         -- the gate: sanction disabled until all done
  id text, refund_id text references refund_claims on delete cascade,
  label text not null, done boolean not null default false,
  external_source text check (external_source in ('GSTN','ICEGATE','PFMS','BRC','PAN','MCA','BANK')),
  primary key (refund_id, id)
);
```

### 5.9 Cases & notices (matches `Case`, `CaseEvidence`, `CaseTask`, `CaseNote`, `Notice`)
```sql
create table cases (
  id text primary key, title text not null,
  status text not null check (status in ('OPEN','ACTIVE','ESCALATED','PENDING_ADJUDICATION','CLOSED')),
  priority text not null check (priority in ('P1','P2','P3')),
  alleged text, exposure numeric(18,2), jurisdiction text,
  lead text references users, created_on timestamptz,
  version int not null default 0
);
create table case_entities (case_id text references cases, gstin text references entities, primary key (case_id, gstin));
create table case_evidence (
  id text primary key, case_id text references cases on delete cascade,
  type text not null check (type in ('INVOICE','RETURN','TICKET','EWB','BANK_STMT','NOTE','DOCUMENT')),
  ref_id text, title text, added_on timestamptz, added_by text references users,
  classification text check (classification in ('PRIMARY','CORROBORATIVE','BACKGROUND'))
);
create table case_tasks (
  id text primary key, case_id text references cases on delete cascade,
  title text, status text check (status in ('TODO','IN_PROGRESS','DONE')),
  assignee text references users, due_on timestamptz
);
create table case_notes (
  id text primary key, case_id text references cases on delete cascade,
  author text references users, created_on timestamptz, body text
);
create table notices (
  id text primary key,
  form text not null check (form in ('DRC-01','ASMT-10','DRC-22','ADT-01')),
  case_id text references cases, gstin text references entities,
  amount numeric(18,2), drafted_by text references users, drafted_on timestamptz,
  status text not null check (status in ('DRAFT','SENT','ACKNOWLEDGED','RESPONDED','CLOSED')),
  body text,                                   -- LLM-drafted, officer-edited
  version int not null default 0
);
```

### 5.10 Watchlists & alerts
```sql
create table watchlists (
  id text primary key, name text, description text, owner_id text references users,
  gstins text[], rule text, created_on timestamptz
);
create table alerts (
  id text primary key,
  severity text not null check (severity in ('info','warning','critical')),
  title text, body text, gstin text, case_id text, created_on timestamptz not null default now(),
  read boolean not null default false
);
create index on alerts (read, created_on desc);
```

### 5.11 Audit (append-only, hash-chained) & sources — extends existing migration
```sql
create table audit_events (
  seq         bigserial primary key,           -- strict total order
  actor       text not null, actor_name text,
  action      text not null,
  target      text not null,
  target_type text not null check (target_type in ('CASE','ENTITY','TICKET','REFUND','NOTICE','CLAIM')),
  meta        jsonb,
  created_at  timestamptz not null default now(),
  prev_hash   text,
  hash        text not null                    -- SHA256(prev_hash ‖ canonical(this row)) — §9
);
-- RLS: SELECT + INSERT only; no UPDATE/DELETE policy ⇒ WORM (as in the current Supabase migration)

-- `sources` (file attachments) already exists in the current migration; keep as-is:
-- sources(id, entity_type CHECK in CASE/REFUND/TICKET/ENTITY, entity_id, gstin, file_name,
--         mime_type, size_bytes, storage_path, uploaded_by, uploaded_by_name, note, created_at)
```

### 5.12 Infrastructure tables (outbox / idempotency / DLQ)
```sql
create table outbox (                          -- transactional outbox: written in the same txn as state change
  id uuid primary key default gen_random_uuid(),
  topic text not null, payload jsonb not null, key text,
  created_at timestamptz not null default now(),
  published_at timestamptz                     -- null until relay publishes to the bus
);
create index on outbox (published_at) where published_at is null;

create table processed_messages (              -- idempotent consumer dedup
  consumer text not null, message_key text not null, processed_at timestamptz not null default now(),
  primary key (consumer, message_key)          -- e.g. (consumer, claimId+step)
);

create table dead_letter (                     -- poison messages after retry policy exhausted (§11.1 HLD)
  id uuid primary key default gen_random_uuid(),
  topic text, payload jsonb, error text, attempts int, failed_at timestamptz not null default now(),
  status text not null default 'NEW' check (status in ('NEW','REPLAYED','DISCARDED'))
);
```

---

## 6. State machines (allowed transitions, guard-enforced)

Transitions are enforced server-side in the domain layer (illegal transitions rejected with 409). Each transition emits an audit event + a claim_timeline_event.

**Claim** (`mock/claims.ts` `ClaimStatus`)
```
PENDING_REVIEW ─► AUTO_APPROVED            (pre-screen: decision=AUTO_APPROVE)
PENDING_REVIEW ─► REJECTED                 (pre-screen: any hard_reject rule FAIL)
PENDING_REVIEW ─► CLARIFICATION ─► PENDING_REVIEW
PENDING_REVIEW ─► APPROVED                 (officer sanction; refund needs all gates GREEN)
PENDING_REVIEW ─► REJECTED                 (officer)
PENDING_REVIEW ─► ESCALATED ─► (opens a Case)
AUTO_APPROVED  is terminal (audited); APPROVED / REJECTED terminal
```

**ReconciliationTicket** (`types.ts`)
```
OPEN ─► IN_REVIEW ─► RESOLVED
              │
              ├─► ESCALATED ─► NOTICE_ISSUED (─► linked Case)
              └─► RESOLVED
```

**RefundClaim** — sanction gated by checklist
```
PENDING ─► UNDER_REVIEW ─► SANCTIONED      (guard: ALL refund_checklist_items.done = true
              │                              AND all required external_validations GREEN)
              ├─► WITHHELD  (auto-escalates with linked evidence; SLA-aware)
              └─► REJECTED
```

**Case** (`types.ts`)
```
OPEN ─► ACTIVE ─► ESCALATED ─► PENDING_ADJUDICATION ─► CLOSED
   └────────────────────────────────────────────────► CLOSED
```

**Notice**
```
DRAFT ─► SENT ─► ACKNOWLEDGED ─► RESPONDED ─► CLOSED
```

---

## 7. Risk scoring — deterministic, reproducible (the money path)

No ML/LLM in the score itself (HLD §3). Given the active applicable rules for a claim:

```
For each active rule r applicable to the claim:
    contribution(r) = r.weight              if result = FAIL  and not overridden
                    = r.weight * 0.5        if result = WARN  and not overridden
                    = 0                      if PASS, or overridden (override is audited)

maxWeight = Σ r.weight over active applicable rules
rawFail   = Σ contribution(r)
risk_score = round( 100 * rawFail / maxWeight )        # 0..100, stable & reproducible

risk_band  =  'critical' if score >= 75                 # thresholds copied from mock/claims.ts band()
           =  'high'     if score >= 55
           =  'medium'   if score >= 30
           =  'low'      otherwise

decision   = 'AUTO_REJECT'   if any rule with hard_reject=true FAILs
           = 'MANUAL_REVIEW' if score >= AUTO_APPROVE_MAX_SCORE  (param, e.g. 30)
                              or any High/Critical severity FAIL
                              or amount > R-003 auto-approve limit
           = 'AUTO_APPROVE'  otherwise
```

The exact thresholds (`AUTO_APPROVE_MAX_SCORE`, R-003 limit, variance tolerances) are **rule `params`**, Commissioner-tunable. Same claim + same rule-set version ⇒ identical score, always — which is what `risk_assessments` snapshots for CAG reproducibility.

---

## 8. Rule engine internals

```ts
// Strategy: rule LOGIC is code (typed, unit-tested, code-reviewed). PARAMS are data.
interface RuleStrategy {
  key: string;                                  // matches rule_definitions.strategy_key
  appliesTo(ctx: ClaimContext): boolean;        // e.g. only REFUND/IGST_EXPORT
  evaluate(ctx: ClaimContext, params: Json): RuleResult;   // PASS | FAIL | WARN + detail/expected/observed
}

// ClaimContext is the fan-in bundle assembled during PRE-SCREEN:
interface ClaimContext {
  claim: Claim;
  entity: Entity;
  documents: DocumentWithExtractedFields[];     // from Document Intelligence
  externals: Record<ExternalSource, ExternalValidation>;   // GSTN/ICEGATE/PFMS/BRC...
  graph: { circularDepth?: number; shellLinkageScore?: number };
  returns: Return[]; invoices: Invoice[];
}
```

- **Registry**: `strategy_key → RuleStrategy` resolved at startup; `rule_definitions_current` supplies `active`, `weight`, `params`, `hard_reject` per rule.
- **Pipeline (Chain of Responsibility)**: run categories Basic → Document → Cross-match → Anomaly → Sector; a `hard_reject` FAIL short-circuits to AUTO_REJECT. Results persisted to `claim_rule_results`, aggregated by §7 into `risk_assessments`.
- **Hot reload**: changing a rule's `params`/`weight`/`active` writes a new `rule_definitions` (id, version) row + audit event; the engine picks up the current version on next evaluation. Logic changes ship as signed releases only.
- The 20 seed rules in `mock/rules.ts` (R-001…R-080) map 1:1 to `strategy_key`s — that file is the starting rule library.

---

## 9. Audit hash-chain specification

```
canonical(entry) = JSON of {seq, actor, action, target, target_type, meta, created_at}
                   with sorted keys, UTF-8, no insignificant whitespace
entry.prev_hash  = hash of entry with seq-1   (null for seq=1)
entry.hash       = SHA256( prev_hash ‖ canonical(entry) )      -- hex
```
- Insert path computes `prev_hash`/`hash` inside the same transaction as the source state change (via outbox or a DB trigger), so the chain has no gaps.
- **Verification/export**: walk by `seq` ascending, recompute `hash`, assert it matches and that `prev_hash` equals the prior row's `hash`. Any tampering breaks the chain at the altered row. Exportable as CSV + a signed chain digest for CAG.
- WORM enforced by RLS: SELECT/INSERT policies only, no UPDATE/DELETE (already true in the current migration for `audit_entries`).

---

## 10. API surface (gateway) ↔ frontend hooks

REST for reads/commands; one long-poll endpoint for live updates (HLD §11.6). Commands return `202 + claimId` and run via Temporal; reads hit CQRS read models.

| Method & path | Purpose | Frontend touch-point |
|---|---|---|
| `POST /claims` | Intake a claim (idempotent on `intake_hash`) → starts workflow | Claim upload |
| `GET /claims?status=&band=&assignee=&page=` | Triage-sorted queue (read model) | Claims Queue route |
| `GET /claims/{id}` | Full claim w/ documents, rule results, timeline, comments | Claim detail route |
| `POST /claims/{id}/decision` | sanction / reject / escalate / clarify (guarded by FSM + gates + RBAC) | Decide action |
| `POST /claims/{id}/rules/{ruleId}/override` | Officer override w/ reason (audited) | Rule result row |
| `POST /claims/{id}/comments` | Add comment | Comments panel |
| `GET /entities/{gstin}` | Entity 360 (+ risk factors, related gstins, graph) | Entity route |
| `GET /reconciliation`, `GET /reconciliation/{id}`, `POST .../resolve` | Workbench | Reconciliation routes |
| `GET /refunds`, `GET /refunds/{id}`, `POST .../checklist`, `POST .../sanction` | Refund scrutiny (gated) | Refund routes |
| `GET /cases`, `POST /cases`, `POST /cases/{id}/evidence|notes|tasks` | Casework | Cases routes |
| `GET /rules`, `PATCH /rules/{id}` (params/weight/active) | Rule admin (Commissioner) | Rules route |
| `GET /audit?cursor=` | Hash-chained trail | replaces `useAuditTrail` |
| `POST /sources` (presigned) / `GET /sources?entityType=&entityId=` | Attachments | replaces `useSources`/`useUploadSource` |
| `GET /updates?since=<cursor>&topics=queue,alerts,audit` | **Long-poll** live updates | replaces `refetchInterval` polling |

---

## 11. Domain event catalog (on the bus, via outbox)

| Event | Emitted by | Consumed by |
|---|---|---|
| `ClaimReceived` | Claim Ingestion | Orchestrator (starts pre-screen) |
| `DocumentExtracted` | Document Intelligence | Rule Engine, read model |
| `ExternalValidationCompleted` | External Validator Gateway | Rule Engine, Refund (gate), read model |
| `GraphSignalComputed` | Entity/Graph | Rule Engine |
| `RiskAssessed` | Rule Engine | Triage, read model, Alerts |
| `ClaimDecided` | Claim/Refund domain | Audit, read model, Case (if escalated) |
| `RefundSanctioned` / `RefundWithheld` | Refund | Audit, Alerts, read model |
| `TicketEscalated` / `NoticeIssued` | Reconciliation / Cases | Cases, Audit |
| `RuleParamChanged` | Rule admin | Audit, engine cache invalidation |
| `*` (all state changes) | every context | Audit (hash-chain) |

All carry `claimId`/correlation id for tracing (HLD §11.2). Consumers are idempotent via `processed_messages`.

---

## 12. Concurrency model

- **One Temporal workflow per claim** ⇒ state transitions for a claim are serialized; no two workers race the same claim.
- **Optimistic locking** on every mutable table: `UPDATE … SET …, version = version + 1 WHERE id = $1 AND version = $expected`; zero rows updated ⇒ conflict ⇒ reload & retry. This is the fencing mechanism on the money path — **no Redis locks** (HLD §11.3).
- Audit + outbox writes share the transaction with the state change, so an observable change and its event/audit can't diverge.

---

## 13. Traceability: frontend type → table(s) → endpoint

| Frontend type | Table(s) | Primary endpoint |
|---|---|---|
| `Claim` (`mock/claims.ts`) | `claims` (+ documents, extracted_fields, rule_results, timeline, comments) | `/claims`, `/claims/{id}` |
| `ClaimDocument` / `ExtractedField` | `claim_documents` / `document_extracted_fields` | within `/claims/{id}` |
| `ClaimRuleResult` | `claim_rule_results` | within `/claims/{id}` |
| `RuleDef` (`mock/rules.ts`) | `rule_definitions` (+ `_current` view) | `/rules` |
| `Entity` | `entities` (+ directors, bank_accounts, risk_factors, edges) | `/entities/{gstin}` |
| `Return` / `Invoice` | `returns` / `invoices` | within entity/recon |
| `ReconciliationTicket` | `reconciliation_tickets` (+ `ticket_invoices`) | `/reconciliation` |
| `RefundClaim` | `refund_claims` (+ `refund_checklist_items`) | `/refunds` |
| `Case` / `CaseEvidence` / `CaseTask` / `CaseNote` | `cases` (+ case_*) | `/cases` |
| `Notice` | `notices` | within `/cases` |
| `Watchlist` / `Alert` | `watchlists` / `alerts` | `/intelligence`, alerts feed |
| `User` | `users` | identity |
| `AuditEntry` | `audit_events` | `/audit` |
| (backend-only) | `risk_assessments`, `external_validations`, `outbox`, `processed_messages`, `dead_letter` | internal |
