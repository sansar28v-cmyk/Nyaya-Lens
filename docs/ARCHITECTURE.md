# NYAYA-LENS — Architecture

> **Stack deviation (documented, deliberate).** The sandbox/platform this repo runs in is a Next.js (App Router) + PostgreSQL + Drizzle ORM project that is built and health-checked as a single Node service. The brief's Vite + FastAPI + Alembic + LangGraph-Python stack cannot run here, so every requirement was re-implemented in the host stack:
>
> | Brief | Implemented as |
> |---|---|
> | React + Vite, React Router | Next.js 16 App Router (React 19, TypeScript) |
> | shadcn/ui | Hand-built accessible components in `src/components/ui.tsx` (Tailwind v4 tokens) |
> | FastAPI + SQLAlchemy + Alembic | Next.js route handlers + Drizzle ORM + `drizzle-kit push` |
> | LangGraph (Python) | A typed state-graph runner (`src/lib/agents/engine.ts`) with the same semantics: nodes, conditional edges, per-node checkpoints persisted in Postgres (`agent_runs.state`), pause/resume, retry-from-failed-node |
> | pytest | Vitest |
> | react-i18next | Small typed English-only dictionary + React context (`src/lib/i18n.tsx`) |
> | Recharts / RHF | Inline SVG charts, controlled forms validated with Zod |
> | Argon2/bcrypt | `scrypt` (Node crypto, per-user salt, constant-time compare) |
> | Tesseract OCR | **Not installed.** PDFs/text are parsed (`unpdf`); images are accepted but flagged `OCR_UNAVAILABLE` and the user enters fields manually. Never faked. |

## Stack
Next.js 16 · React 19 · Tailwind v4 · Motion (framer-motion successor) · TanStack Query · Zod · Drizzle ORM · PostgreSQL · jose (JWT) · unpdf · pdf-lib (sample docs).

## Integrity rules → where enforced
1. Every event in the UI is a row in `agent_events` (streamed by SSE from the DB, never synthesized client-side).
2. Schemes: `src/lib/seed-data.ts`; all carry `verification_status`. Unverified → badge **DEMO DATA — NOT VERIFIED**.
3. Eligibility = `src/lib/rules.ts` (pure, deterministic). LLM (`src/lib/llm.ts`) only writes plan summaries / parses search text.
4. Five criterion states: `MET | NOT_MET | UNKNOWN | NEEDS_VERIFICATION | NOT_APPLICABLE`; overall status derived in `summarizeScheme`.
5. OCR values land in `extracted_document_fields` (unconfirmed). Only `POST /api/documents/:id/confirm` writes to the profile.
6. Reasoning is exposed as short decision reasons stored on each evaluation.
7. Disclaimer in footer and readiness pages.
8. No Aadhaar/bank numbers collected — only boolean `has_bank_account`.

## Data model (Drizzle, `src/db/schema.ts`)
users, user_profiles (jsonb `data` + `field_sources`), user_consents, schemes, scheme_sources, scheme_eligibility_rules, scheme_documents, cases, case_schemes, eligibility_evaluations (unique case/scheme/rule), documents, extracted_document_fields, document_scheme_mappings, action_plans (versioned), tasks (unique case/dedupe_key), agent_runs (state checkpoint), agent_events, investigation_evidence, notifications, reassessment_events, audit_logs.

Rule format: `{rule_id, field, operator(eq|neq|lt|lte|gt|gte|in|not_in|exists|between), value, unit, source_id, required_evidence[], verification_status}` plus optional `applies_if` (used to produce `NOT_APPLICABLE`).

## Agent state (`src/lib/agents/types.ts`)
`case_id, profile, candidate_schemes, eligibility_reports, document_inventory, gap_report, action_plan, verification_report, pending_user_questions, iteration_count, tool_call_count, errors[]`. `events[]` live in `agent_events` (not duplicated in state).

Graph: `profile → discovery → eligibility → document → strategy → verification → finalize`.
- profile: missing essential fields ⇒ `AWAITING_USER` (resume via `POST /api/runs/:id/resume`).
- verification: issues ⇒ route back to the earliest responsible node (max 3 loops), else finalize with warnings.
- failure: 2 attempts with backoff, then run `FAILED` with `failed_node`; `POST /api/runs/:id/retry` resumes from that node using the saved checkpoint.
- Reassessment run (`kind=REASSESS`): re-evaluates only affected schemes (computed from changed fields / document type / task schemes); other schemes' stored evaluations are reused.
- Safeguards: node timeout 25 s, tool-call budget 400, LLM-call budget 4, per-case serialization lock.

Events: workflow_started, agent_started, tool_called, tool_result, evidence_added, requirement_evaluated, missing_info, verification_failed, retry_started, replanning, workflow_paused, agent_completed, workflow_completed (+ `agent_failed`).

## Route map
Public: `/`, `/how-it-works`, `/schemes`, `/scheme/:id`, `/login`, `/signup`, `/forgot-password`.
Protected: `/onboarding`, `/dashboard`, `/app/discover`, `/app/schemes/:id`, `/app/investigation/:caseId`, `/app/documents`, `/app/action-plan`, `/app/benefits`, `/app/readiness/:id`, `/app/cases`, `/app/agents`, `/app/notifications`, `/app/profile`, `/app/settings`, `/app/help`.
API: `/api/auth/*`, `/api/profile`, `/api/consent`, `/api/schemes`, `/api/discover`, `/api/cases`, `/api/cases/:id`, `/api/cases/:id/runs`, `/api/runs/:id`, `/api/runs/:id/events` (SSE), `/api/runs/:id/resume|retry`, `/api/documents*`, `/api/tasks/:id`, `/api/notifications`, `/api/agents`, `/api/export`, `/api/demo/sample/:persona`, `/api/health`.

## Design tokens
ivory `#FAF8F3`, cream `#F3EFE6`, surface `#FFFFFF`, border `#DCD7CE`, warm-gray `#E8E4DC`, text `#171717`, text-2 `#5F5A54`, accent `#E45D32` (soft `#F07850`), sage `#68745A`, soft-green `#DCE8D6`. Semantic: green MET/verified, amber UNKNOWN/pending, red NOT_MET/errors only. Headings Manrope, body Inter, tabular-nums for data. Radii 16–24 px, 1px borders, 8px scale, ease `[0.22,1,0.36,1]`.
