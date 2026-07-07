# GSTShield — Backend High- & Low-Level Design

> Target: AI-assisted, officer-led GST claim verification platform for the Karnataka Commercial Taxes Dept.
> Source of truth for product scope: `GSTShield_Executive_Deck_v2.pptx`. Source of truth for the UI contract: the current Lovable/TanStack frontend (`src/lib/types.ts`, `src/mock/claims.ts`, `src/mock/rules.ts`).
> Status: design proposal for pre-LOI / pre-requirements-gathering. Rule specifics are deliberately left configurable because the real GST rules land only after the dept meetings.

---

## 0. The constraints that actually shape the architecture

These are non-negotiable and drive almost every decision below. Pulled from the deck:

| Constraint | Architectural consequence |
|---|---|
| **On-prem inside State Data Centre, air-gapped option, "zero taxpayer data leaves perimeter"** | **No external SaaS LLM in the air-gapped tier.** All AI must run on self-hosted open-weights models. External APIs (Claude/Bedrock) are only an option in the *private-cloud, in-India* tier. → an **LLM Gateway abstraction** is mandatory, not a nicety. |
| **Append-only, SHA-256–chained audit; CAG-defensible** | Audit is **event-sourced + hash-chained**, WORM storage, never updated/deleted. Every state transition emits an audit event. |
| **60-day statutory refund clock; 6% interest if missed** | SLA timers are **first-class durable state** (Temporal timers), not cron-scraped. |
| **"AI-assisted, officer-led" — final decision always with the officer** | LLM/ML output is **advisory**; it never auto-sanctions money. Deterministic core + AI at the edges. Every AI output carries a rationale + confidence and is overridable. |
| **Process thousands of claims, in parallel** | Event-driven, horizontally-scalable stateless workers, fan-out/fan-in pipeline, CQRS read models for dashboards. |
| **Commissioner tunes rule thresholds without IT** | Rule **parameters** (thresholds, weights, active flags) are versioned data, hot-reloadable. Rule **logic** stays typed, unit-tested code — see LLD §8. No DSL on the money path. |
| **RBAC: Officer / Supervisor / Commissioner, field-level PII masking** | Central authz, jurisdiction-scoped, attribute-based masking at the read layer. |

**The single most important design principle:** the money-affecting path (reconciliation maths, risk scoring, sanction gating) is **deterministic, reproducible and auditable**. LLMs are used only for (a) reading documents, (b) explaining decisions in plain language, and (c) drafting notices/summaries — never for the arithmetic that decides a rupee. This is what makes it defensible before CAG and adjudication.

---

## 1. High-Level Architecture

> **Read this as the scale-up *target*.** The agreed build-first design is the simpler **v1 in §1.2** — fewer moving parts, same boundaries. Everything below is where v1 grows *into* under load, not what we stand up on day one.

```
                            ┌─────────────────────────────────────────────┐
   Officer / Supervisor /   │      Existing Frontend (TanStack/React)      │
   Commissioner (browser)   │  reuses src/lib/types.ts as the API contract │
                            └───────────────┬─────────────────────────────┘
                                            │ REST (commands + reads) + long-poll (live updates)
                                            ▼
                            ┌─────────────────────────────────────────────┐
                            │   API Gateway / BFF  (authn, RBAC, masking,  │
                            │   rate-limit, request fan-in for dashboards) │
                            └───────────────┬─────────────────────────────┘
                                            │  (sync commands)        ▲ (read models)
                       ┌────────────────────┼─────────────────────────┘
                       ▼                    ▼
        ┌──────────────────────┐   ┌──────────────────────────────────────┐
        │ Identity & Access    │   │   Event Bus (NATS JetStream / Kafka)  │◄──── all services
        │ (Keycloak / OIDC)    │   └──────────────────────────────────────┘      publish events
        └──────────────────────┘            ▲   (async, parallel fan-out)
                                            │
   ┌─────────────┬──────────────┬──────────┴────┬───────────────┬──────────────────┐
   ▼             ▼              ▼               ▼               ▼                  ▼
┌────────┐  ┌──────────┐  ┌──────────┐  ┌─────────────┐  ┌────────────┐   ┌───────────────┐
│ Claim  │  │ Document │  │  Rule    │  │  External   │  │  Entity &  │   │ Reconciliation│
│Ingest  │  │  Intel   │  │  Engine  │  │  Validator  │  │  Graph     │   │   Service     │
│(Intake)│  │(OCR/extr)│  │(scoring) │  │  Gateway    │  │ (Entity360)│   │ (2A/2B/3B)    │
└────────┘  └────┬─────┘  └────┬─────┘  └──────┬──────┘  └─────┬──────┘   └───────────────┘
                 │             │               │               │
                 ▼             ▼               ▼               ▼
            ┌─────────────────────────────────────────────────────┐
            │   AI / LLM Gateway  (provider-pluggable)             │
            │   on-prem: vLLM + open weights | cloud: Bedrock      │
            │   prompt templates · tool-calling · PII redaction    │
            │   guardrails · response cache · token budgeting      │
            └─────────────────────────────────────────────────────┘

   ┌────────────────┐  ┌───────────────┐  ┌──────────────┐  ┌──────────────────┐
   │ Refund Scrutiny│  │     Case      │  │   Workflow    │  │  Audit (append-  │
   │ (gated checklist│  │  Management   │  │ Orchestrator  │  │  only, SHA-256   │
   │  + SLA clock)  │  │(evidence/notes)│ │  (Temporal)   │  │  hash-chained)   │
   └────────────────┘  └───────────────┘  └──────────────┘  └──────────────────┘

   Stores:  PostgreSQL (per-service schema; recursive CTEs / Postgres-AGE for ITC graph) ·
            Redis (cache only — NOT money-path locks) ·
            Object store (MinIO on-prem / S3 in cloud) for documents · OpenSearch (read models/search)
```

### Service responsibilities (one line each)

1. **API Gateway / BFF** — single entry; authn token validation, RBAC + field-level PII masking, request aggregation for dashboards, **long-poll endpoint for live queue/alert/audit updates** (see §11.6).
2. **Identity & Access** — officers, ranks, jurisdiction (Circle/Range) mapping; OIDC. Use **Keycloak** (self-hostable, air-gap friendly).
3. **Claim Ingestion (Intake)** — receives claims from GSTN feed / officer upload / bulk; normalises into the **Claim aggregate**; idempotent; emits `ClaimReceived`. (This is the diagram's *Claim Upload Worker*.)
4. **Document Intelligence** — OCR, layout parsing, field extraction ("bunching PDFs into entities"), tamper detection (ELA/metadata/font), duplicate detection (perceptual hash + SHA-256). Vision/LLM-backed. (Diagram's *OCR → entities → Output layer*.)
5. **Rule Engine** — evaluates the active rule set against a claim, produces per-rule `PASS/FAIL/WARN` + a weighted **risk score & band**. Rules are versioned data. (Diagram's *Claim Validator Engine: field/GST/reconcile validators*.)
6. **External Validator Gateway** — adapters for GSTN, ICEGATE, PFMS, eBRC/DGFT, PAN (NSDL), MCA21, IFSC/bank. Caching, circuit breakers, retries. (Diagram's *External Service Validator e.g. PAN*.)
7. **Entity & Graph (Entity 360)** — entity resolution + the related-GSTIN graph (shared PAN/director/address/bank); circular-ITC ring & shell-network detection.
8. **Reconciliation** — GSTR-1/2A/2B/3B diff engine and mismatch ticketing.
9. **Refund Scrutiny** — gated checklist state machine (ICEGATE/PFMS/BRC/GSTR-1/anti-evasion) + the 60-day SLA clock; sanction/withhold/reject.
10. **Case Management** — investigation cases: evidence bundles, tasks, notes, notices (DRC-01 etc.).
11. **Workflow Orchestrator (Temporal)** — drives the deck's 6-stage lifecycle as a durable saga with retries, timers and compensation.
12. **Audit** — append-only, hash-chained event log; CSV/PDF export; the system of record for "who did what when".
13. **AI / LLM Gateway** — the only component that talks to a model; provider-pluggable so on-prem and cloud differ by config, not code.
14. **Notification/Alerts + Analytics read service** — CQRS read models feeding Command Center / dashboards and pushing live fraud alerts.

### 1.1 Logical decomposition ≠ deployment units (don't run 14 services with 3 people)

The 14 items above are **bounded contexts** (code modules with clear ownership), **not** 14 things to deploy and operate on day one. Running 14 services + a zoo of stateful systems is the single biggest operational risk for a 3-person team. So:

**Ship a modular monolith — ~3 deployable units for the pilot:**

| Deployable unit | Contains | Runtime |
|---|---|---|
| **`core-api`** (modular monolith) | Gateway, Identity glue, Claim, Reconciliation, Refund, Cases, Audit, read models — all as internal modules behind clean interfaces | NestJS |
| **`ai-svc`** | Document Intelligence + rule-ML + LLM Gateway | Python/FastAPI |
| **`workers`** | Temporal workflow + activity workers (orchestration, external-validator adapters, rule evaluation) | NestJS/TS, scales horizontally |

Plus the platform pieces you *operate but don't write*: Postgres, Redis, object store, NATS, Temporal, Keycloak. Use a single `docker-compose` (pilot) / Helm chart (SDC) so the whole thing is one `up`.

**The boundaries are real in code (module interfaces + events), so a module can be lifted into its own service later — but only when load or team size justifies it.** This is "design for microservices, deploy as a monolith first." It keeps the operational surface tiny without painting you into a monolithic-coupling corner.

### 1.2 Agreed v1 starting architecture (validated with founding engineer)

The first build is deliberately small: **two services we write (`business-layer`, `ai-service`) + one ingestion worker, behind an API Gateway, over one Postgres.** No Temporal, no event bus beyond a single ingestion queue, no graph DB, no OpenSearch, no Keycloak yet. This is §1.1 taken one step further and is the right place to start.

```
 ┌─────────┐     ┌─────────────┐      ┌──────────────────┐     ┌──────────────────┐
 │ Officer │────►│     API     │─────►│  Ingestion Queue │────►│ Ingestion Worker │──┐
 └─────────┘     │   Gateway   │      └──────────────────┘     └──────────────────┘  │
                 │             │                                                       ▼
                 │             │      ┌───────────────────────────────────────┐   ┌──────┐
                 │             │─────►│            Business Layer             │◄─►│  DB  │
                 └─────────────┘      │  ┌─────────────────┐                  │   │      │
                                      │  │ Extraction Layer│◄────► AI Service │   └──────┘
                                      │  └────────┬────────┘   (OCR/extract/   │      ▲
                                      │           ▼             LLM, separate) │      │
                                      │  ┌─────────────────┐                  │──────┘
                                      │  │ Simple Validations│                │
                                      │  └────────┬────────┘                  │
                                      │     ┌─────┴──────┐                    │
                                      │     ▼            ▼                    │
                                      │ ┌────────┐  ┌──────────┐              │
                                      │ │  Rule  │  │ External │              │
                                      │ │ Engine │  │ Validator│              │
                                      │ └────────┘  └──────────┘              │
                                      └───────────────────────────────────────┘
```

**Components**
- **API Gateway** — single entry for the officer; authn + RBAC check + routing. (Auth can be a stub/JWT in v1; Keycloak later.)
- **Ingestion Queue + Worker** — decouples high-volume/bulk intake from the request. Worker normalises + **dedupes (`intake_hash`)** and persists the raw claim. *Lightweight queue — `pg-boss` on the same Postgres, or NATS; not Kafka.*
- **Business Layer** (one process, internal modules — chain runs cheapest-first):
  - **Extraction Layer** → calls **AI Service** for OCR/field extraction.
  - **Simple Validations** → fast deterministic checks (GSTIN/format/period/registration); fail-fast gate before the expensive checks.
  - **Rule Engine** → the deterministic scoring + rule library (LLD §7–§8); graph rules run as Postgres recursive CTEs, no separate graph DB.
  - **External Validator** → in-process adapters (GSTN/PFMS/ICEGATE/BRC/PAN) with timeouts + circuit breakers.
- **AI Service** — the one separate service (Python). Behind the **LLM Gateway** abstraction so it's Ollama/cloud per env (see `LAPTOP_DEV_SETUP.md`). v1 uses it for extraction only; rationale/notice-drafting can ride the same service later.
- **DB** — single Postgres, shared by the worker and the Business Layer. Use **separate schemas per module** so the §1.1 boundaries survive a future split.

**Three flows**
1. **Intake (async):** Gateway → Ingestion Queue → Worker → DB (raw claim persisted, deduped).
2. **Pre-screen (processing):** the Worker enqueues a *process* job the Business Layer consumes → Extraction → Simple Validations → Rule Engine ∥ External Validator → writes risk score/band + per-rule results + **audit** to DB. *(Recommended wiring — see "one seam to nail down" below.)*
3. **Officer review/decide (sync):** Gateway → Business Layer reads results from DB; officer sanctions/withholds/escalates (FSM + gate + RBAC enforced); transition written to DB + audit.

**What v1 defers (and how it grows into §1):** Temporal → in-process orchestration now (a status-column state machine + the ingestion/process queue); event bus → the single ingestion queue + direct DB writes; graph DB → Postgres CTEs; OpenSearch/read-models → query Postgres directly; Keycloak → stub auth; per-service DBs → one DB with per-module schemas. Each is a documented swap (`LAPTOP_DEV_SETUP.md`), so nothing here is throwaway.

**Non-negotiables that stay even in v1** (don't let "simple" drop these):
- **Audit, append-only + SHA-256 hash-chained** (LLD §9) — a table in the same DB, written by the Business Layer on every transition. CAG requirement; not optional.
- **Idempotent ingestion** (`intake_hash`) and **idempotent processing** so re-delivered jobs are safe.
- **Refund 60-day SLA clock** — with no Temporal timers, run a **scheduled job** (cron/`pg-boss` schedule) that scans `sla_due_on` and raises alerts.
- **Sanction gating** — refund sanction stays disabled until all required `external_validations` are GREEN and the checklist is complete (enforced server-side, never the button).
- **Deterministic, officer-led money path** — AI Service touches extraction only; scoring/decisions stay deterministic (BACKEND_DESIGN.md §3).

**The one seam to nail down:** what triggers Business-Layer processing after ingestion. The diagram shows the Gateway reaching both the queue and the Business Layer; keep intake and processing **both async via the queue** (Worker persists raw → enqueues a `process-claim` job → a Business-Layer consumer runs the pipeline). This preserves "fast, parallel, many claims" by scaling Business-Layer consumers horizontally — without adding Temporal. Reserve the direct Gateway → Business-Layer path for **synchronous officer reads/decisions**, not for the heavy pre-screen.

---

## 2. The claim lifecycle (deck's 6 stages → orchestration)

> **v1 note:** in the starting architecture (§1.2) this lifecycle runs as **in-process orchestration inside the Business Layer** (a status-column state machine driven by the ingestion/process queue) — *not* Temporal. The stages and ordering below are identical; only the orchestrator changes. Temporal is the scale-up swap when durable timers/retries justify it.

Modelled (at the target tier) as one **Temporal workflow** per claim. Independent steps run **in parallel** (fan-out), then aggregate (fan-in):

```
INTAKE        Claim Ingestion normalises + dedupes → emits ClaimReceived
              │
PRE-SCREEN    Orchestrator fans out IN PARALLEL:
              ├─ Document Intelligence  (OCR + extract + tamper + dup)
              ├─ External Validators    (GSTIN active, GSTR-1 match, PFMS, ICEGATE, BRC…)
              └─ Entity/Graph           (related entities, circular-ITC, shell linkage)
              ▼  (fan-in: gather all signals)
              Rule Engine evaluates active rules on the gathered signals
              → risk score + band + per-rule results + LLM-written rationale
              │
TRIAGE        Risk service sorts queue by  risk × age × exposure;
              below auto-approve threshold → AUTO_APPROVED; else → officer queue
              │
VERIFY        Officer opens Reconciliation Workbench / Refund Scrutiny checklist
              (gated: sanction button disabled until all external checks green)
              │
DECIDE        Officer: sanction / withhold / escalate-to-case / reject-as-false-positive
              │
LOG           Every transition above already emitted an immutable audit event
```

Why Temporal (or equivalent durable workflow engine): the 60-day clock, retries against flaky govt APIs, and "resume exactly where it left off after a crash" are exactly what it's built for, and it gives a free, queryable history of each claim — which doubles as audit corroboration.

---

## 2A. Data flow — claim through the pipeline (sequence)

### Happy path: claim intake → officer decision

```
Officer/GSTN   Gateway    Ingest    Temporal      DocIntel  ExtValidators  Graph    RuleEngine   Audit
   │             │          │          │             │           │          │          │          │
   │ POST claim  │          │          │             │           │          │          │          │
   ├────────────►│          │          │             │           │          │          │          │
   │             │ persist+ │          │             │           │          │          │          │
   │             │ idem-key │          │             │           │          │          │          │
   │             ├─────────►│ Claim row (status=PENDING), outbox→ClaimReceived           │          │
   │             │          ├──────────────────────────────────────────────────────────► append   │
   │             │          │ start WF │             │           │          │          │  (INTAKE) │
   │             │          ├─────────►│             │           │          │          │          │
   │  202 + claimId (UI shows "pre-screening")        │          │          │          │          │
   │◄────────────┤          │          │             │           │          │          │          │
   │             │          │          │  ── PRE-SCREEN: fan-out in PARALLEL ──          │          │
   │             │          │          ├────────────►│ OCR+extract                       │          │
   │             │          │          ├─────────────────────────► GSTIN/GSTR-1/PFMS/ICEGATE/BRC   │
   │             │          │          ├──────────────────────────────────► cycle/shell scan       │
   │             │          │          │◄────────────┤ ExtractedField[]  │          │          │
   │             │          │          │◄─────────────────────────┤ GREEN/RED/AMBER  │          │
   │             │          │          │◄──────────────────────────────────┤ linkage score        │
   │             │          │          │  ── fan-in: all signals gathered ──             │          │
   │             │          │          ├────────────────────────────────────────────────►│ evaluate│
   │             │          │          │◄────────────────────────────────────────────────┤ score+  │
   │             │          │          │   write RiskAssessment (immutable), set risk_band│ band+   │
   │             │          │          ├──────────────────────────────────────────────────────────► append
   │             │          │          │   TRIAGE: score<auto-approve? → AUTO_APPROVED : queue (PENDING_REVIEW)
   │             │          │          │   project read model → Command Center / Claims Queue (CQRS)
   │   (live) long-poll returns: claim now in my queue with risk band + rationale         │          │
   │◄────────────┤          │          │             │           │          │          │          │
   │ VERIFY: open workbench, GET claim + docs + rule results + external statuses (reads) │          │
   ├────────────►│ read models                                    │          │          │          │
   │ DECIDE: POST sanction│ │          │             │           │          │          │          │
   ├────────────►│ guard: all gates GREEN? RBAC? │  signal WF    │           │          │          │
   │             ├─────────────────────►│ transition (optimistic-locked) → SANCTIONED    │          │
   │             │          │          ├──────────────────────────────────────────────────────────► append (officer id, rationale)
   │◄────────────┤ 200      │          │  LOG: every transition above already audited    │          │
```

Key invariants visible here: the gateway returns **202 immediately** (no blocking on the AI/external legs); pre-screen legs run **concurrently**; the deterministic **RuleEngine is the only thing that sets risk_band**; the **sanction guard** re-checks gates + RBAC server-side (never trust the disabled button); **every transition emits an audit event**.

### Failure path: an external validator is down for hours/days

```
Temporal ──► ExtValidator adapter ──► (govt API timeout / 5xx)
   │              │
   │   retry with exponential backoff (Temporal activity retry policy, capped)
   │              │  still failing after policy window
   │              ▼
   │   ExternalValidation.status = UNAVAILABLE (not RED — absence ≠ adverse)
   │
   ├─ Pre-screen completes on available signals; rule that needed it → WARN, not FAIL
   ├─ Claim risk_band computed from what we have; flagged "incomplete verification"
   ├─ Refund sanction GATE stays RED for that check → sanction button disabled
   │     (this is correct: deck requires ICEGATE/PFMS/BRC verified before sanction)
   └─ Temporal keeps a durable timer; re-attempts when adapter circuit closes;
         on success → re-evaluate affected rules, update gate, notify officer.
```

So "service down" degrades to *incomplete verification that blocks sanction*, never to a wrong auto-approval or a lost claim. Poison messages that can't be processed after the retry policy go to a **dead-letter stream** (see §11.1) for manual triage — they never silently vanish and never block the partition.

---

## 3. Where AI/LLM is used — and where it is deliberately NOT

| Use case | AI? | How |
|---|---|---|
| OCR + field extraction from invoices/shipping bills/bank stmts | **Yes** | Vision-LLM / OCR model via LLM Gateway. Emits `ExtractedField{key,value,confidence}` — already in the frontend contract. |
| Tamper / forgery hints | **Yes (assistive)** | Vision model + classical CV (ELA, metadata). Deterministic CV gives the score; LLM explains it. |
| Duplicate invoice detection | **No (deterministic)** | Perceptual hash + SHA-256 checksum lookup. Reproducible. |
| GSTIN format, tax-period window, amount thresholds, formula checks (Rule 89(5)) | **No (deterministic)** | Pure rule code. Must be reproducible to the rupee. |
| 2A-vs-3B variance, GSTR-1 amount match, BRC realisation window | **No (deterministic)** | Arithmetic + external data. |
| Circular invoicing / shell linkage | **No (graph algorithms)** | Graph cycle detection + linkage scoring. LLM only narrates the finding. |
| Risk *score* | **No (weighted deterministic)** | Sum of rule weights; **explainable and stable**. ML model optional later as an *additional signal*, never the sole gate. |
| Decision rationale / "why was this flagged" in plain English | **Yes** | LLM summarises the deterministic rule results into officer-readable text. |
| Drafting notices (DRC-01, ASMT-10…) & case summaries | **Yes (human-reviewed)** | LLM drafts; officer edits & signs. |
| Officer Q&A / "explain this entity's risk" copilot | **Yes** | RAG over the claim's own evidence + rules; tool-calling into the read APIs. |

**Agentic tool-calling** lives in two places only: the Document-Intel extraction step and the optional officer copilot. The core pipeline is orchestrated deterministically (Temporal), not by an autonomous agent loop — this keeps latency, cost and auditability under control.

> Model choice: on-prem/air-gapped tier runs **open-weights models on vLLM** (a strong instruct model for reasoning/drafting + a vision model for docs). Private-cloud tier may route to **Claude via AWS Bedrock (Mumbai region)** through the same gateway interface. The gateway redacts PII before any cloud call and never sends raw taxpayer documents off-perimeter.

---

## 4. Performance & parallelism

- **Event-driven core** on NATS JetStream (lighter to self-host on-prem than Kafka; Kafka if scale demands). Producers use the **transactional outbox** pattern so DB-write and event-publish can't diverge.
- **Stateless workers, horizontally scaled** per service; competing-consumer pattern; **idempotent** by `claimId + step`.
- **Fan-out within pre-screen**: doc-intel, external validators and graph run concurrently; the slowest leg (external govt APIs) is bounded by per-adapter timeouts + circuit breakers, with cached results.
- **Caching (Redis)**: GSTIN registry lookups, supplier compliance ratings, rule config, computed risk — TTL'd. Govt-API responses cached aggressively (they change slowly).
- **CQRS read models** (OpenSearch / materialized views) so the Command Center and queues read pre-aggregated data and never block on the write path.
- **Backpressure & bulkheads**: each external adapter has its own worker pool so a slow ICEGATE can't starve doc-intel.
- **LLM is the latency long-pole** → it's off the critical "is this claim valid" path; extraction is batched and cached, and deterministic rules can complete a verdict even if rationale-text generation lags.

Target shape: a claim's deterministic pre-screen completes in **seconds** even when thousands are in flight; LLM rationale/drafting completes **eventually** and streams into the UI.

---

## 5 & 6. Low-Level Design & Data Model → see `LOW_LEVEL_DESIGN.md`

The detailed design lives in its own file: **[`LOW_LEVEL_DESIGN.md`](LOW_LEVEL_DESIGN.md)**. It contains the full PostgreSQL schema (DDL) for every entity, the enum catalog, state machines, the deterministic risk-scoring algorithm, the rule-engine internals, the audit hash-chain spec, the API surface, the domain-event catalog, and a frontend-type → table → endpoint traceability map — all aligned 1:1 with the frontend contracts (`src/lib/types.ts`, `src/mock/claims.ts`, `src/mock/rules.ts`).

At a glance, the design rests on these patterns (full table in LLD §3): **Saga/Orchestration** (Temporal), **Rules-as-data + Strategy** (no DSL — logic is code, params are data), **Chain of Responsibility** (rule pipeline), **Adapter/ACL** (external govt APIs), **Circuit Breaker/Retry/Bulkhead**, **Event Sourcing + CQRS** (audit + read models), **Transactional Outbox + Idempotent Consumer**, **State Machine** (status FSMs), **Specification** (queue filters), **Strategy/Factory** (LLM provider), and the **SHA-256 hash-chain** (audit).

**Bounded contexts** (own their tables; integrate via events + read models, not cross-context joins): Identity · Entity360/Graph · Returns&Invoices · Claim (intake/pre-screen/queue) · Rules&Scoring · External Verification · Reconciliation · Refund · Cases&Notices · Audit.

**Core aggregates:** the unified `Claim` (drives the queue, pre-screen, doc-intel, rule results) plus the downstream verification artifacts `RefundClaim` (gated checklist + 60-day SLA) and `ReconciliationTicket` (2A/2B/3B workbench), the versioned `RuleDefinition`, the immutable `RiskAssessment`, `ExternalValidation`, `Entity` (+ ITC graph adjacency), `Case`/`Notice`, and the hash-chained `AuditEvent`. See LLD §4–§5 for relationships and DDL.

---

## 7. Tech stack recommendation

| Layer | Recommendation | Why |
|---|---|---|
| Transactional/API services | **NestJS (TypeScript)** | **Directly reuses the frontend's `types.ts` as a shared `@gstshield/contracts` package** — fastest path to integration; good for I/O-bound orchestration. |
| AI / Doc-Intel / Rule-ML services | **Python (FastAPI)** | Best ML/CV/vLLM ecosystem; Devanshu's strength. |
| Rule-engine hot path (scale-up option) | **Go** | If per-claim scoring throughput becomes the bottleneck; isolatable behind the same event contract. |
| Orchestration | **Temporal** | Durable sagas, SLA timers, retries, free per-claim history. |
| Event bus | **NATS JetStream** (Kafka if scale demands) | Light to self-host air-gapped. |
| Primary DB | **PostgreSQL** (per-service schema) | Already what Supabase is; portable on-prem. |
| Cache | **Redis** | **Cache only.** Money-path concurrency uses Postgres optimistic locking + Temporal per-workflow serialization — never a Redis lock (see §11.3). |
| Object store | **MinIO** (on-prem) / **S3** (cloud) | S3-compatible API; air-gap friendly. |
| ITC graph | **Postgres recursive CTEs / Postgres-AGE** (Neo4j only at scale) | Avoids a separate stateful cluster in the pilot. |
| Search / read models | **OpenSearch** | Fast dashboards & full-text. |
| Identity | **Keycloak** | Self-hosted OIDC + RBAC. |
| LLM serving (on-prem) | **vLLM** + open-weights instruct & vision models | Air-gapped inference. |
| LLM (cloud tier) | **Claude via AWS Bedrock (Mumbai)** behind the gateway | In-region, swappable by config. |

Rationale for the polyglot split: a 3-person team should minimise languages. **TS + Python** covers everything, keeps the frontend contract DRY, and lets the AI engineer stay in Python. Go is held in reserve for one hot service, not adopted up front.

---

## 8. Integration with the current frontend (your aim #2)

The frontend is in great shape for this: it already (a) defines precise domain types, (b) isolates all backend access in `src/lib/api.ts` + react-query hooks, and (c) keeps most domain data in a swappable Zustand store seeded from mocks. So we use the **Strangler Fig** approach — replace mock seeds with real endpoints one module at a time, with **zero rewrite** of components.

### Two deployment contexts, two answers (revised after design review)

Earlier this section recommended self-hosting Supabase in the SDC to minimise frontend churn. **Reversed.** Self-hosting Supabase (GoTrue + Realtime + Postgres extensions + Studio) is a large attack surface that a government SDC security review will scrutinise hard, and it duplicates capabilities the gateway already needs (auth via Keycloak, live updates via long-poll — §11.6). The frontend-churn saving isn't worth carrying that surface into production. So split by context:

**Hosted demo / sales pilot (outside the SDC):** keep the existing cloud Supabase exactly as-is. Zero work, great for demos. This is the current `.env` setup — fine *only* because no real taxpayer data touches it.

**Production inside the SDC: pure gateway + plain Postgres. No Supabase.** Smaller, more defensible footprint for the security review; one auth system (Keycloak), one ingress (the gateway).

### Migration path (Strangler Fig) — production target

**Phase 0 (contract):** publish `src/lib/types.ts` + the `Claim`/`RuleDef` types as a shared `@gstshield/contracts` package, consumed by both frontend and the NestJS gateway. One source of truth.

**Phase 1 (gateway facade):** introduce the API Gateway exposing REST (reads/commands) + a **long-poll endpoint** (live queue/audit/alert updates — §11.6) + a presigned-URL upload endpoint — i.e. the gateway covers everything the Supabase client did. Plain Postgres behind it; backend services write via the outbox pipeline and project read models.

**Phase 2 (swap the data layer in one file):** the frontend's backend access is already isolated in `src/lib/api.ts`. Reimplement those hooks (`useAuditTrail`, `useSources`, `useUploadSource`, …) against the gateway instead of the Supabase client. **Components and routes don't change** — they consume the same hooks/types. This is the bounded cost of dropping Supabase: roughly one file, not a rewrite.

**Phase 3 (strangle the mocks):** module by module, replace the Zustand seed (`seedTickets`, `seedRefunds`, `seedCases`) with react-query reads from the gateway. Order by value: Claims Queue & Pre-screen → Refund Scrutiny (SLA + checklist) → Reconciliation → Entity 360 & Cases → Rules admin → live Alerts. Zustand actions (`updateRefund`, `addCase`…) swap their bodies from local edits to gateway mutations.

**Net frontend change:** a contracts package + a rewritten `api.ts` + swapping store action bodies. The 18 routes and all components keep working throughout — the frontend was built against an interface, not the mocks, which is what still makes #2 "easy" even without Supabase.

> **Why this is now the recommendation, not the fallback:** §11.4 (security review) and the air-gap constraint make minimal attack surface worth more than the ~one-file frontend saving. The demo keeps Supabase; production never ships it.

---

## 9. Phased delivery (maps to the deck's 5-week pilot)

1. **Foundations:** contracts package, API Gateway + Keycloak RBAC, Postgres, event bus, audit service (hash-chain), **observability + CI/CD baseline from day one** (§11.2, §11.5).
2. **Core pipeline:** Claim Ingestion + Temporal lifecycle + Rule Engine (deterministic rules from `mock/rules.ts`) + risk scoring + Triage. → delivers "80% pre-screen reduction" and the AI-pre-screened queue.
3. **Verification gates:** External Validator Gateway (GSTN/ICEGATE/PFMS/BRC) + Refund Scrutiny checklist + 60-day SLA. → delivers the "refund clock met" promise.
4. **Intelligence:** Document Intelligence (OCR/extract/tamper/dup) + Entity/Graph (circular-ITC, shell). → delivers "fraud flagged at intake".
5. **Casework & oversight:** Case Management + Notices (LLM-drafted) + Command Center read models + live alerts.

---

## 11. Cross-cutting concerns (added in design-review v2)

### 11.1 Failure handling, retries & dead-letter
- **Transient failures** (govt API 5xx/timeout, model server busy): Temporal activity **retry policy** — exponential backoff, capped attempts, capped total duration. The workflow is durable, so it survives worker/process crashes and resumes.
- **External API down for an extended period**: adapter **circuit breaker** opens; the dependent `ExternalValidation` is marked `UNAVAILABLE` (≠ `RED`); sanction gate stays closed; Temporal re-attempts when the circuit closes. See §2A failure path.
- **Poison / unprocessable messages**: after the retry policy is exhausted, the event goes to a **dead-letter stream** (NATS JetStream DLQ / Kafka DLT). A small admin view lists DLQ items with the failure reason for manual replay or discard. Nothing is silently dropped; a stuck message never blocks its partition (use per-key, not global, ordering).
- **Idempotency everywhere**: consumers keyed by `claimId + step`; ingestion deduped by `intake_hash`. Re-delivery is safe.
- **Compensation**: the sanction transition is the only externally-visible side effect on money; it is guarded and only reached after gates are green, so there is little to compensate — but the saga defines compensations for any half-applied multi-step action (e.g. notice drafted but not sent).

### 11.2 Observability (non-negotiable for an SLA system)
- **Distributed tracing**: OpenTelemetry across gateway → workflow → activities; the `claimId` is the trace baggage so an officer's complaint maps to one trace end-to-end. Jaeger/Tempo backend (self-hostable).
- **Metrics**: Prometheus + Grafana. First-class dashboards: claims/sec, pre-screen P50/P95/P99 latency, per-external-adapter success rate & latency, DLQ depth, Temporal task-queue backlog, **refund SLA clock** (claims within N days of the 60-day deadline), LLM token spend & latency.
- **Structured logging**: JSON logs with `claimId`/`actor`/`traceId`; centralised (Loki/OpenSearch). Note the audit trail (LLD §9, `audit_events`) is *not* logging — it's the legal record; logs are operational.
- **Alerting**: page on SLA-clock breach risk, DLQ growth, circuit-breaker open, ingestion lag, error-rate SLO burn. This is what turns "6% interest penalty" into "we got paged 5 days early."

### 11.3 Concurrency & correctness on the money path (no Redis locks)
- **Single-writer per claim**: a claim has exactly one Temporal workflow execution; state transitions are serialized through it — no two workers race the same claim.
- **Optimistic concurrency in Postgres**: state-changing rows carry a `version` column; updates are `WHERE version = :expected` and fail-and-retry on conflict. This is the **fencing mechanism** — correct under partitions and GC pauses, unlike a Redis lease.
- **Redis is cache only.** No distributed-lock-protected money operations. (Removes the Redlock/fencing-token risk the review flagged entirely, rather than trying to make Redis locks safe.)

### 11.4 Security review surface (scope this early with the SDC team)
- **Drop Supabase in production** (see §8) — one auth system (Keycloak), one ingress (gateway) is a smaller, more reviewable surface than GoTrue + Realtime + Postgres extensions + Studio.
- **Secrets**: HashiCorp Vault (or SDC-approved equivalent); no secrets in env files or images. **Rotate the keys currently committed in `.env`** before anything leaves the demo.
- **Encryption**: AES-256 at rest, TLS 1.3 in transit, BYOK/HSM in the cloud tier (matches deck §6).
- **Air-gap artifact delivery**: signed container images + Helm charts delivered as offline bundles (the deck already promises "signed artefact releases"); no outbound package pulls at deploy time.
- **Network topology**: gateway in a DMZ segment; data stores + workers + model server on an internal segment with no egress; explicit east-west allow-list.
- **Get the deployment-surface list in front of the dept's security team in Week 1**, not at handover — it gates everything.

### 11.5 Deployment / CI-CD / IaC
- **IaC**: everything in Terraform (infra) + Helm (workloads); no hand-built servers. Reproducible into SDC or private cloud from the same definitions.
- **CI**: build → unit tests (rule strategies especially) → SBOM + vulnerability scan → **sign the artifact** → publish to an internal registry. The signed bundle is what crosses into the air-gap.
- **CD**: GitOps (Argo CD) inside the perimeter where allowed, else a documented signed-bundle apply procedure for the truly air-gapped case.
- **Patch strategy**: monthly signed-release cadence + an out-of-band path for criticals; documented because a govt SDC won't auto-update.
- **Environments**: dev (cloud) → staging (mirrors SDC topology) → prod (SDC). DB migrations versioned and forward-only (audit table stays append-only).

### 11.6 Live updates: long polling first (not WS/SSE)

Officers need the queue, fraud alerts and audit feed to refresh "live", but we **start with long polling**, not WebSocket/SSE:

- **Why long poll first:**
  - The frontend *already* polls — `useAuditTrail` uses react-query `refetchInterval: 8_000` ([src/lib/api.ts](src/lib/api.ts#L63)). Long polling is a natural, minimal evolution, not new client machinery.
  - **Stateful connections are fragile through a government DMZ**: proxies, load balancers and WAFs in an SDC frequently buffer or drop long-lived SSE/WS connections. A plain HTTP request that returns within a bounded timeout sails through standard proxy config.
  - It's **stateless on the server** — no connection registry, no sticky sessions, no per-connection memory; scales with the same horizontal worker model as every other REST call and survives a pod restart transparently.
  - Smaller security-review surface (no WS upgrade handshake to vet) — consistent with §11.4.

- **How it works:** the client calls `GET /updates?since=<cursor>&topics=queue,alerts,audit`. The gateway holds the request open up to ~25–30 s (under typical proxy idle limits); it returns immediately if changes exist after `cursor`, otherwise returns `204`/empty at timeout and the client re-requests. The `cursor` is a monotonic position (e.g. the audit `seq` / a per-officer change watermark) so no update is missed or duplicated across reconnects. The gateway wakes a parked request when the outbox/read-model projector signals a relevant change (Postgres `LISTEN/NOTIFY` or a Redis pub-sub tickle) — so it's near-real-time, not a fixed 8 s tick, without a persistent socket.
- **Fallback:** if a proxy still misbehaves, degrade to fixed-interval polling (exactly today's `refetchInterval`) by setting the hold timeout to 0 — same endpoint, no code change.
- **Upgrade path:** the endpoint contract is connection-agnostic, so swapping in **SSE** (one-way server→client, the natural next step) or WebSocket later is a transport change behind the same `since`-cursor semantics — revisit only if poll volume or latency demands it.

## 12. Service levels (SLO framework — numbers TBD with the dept)

Final targets need the dept's volume figures (§13), but the design is sized against this structure so the gaps are explicit, not vague:

| SLO | Placeholder target | Sized by |
|---|---|---|
| Deterministic pre-screen latency (intake → risk band, **excl. flaky external APIs**) | P95 < 5 s, P99 < 15 s | rule-engine + doc-intel worker pools |
| End-to-end pre-screen incl. external validators | P95 < 2 min (cache-warm), bounded by govt-API SLAs when cold | adapter timeouts + cache hit-rate |
| Sustained throughput | e.g. 5–10k claims/day, peak ×3 | worker replica count, NATS partitions |
| LLM rationale/draft (off critical path) | P95 < 30 s, async | vLLM GPU sizing |
| Platform availability (business hours) | 99.5% pilot → 99.9% prod | HA Postgres, multi-replica workers |
| Refund SLA safety margin | alert at deadline − 7 days | Temporal timers |

Method to finalise: take the dept's claims/day + peak factor + average documents/claim → derive worker replicas, GPU count, and NATS partitioning; load-test in staging against these before go-live.

---

## 13. Open items to resolve in requirements gathering (highlighted unsolved aspects)

- **Exact GST rules & thresholds** — the deck promises "20+ configurable rules"; the real legal rules + auto-approve/auto-reject limits come from the dept. The rules-as-data design absorbs this without rework.
- **GSTN/ICEGATE/PFMS/BRC access** — API availability, auth, rate limits, and whether air-gapped deployment means *batch file exchange* instead of live APIs. This materially affects the External Validator Gateway (live adapters vs. scheduled imports).
- **Deployment tier decision** — air-gapped on-prem vs. private cloud — finalises the LLM choice (self-hosted vs. Bedrock). Design is provider-pluggable either way.
- **Model selection & sizing** — which open-weights instruct + vision models, and GPU budget in the SDC.
- **PII masking policy** — exact field-level masking rules per officer rank.
- **Volume/SLA targets** — claims/day and peak concurrency to size worker pools and the queue.
- **Source-of-record decision** — keep self-hosted Supabase long-term, or migrate to pure gateway (Phase 1 vs. full target in §8).
```

