# GSTShield — Laptop / Dev Working Model (component swaps)

> Companion to `BACKEND_DESIGN.md` (production architecture) and `LOW_LEVEL_DESIGN.md` (schema). This file lists the **easier substitutions** for getting a working version running on a single laptop for dev/demo.
>
> **Why these swaps are cheap:** the design has abstraction seams — the **LLM Gateway** (provider-pluggable), the **event-bus interface**, the **external-validator adapters**, and the long-poll **`since`-cursor** contract. Each production component swaps for a laptop-friendly one via **config/env, not a rewrite**. Build against the seam once; pick the implementation per environment.

---

## ⚠️ The one caveat that matters for this project

Free **hosted** LLM/OCR APIs (Gemini, Groq, OpenAI, Claude) **send the payload off your laptop**. For a government taxpayer-data product, make this a habit from day one:

- **Free hosted API → synthetic / demo claims only.**
- **Anything resembling real data → local model (Ollama).**

Because the LLM Gateway is an abstraction, switching between them is one env-var flip — so wire both from the start. This keeps the air-gap / data-sovereignty narrative (the core of the sales pitch) true even in development.

---

## Per-component swaps

| Component | Production (design) | Laptop-easy choice | Caveat / what you give up |
|---|---|---|---|
| **LLM (reasoning / drafting)** | vLLM + open weights | **Ollama** (one install, OpenAI-compatible API, runs Llama/Qwen on CPU/consumer GPU) — *or* a **free hosted API** (Gemini free tier, Groq free tier) | Free hosted = data leaves machine → **synthetic data only**. Ollama keeps the air-gap story true even in dev. |
| **Doc Intelligence / OCR / vision** | vLLM vision model | **Tesseract** (local OCR text) + small vision model via **Ollama** (moondream / llama3.2-vision) — *or* **Gemini free tier** (strong at doc extraction) | Lower extraction accuracy than a tuned vision model; fine for demo. |
| **Event bus** | NATS JetStream / Kafka | **pg-boss** (queue *inside the Postgres you already run* — zero extra infra) or **BullMQ** (Redis). NATS single-binary is also genuinely light if you want real pub/sub. | pg-boss/BullMQ have lighter delivery guarantees than JetStream; fine until scale. **Never Kafka on a laptop.** |
| **Orchestration** | Temporal | **`temporal server start-dev`** (single binary, in-memory — laptop-friendly) — *or* skip it: a **status-column state machine + pg-boss jobs**, 60-day SLA as a scheduled job | Without Temporal you hand-roll retries/timers; OK for demo, re-add for prod durability. |
| **Primary DB** | Postgres (per-context schema) | **One local Postgres** (docker one-liner) — *or* keep the existing **cloud Supabase** already wired into the frontend | Supabase-cloud = data leaves machine → demo data only. |
| **ITC graph** | Postgres-AGE / Neo4j | **Already Postgres** — recursive CTEs over the adjacency tables (LLD §5.2) | None — this was already the default. |
| **Search / read models** | OpenSearch | **Drop it** — query Postgres directly + `tsvector` full-text + materialized views | Lose fancy search/aggregation speed; irrelevant at laptop volume. (OpenSearch is a JVM RAM-hog — don't run it locally.) |
| **Cache / locks** | Redis (cache only) | **In-memory Map** for dev, or skip | None meaningful at one-user scale. |
| **Object store** | MinIO / S3 | **Local filesystem** — or MinIO single binary — or keep **Supabase Storage** (already wired) | None for demo. |
| **Identity** | Keycloak | **Stub auth**: simple JWT + the existing `src/mock/users.ts`, or a dev "login as" switcher | No real RBAC enforcement; frontend already has a current-user concept to lean on. |
| **Observability** | OTel + Prometheus + Grafana + Jaeger | **Structured console logs** (pino); optionally one `jaeger all-in-one` docker if you want traces | Defer dashboards / alerting entirely. |
| **Live updates** | long-poll endpoint (`/updates?since=`) | **Already laptop-trivial** — or the frontend's current `refetchInterval` polling | None. |
| **Deployment** | Helm in SDC | **`docker-compose up`** — or just run 2 processes with `bun run dev` | N/A. |
| **Service topology** | modular monolith (~3 units) | **1–2 processes**: `core-api` (NestJS) + `ai-svc` (Python). Can fold AI calls into core-api for a pure demo. | None. |

---

## Two recommended laptop stacks

### Option A — fastest demo (least code)
Keep the **existing Supabase** (already wired in the frontend for DB / storage / auth / realtime) as the whole backend; add **one `ai-svc`** that calls **Ollama or Gemini-free**; drive the pipeline with a **status-column state machine**.

- Pro: a visible AI pre-screen flow in days.
- Con: synthetic data only; not the real architecture.
- Use when: the next milestone is "show the dept a working flow."

### Option B — closer to the real architecture, still laptop-light
`docker-compose` with **Postgres + pg-boss (queue) + Ollama**; **NestJS `core-api` + Python `ai-svc`**; **Tesseract + Ollama** for docs; **Temporal dev-server** if you want real orchestration; **stub auth**; **console logging**.

- Pro: the modular-monolith design at ~1/10th the infra; every piece is a drop-in for its production counterpart, so nothing built gets thrown away.
- Con: a bit more setup than A.
- Use when: this is the foundation you'll grow into the pilot.

**Recommendation:** **B** if this becomes the real codebase; **A** if you just need a working demo next.

---

## Swap matrix (laptop → SDC/prod), all behind the same seams

| Seam | Laptop env | Production env |
|---|---|---|
| `LLM_PROVIDER` | `ollama` / `gemini` | `vllm` (on-prem) / `bedrock` (cloud tier) |
| `OCR_PROVIDER` | `tesseract+ollama` / `gemini` | `vllm-vision` |
| `EVENT_BUS` | `pg-boss` / `bullmq` | `nats-jetstream` |
| `ORCHESTRATOR` | `temporal-dev` / `inline-state-machine` | `temporal` |
| `DB_URL` | local Postgres / Supabase | SDC Postgres |
| `OBJECT_STORE` | `fs` / Supabase Storage | `minio` / `s3` |
| `AUTH` | `stub-jwt` | `keycloak-oidc` |
| `SEARCH` | `postgres` | `opensearch` |
| `OBSERVABILITY` | `console` | `otel+prometheus+grafana` |

Wiring both ends of each row from the start is the whole point: the laptop model and the SDC model differ by configuration, not by code.
