# Progress notes

**Phase 1 — Foundation.** Design tokens (Tailwind v4 `@theme`), logo/favicon, base UI kit, auth (scrypt, JWT httpOnly cookie, rate limits, reset flow, demo mode) and protected routes. Gate: signup/login/logout against Postgres ✔ (exercised through the API in the final smoke test).
Stack note: built in Next.js + Drizzle because that is what the host platform runs (see ARCHITECTURE.md).

**Phase 2 — Vertical slice.** Onboarding (5 steps, autosave/resume) → profile in Postgres → 11 seeded schemes / 41 rules → pure rule engine (22 unit tests) → case → graph run (Profile → Discovery → Eligibility) streaming persisted events over SSE. Gate: persona run end-to-end, UNKNOWN handled ✔ (tests/agents.test.ts).

**Phase 3 — Remaining agents.** Document, Strategy, Verification Critic (loop-back, max 3), pause/resume (AWAITING_USER), retry-from-failed-node, Reassessment (scoped to affected schemes). Gate: critic reopens a node on an unsupported claim; retry resumes at the failed node ✔ (fault injection in tests).

**Phase 4 — Documents + plan.** Upload (type/size/magic-byte validation, private storage, per-user access) → text extraction → classification → extracted fields → explicit confirm → mapping → gap report → dependency-aware tasks → completion triggers reassessment. Gate: confirming an income certificate flips criteria and updates the plan ✔ (tests/documents.test.ts).

**Phases 5–7.** P1 pages (benefits+compare, readiness, cases, agents, notifications, profile, settings, help), English-only dictionary, landing page + motion, a11y basics, 51 Vitest tests, README, Makefile, docker-compose. Known gaps are listed honestly in ACCEPTANCE.md (no image OCR, no Playwright e2e, UI is English only — Tamil removed on request).
