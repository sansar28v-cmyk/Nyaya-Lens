# NYAYA-LENS — *Every benefit. Within reach.*

An agentic government-benefit investigation platform: it **investigates** a citizen's situation (discover → investigate → verify → prepare → track → reassess) instead of chatting. Built for a Smart India Hackathon demo.

> **Stack note.** The brief asked for Vite + FastAPI + LangGraph-Python. This repo runs on a Next.js (App Router) + PostgreSQL + Drizzle platform, so everything was implemented in that stack with the same semantics. See [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) for the mapping table and honest list of deviations (e.g. a typed graph engine instead of the LangGraph library, scrypt instead of Argon2, no Tesseract OCR).

## Quick start
```bash
cp .env.example .env        # edit AUTH_SECRET
make demo                   # postgres (docker) + schema + seed + build + start on :3000
```
Without Docker, point `DATABASE_URL` at any Postgres and run `npm install && npx drizzle-kit push --force && npm run seed && npm run build && npm run start`.

Open http://localhost:3000 → **Try demo mode** (logs into the seeded demo account through the real backend; if the DB is down it fails honestly). In onboarding, load a *fictional* persona, consent, then start an investigation.

### Judge walkthrough
1. Onboarding → load a persona → consent. 2. Dashboard → *Start an investigation*; watch live events (each is a row in `agent_events`). 3. Documents → download a sample PDF → upload → review extracted values → **Confirm**. 4. Affected criteria turn green and the plan changes (reassessment run only for affected schemes). 5. Edit profile or complete a task → another reassessment. 6. Skip income in onboarding to see the workflow **pause** (AWAITING_USER) and *continue with unknowns*.

## Environment variables
See `.env.example`. `DATABASE_URL`, `AUTH_SECRET` (required in prod), `COOKIE_SECURE`, `GEMINI_API_KEY`/`OPENROUTER_API_KEY` (optional), `UPLOAD_DIR`, `AGENT_PACE_MS`. With no AI key the same workflow runs deterministically and the UI says **“Demo simulation — AI provider not connected.”** Secrets are only read server-side.

## Architecture (short)
- `src/lib/rules.ts` — deterministic rule engine; five states `MET | NOT_MET | UNKNOWN | NEEDS_VERIFICATION | NOT_APPLICABLE`; unknown ≠ ineligible. LLMs never decide eligibility.
- `src/lib/agents/*` — graph: profile → discovery → eligibility → document → strategy → verification (critic, loop-back ≤3) → finalize; checkpoints in `agent_runs.state`; pause/resume; retry from failed node; reassessment scoped to affected schemes.
- `src/app/api/**` — route handlers (SSE at `/api/runs/:id/events`).
- `src/db/schema.ts` — 21 tables. Data is user-scoped; every query checks ownership.
- `src/lib/llm.ts` — `LLMProvider` interface with Gemini + OpenRouter adapters; used only to summarise/parse text.

## Data integrity
Seeded schemes carry official source URLs, but facts were cross-referenced against *secondary summaries only*, so **all are `DEMO_UNVERIFIED`** and show the badge “DEMO DATA — NOT VERIFIED”. “Check source reachability” records an HTTP check (failure ⇒ source marked unverified); reachability is not content verification. Do not rely on this data for real applications. No Aadhaar/bank numbers are collected. All personas and sample documents are fictional.

## Tests
`make test` (Vitest, needs Postgres): rule operators, UNKNOWN handling, source-check failure, full runs, critic loop-back, loop limit, retry/resume, reassessment scope, plan generation, document upload→confirm→criteria flip, task completion→reassessment, cross-user access, protected routes, onboarding validation, dashboard loading/error, investigation event rendering, upload and task UI. A Playwright e2e is **not** included (see ACCEPTANCE.md).

## Deployment
The app is a single Node service (needs a long-lived process for run execution and SSE). Run it on Render/Fly/any container host with Postgres: build `npm run build`, start `npm run start`, run `npx drizzle-kit push --force` once. Set `AUTH_SECRET`, `COOKIE_SECURE=true`, `DATABASE_URL`. **Vercel serverless is not suitable** for the background agent runs and SSE as implemented; use it only for a static marketing split if desired. Uploaded files live on local disk (`UPLOAD_DIR`) — mount a persistent volume or swap `saveFile` for object storage.

## Disclaimer
NYAYA-LENS is an independent assistance tool. Eligibility assessments are informational and do not guarantee approval. Final decisions are made by the relevant government authority.
