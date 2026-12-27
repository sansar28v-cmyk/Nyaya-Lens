# Final acceptance — NYAYA-LENS

Legend: **PASS** = demonstrated by an automated test or a live request against the running build · **PARTIAL** = works with a stated limitation · **FAIL / NOT DONE** = not implemented or not verified.
Evidence: `npx vitest run` → 5 files, 44 tests passing; `next typegen`, `tsc --noEmit`, `npm run build`, and `build_and_start` all pass; live smoke test run with `curl` against the production server (demo login → persona → consent → investigation → SSE → upload → confirm → reassessment).

| # | Criterion | Result | Evidence / notes |
|---|---|---|---|
| 1 | Runs locally via one command | **PARTIAL** | `make demo` (docker Postgres → schema → seed → build → start) is provided. In this sandbox Postgres was pre-provisioned and `make demo` itself was not executed (no Docker). |
| 2 | Auth + persistence after refresh | **PASS** | Live: signup/login/demo/logout routes; httpOnly JWT cookie; `/dashboard` → 307 to `/login?next=` when anonymous, 200 when signed in; `tests/ui/protected.test.ts`. Rate limits on auth routes. |
| 3 | Onboarding resumable | **PASS** | Autosave (debounced PUT) stores `onboarding_step` + data; wizard hydrates from `/api/profile`. UI test covers validation. Resume-after-reload not covered by an automated browser test. |
| 4 | Scheme search returns DB results | **PASS** | `/api/schemes` and `/api/discover` are DB queries (11 seeded schemes). Optional LLM query parsing falls back to keywords. |
| 5 | Investigation streams real events | **PASS** | SSE replays/streams `agent_events` rows; live check showed 78 events for a full run; `tests/agents.test.ts` asserts persisted event types and ordering; `tests/ui/screens.test.tsx` renders them. |
| 6 | Criteria show all five states | **PASS** | Rule tests + full-run test assert MET, NOT_MET, NEEDS_VERIFICATION, NOT_APPLICABLE all occur; UNKNOWN covered by the paused-run test. UI renders each with distinct pills. |
| 7 | Unknown handled | **PASS** | Unit: UNKNOWN income ⇒ overall `INCOMPLETE`, never eligible/ineligible. Workflow: missing essentials pause the run (AWAITING_USER); “continue with unknowns” or answering both tested. |
| 8 | Evidence inspectable | **PASS** | Expandable criteria show requirement, machine-readable rule, evidence required, user data used, result, reason, confidence, source, timestamp, evidence refs (`SchemeDetail`). Evidence + sources panel in the workspace. |
| 9 | Upload → OCR → confirm → mapping | **PARTIAL** | Upload, validation, text-PDF extraction, classification, field extraction, explicit confirm, scheme mapping all PASS (`tests/documents.test.ts`, live). **Image OCR (Tesseract) is not installed**: images/scans are accepted, flagged `OCR_UNAVAILABLE`, and the user enters values manually. |
| 10 | Missing docs detected | **PASS** | DocumentAgent gap report (`missing_docs`, `pending_confirmation`, `needs_verification`) → tasks `obtain:`/`upload:`/`confirm:`; asserted in tests. |
| 11 | Action plan generated | **PASS** | Versioned `action_plans` + dependency-aware `tasks`; shared-document task ranks first with “Shared evidence” explanation (test + live). |
| 12 | Task completion triggers reassessment | **PASS** | `tests/documents.test.ts` (route-level) and UI test; blocked tasks reject completion (409). |
| 13 | Critic can reopen nodes | **PASS** | Fault-injected unsupported claim ⇒ `verification_failed` → `replanning` → Eligibility node re-run (×2); invalid plan ⇒ Strategy reopened; loop limit = 3 asserted. The fault injection is internal (tests only) — there is no UI control to trigger it. |
| 14 | Failures retryable | **PASS** | Failed node preserves prior outputs; `POST /api/runs/:id/retry` resumes from the failed node (ProfileAgent/Eligibility run counts stay 1). UI shows error + Retry (tested). |
| 15 | Every nav item works | **PASS** | All 25 public/app/API GET routes returned 200 when signed in. Unavailable features are labelled (email/SMS, per-device sessions). |
| 16 | No fake logs / dead buttons | **PASS (with caveat)** | Event log is DB-backed only. Landing hero graph is explicitly labelled illustrative/fictional; landing counters are live DB counts, not statistics. Not audited with an automated dead-link crawler. |
| 17 | Mobile layouts | **PARTIAL** | Responsive Tailwind layouts, bottom bar + drawer nav, stacked workspace columns. **Not visually verified at 375/768/1280** (no browser available in this environment). |
| 18 | No dark violet/blue styling | **PASS** | Palette is the locked ivory/cream/orange/sage tokens; no gradients, glow or glassmorphism; sticky headers use solid ivory (no blur). |
| 19 | Official sources + verification dates shown | **PARTIAL** | Source URL, publisher, last-reviewed date, last-verified date (“—” when never) and reachability result are shown. **No scheme is verified against an official page**; every scheme is `DEMO_UNVERIFIED` with the “DEMO DATA — NOT VERIFIED” badge. Source-check failure ⇒ source UNVERIFIED (tested + live; sandbox has no outbound network so live check failed as expected). |
| 20 | Disclaimer visible | **PASS** | Footer on public pages, app shell footer, readiness page, auth pages. |
| 21 | Demo works without personal data | **PASS** | Seeded demo account + three fictional personas + generated sample PDFs (4). |
| 22 | README complete | **PASS** | Install, env vars, architecture, tests, deployment, integrity notes. |

## Known gaps (not hidden)
- **Stack deviation**: Next.js/Drizzle instead of Vite/FastAPI/Alembic; custom graph engine instead of the LangGraph library; scrypt instead of Argon2/bcrypt; Recharts, RHF, react-i18next, shadcn/ui, Alembic not used. See ARCHITECTURE.md.
- **Playwright e2e: NOT DONE** (no browser in sandbox). Frontend coverage is Vitest + Testing Library only.
- **Scheme facts unverified** (see #19). Scheme data was cross-referenced against secondary summaries only.
- **Language**: the UI is English only. The Tamil option was removed on request (toggle, dictionary, landing section, settings card). Some data fields (`title_ta`, `name_ta`) remain in the schema but are unused.
- **LLM adapters** (Gemini/OpenRouter) are implemented but **untested against live APIs** (no keys in sandbox). Deterministic mode is what was tested.
- **Deletion request** is recorded only; automated erasure is not implemented. **Password-reset** link is logged to the server console (no email provider).
- **Run execution is in-process** (fire-and-forget with a per-case lock); a server restart mid-run leaves it `RUNNING` until retried — suitable for a demo host, not a serverless one.
- **a11y**: skip link, focus rings, labelled controls, `prefers-reduced-motion` handling, ARIA on tabs/accordions; no automated axe audit or manual screen-reader pass was run. Contrast not measured.
- pgvector was not used (structured DB search sufficed).
