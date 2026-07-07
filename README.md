# ClaimFlow (GSTShield)

An AI-assisted **GST refund & Input Tax Credit (ITC) intelligence** workspace. The app gives tax officers a single place to triage refund claims, investigate entities, reconcile ledgers, manage cases, and follow an audit trail — with rules and intelligence surfaced alongside the data.

This repository is the **frontend** (a [TanStack Start](https://tanstack.com/start) React app) wired to [Supabase](https://supabase.com/). It currently runs on mock data, with the production backend architecture documented separately (see [Documentation](#documentation)).

## Tech stack

- **Framework:** TanStack Start + TanStack Router (React 19, SSR)
- **Build tool:** Vite 7
- **Styling:** Tailwind CSS v4 + shadcn/ui (Radix primitives)
- **Data / state:** TanStack Query, Zustand
- **Backend-as-a-service:** Supabase (Postgres, Auth, Storage)
- **Deploy target:** Cloudflare (via Wrangler)

## Prerequisites

- **[Bun](https://bun.sh/)** ≥ 1.3 (recommended — the repo ships a `bun.lock`), **or** Node.js ≥ 20 with npm
- A **Supabase** project (free tier is fine) for the URL and anon/publishable key

## Getting started

### 1. Clone and install

```bash
git clone https://github.com/HarshYellare28/claimflow.git
cd claimflow

# with Bun (recommended)
bun install

# or with npm
npm install
```

### 2. Configure environment variables

Copy the example file and fill in your Supabase project values:

```bash
cp .env.example .env
```

| Variable | Description |
| --- | --- |
| `VITE_SUPABASE_URL` | Your Supabase project URL (`https://<ref>.supabase.co`) |
| `VITE_SUPABASE_PUBLISHABLE_KEY` | Supabase **anon / publishable** key (safe for the browser) |
| `VITE_SUPABASE_PROJECT_ID` | Your Supabase project ref |
| `SUPABASE_URL` | Same URL, used by the server entry |
| `SUPABASE_PUBLISHABLE_KEY` | Same anon key, used by the server entry |

> Use only the **anon / publishable** key here — never the `service_role` key. `.env` is gitignored and must not be committed.

Find these values in your Supabase dashboard under **Project Settings → API**.

### 3. (Optional) Apply the database schema

The Supabase schema lives in [`supabase/migrations/`](supabase/migrations/). With the [Supabase CLI](https://supabase.com/docs/guides/cli):

```bash
supabase db push
```

### 4. Run the dev server

```bash
bun run dev      # or: npm run dev
```

The app starts on **http://localhost:3000** by default (Vite will print the exact URL).

## Available scripts

| Command | What it does |
| --- | --- |
| `bun run dev` | Start the dev server with hot reload |
| `bun run build` | Production build |
| `bun run build:dev` | Build in development mode |
| `bun run preview` | Preview the production build locally |
| `bun run lint` | Run ESLint |
| `bun run format` | Format with Prettier |

(Swap `bun run` for `npm run` if you are using npm.)

## Project structure

```
src/
├── routes/         # File-based routes (cases, claims, entities, refunds, reconciliation, rules, audit, intelligence)
├── components/     # UI components (shadcn/ui + app components)
├── integrations/   # Supabase client + auth middleware
├── hooks/          # React hooks
├── lib/            # Utilities
├── mock/           # Mock data the app currently runs on
├── store/          # Zustand stores
├── router.tsx      # Router setup
└── server.ts       # Server entry (Cloudflare / Wrangler)
supabase/
├── config.toml
└── migrations/     # Database schema
```

## Documentation

Design and architecture docs live at the repo root:

- [`ARCHITECTURE.md`](ARCHITECTURE.md) — system overview
- [`BACKEND_DESIGN.md`](BACKEND_DESIGN.md) — production backend architecture (HLD)
- [`LOW_LEVEL_DESIGN.md`](LOW_LEVEL_DESIGN.md) — schema and low-level design
- [`LAPTOP_DEV_SETUP.md`](LAPTOP_DEV_SETUP.md) — how to run a laptop-friendly dev/demo stack

## Deployment

The app is configured for Cloudflare via [`wrangler.jsonc`](wrangler.jsonc):

```bash
bun run build
npx wrangler deploy
```
