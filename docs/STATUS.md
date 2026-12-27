# STATUS — Phase 1 Codebase Audit

> Naya Lens: an agentic government-benefit investigation platform. Investigates a citizen's eligibility across schemes, verifies evidence, generates an action plan, and re-plans when things change.

---

## Stack

| Layer | Technology |
|---|---|
| Framework | Next.js 16 (App Router) · React 19 · TypeScript 5.9 |
| Styling | Tailwind CSS v4 (`@theme` tokens) · hand-built components (no shadcn) |
| Animation | Motion (framer-motion successor) |
| Data fetching | TanStack Query v5 · custom `api()` fetch wrapper · SSE via `EventSource` |
| Backend | Next.js Route Handlers · Drizzle ORM · PostgreSQL |
| Auth | scrypt · JWT (httpOnly cookie) · `jose` |
| Validation | Zod |
| PDF | `unpdf` (read) · `pdf-lib` (generate sample docs) |
| AI | Optional Gemini / OpenRouter adapters (`src/lib/llm.ts`) — deterministic fallback when no key |
| Testing | Vitest · Testing Library |

---

## Routes & Pages (25 routes)

### Public (5)
`/` (landing) · `/schemes` · `/scheme/:id` · `/how-it-works` — all working.

### Auth (3)
`/login` · `/signup` · `/forgot-password` — working, demo mode auto-login supported.

### Flow (1)
`/onboarding` — 5-step wizard, autosave, persona loading — working.

### App / Protected (16)
`/dashboard` · `/app/discover` · `/app/benefits` · `/app/investigation/:caseId` · `/app/documents` · `/app/action-plan` · `/app/schemes/:id` · `/app/readiness/:id` · `/app/cases` · `/app/agents` · `/app/notifications` · `/app/profile` · `/app/settings` · `/app/help` — all routes return content and wire up to their APIs.

---

## What Works Well

1. **Full vertical slice** — the investigation loop (profile → discovery → eligibility → document → strategy → verification → finalize) is complete with SSE streaming, persisted events, pause/resume, retry, and scoped reassessment.
2. **Data integrity** — rule engine is deterministic; five criterion states; LLMs never decide eligibility; scheme data carries verification status and "DEMO DATA" badge.
3. **Existing design tokens** — an ivory/cream/accent-orange palette is defined in `globals.css` as Tailwind v4 `@theme` variables. Good starting palette; it just needs to be expanded, systematized, and enforced across all components.
4. **Component primitives** — `ui.tsx` has Button, Card, Badge, StatusPill, Ring, Bar, Skeleton, LoadingBlock, ErrorState, EmptyState, Toast, PageHeader, Reveal, Field, Counter. Solid foundations.
5. **Landing page ScrollHero** — impressive canvas-based bowl-glow animation with letter-reveal, scroll-linked graph, and responsive breakpoints. Custom CSS with considered mobile handling.
6. **Accessibility basics** — skip link, focus-visible outline, `prefers-reduced-motion` media query, `aria-label` on nav, `aria-live` on status messages, keyboard-navigable tabs.
7. **API layer** — comprehensive: 30+ endpoints, all user-scoped, rate-limited on auth routes.

---

## What Is Unfinished or Broken

### Likely Build Issue
- **`documents/page.tsx` line 109** — references `t_confirm` (a module-level `const`) where it should use `t("common.confirm")` or the existing constant. Also uses `confirmWindow` (line 112) instead of `window.confirm`. These are defined at the bottom of the file so they *do* work, but the naming is non-idiomatic and the `window.confirm` wrapper is oddly placed.

### Missing Image
- **ScrollHero references `/images/hero-aerial.jpg`** — this file is not present in the repo. The landing page will show a broken image in the split section.

### Incomplete / Placeholder Pages
- **Help** — only a static FAQ card and step list. No search, no contact mechanism.
- **Settings → Notifications** — just says "Email / SMS: Unavailable" with no controls.
- **Settings → Sessions** — says "Per-device session list: Unavailable" with no controls.

### Data Flow Gaps
- **No dark mode** — only `color-scheme: light` is set. No toggle, no dark tokens.
- **No `how-it-works` page content was read** — need to verify its completeness.
- **Scheme browser** (`/schemes`) uses a separate `browser.tsx` component; its contents should be verified.

---

## UI/UX Weaknesses

### Design System
1. **No formal type scale** — font sizes are ad-hoc (`text-sm`, `text-xs`, `text-lg`, `text-5xl`, `clamp()` in `.display`). No consistent scale defining body, caption, heading levels.
2. **No spacing scale** — gap/padding values are inconsistent (`p-5`, `p-6`, `p-7`, `p-8`, `px-3.5`, `px-4`, `px-5`). No 4px or 8px grid enforced.
3. **No shadow tokens** — the landing uses `box-shadow` in CSS, but app cards have no elevation distinction. Cards and elevated panels look flat.
4. **Radius inconsistency** — `--radius-card: 20px` is defined but components use `rounded-xl` (12px), `rounded-2xl` (16px), `rounded-[20px]`, `rounded-[24px]`, `rounded-[28px]`, `rounded-[32px]`, `rounded-full`. Seven different radii with no system.
5. **No motion tokens** — `EASE` constant is good but no defined `duration` tokens. Durations range from 0.3s to 1.4s ad-hoc.
6. **Font loading** — Google Fonts link in `<head>` loads Inter, Inter Tight, and Manrope. Inter Tight is only used in `scroll-hero.css` but loaded globally. No `font-display: swap` for performance.

### Layout
7. **Dense information architecture** — the investigation page packs three columns (case/profile, workflow+log, evidence) into a 1180px max-width. On 1280px screens the columns fight for space.
8. **Mobile bottom bar** — only shows 4 of 8 nav items plus a hamburger. The selection (Overview, Discover, Documents, Action Plan) may not match the most common tasks.
9. **No breadcrumbs** — deep pages like `/app/readiness/:id` have only a "← Back" text link.

### Visual Polish
10. **Monochrome app interior** — after the impressive landing page, the app interior is a flat grid of white cards on ivory. Cards lack subtle shadows, hover states are minimal (mostly color transitions), and there's no visual hierarchy between primary content and supporting panels.
11. **Unicode icons in nav** — `◎ ⌕ ✦ ◈ ▤ ☑ ▦ ⚙ ☺ ⚑ ?` render inconsistently across OS/fonts. Should be SVG or an icon set.
12. **No page transitions** — only `PageHeader` has a fade-in. Page changes are abrupt.
13. **No hover/active states on cards** — scheme cards, task cards, notification cards have no interactive affordance beyond text links.
14. **Tables (agents, compare)** — unstyled HTML tables with no zebra striping, no sticky headers, no hover rows.
15. **Empty state illustrations** — `Illustration` SVGs are small and identical in style but could be more distinctive per context.

### States & Interactions
16. **No skeleton screens for heavy pages** — `LoadingBlock` renders 3 pulsing rectangles regardless of page shape. Dashboard, benefits, investigation should have shaped skeletons.
17. **Toast is the only feedback mechanism** — no inline success states, no progress indicators for multi-step mutations.
18. **Document upload UX** — the drag zone, file type controls, and extracted field editors are functional but dense. The confirm flow buries the action below a scroll.
19. **Action plan kanban** — the 5-column grid (`lg:grid-cols-5`) collapses poorly on medium screens. Empty columns are hidden on mobile but `hidden lg:block` leaves gaps.

### Accessibility (beyond basics)
20. **Color contrast unverified** — `--color-ink2: #5F5A54` on `--color-ivory: #FAF8F3` and `--color-amber: #8A5A0B` on `--color-amber-bg: #FBEBC8` need WCAG AA measurement.
21. **Focus management** — drawer open/close doesn't trap or return focus. Modal overlay uses `<button>` for backdrop (good) but no `Escape` key handler.
22. **No `aria-describedby` on most form fields** — hints and errors exist but aren't programmatically linked.
23. **Ring and Bar components** — no high-contrast mode fallback. Pure color differentiation.

---

## File & Code Quality

- **All components in a flat folder** — `src/components/` has 11 files with no grouping. `ui.tsx` alone is 171 lines exporting 20+ components.
- **No barrel exports** — imports reference individual files directly (fine for tree-shaking, but `ui.tsx` is a barrel already).
- **Dead Tamil references** — `lang === "ta"` and `pick(x.name, x.nameTa)` checks throughout, but i18n is English-only. The code paths are harmless but add noise.
- **`scroll-hero.css` + `ScrollHero.tsx`** — 331 combined lines of imperative DOM manipulation that work impressively but won't benefit from React's rendering model. Maintenance risk.
- **Testing** — 51 Vitest tests, mostly backend/integration. UI tests are minimal (protected routes, dashboard loading, event rendering). No visual regression tests.


---

## Proposed Task List (Phase 2–4, ordered by impact)

### Phase 2 — Design System

| # | Task | Why |
|---|---|---|
| 2.1 | Define complete design token set: semantic color tokens (surface, text, border, interactive, feedback), type scale (7 sizes), spacing scale (4px grid), radius scale (3 levels), shadow scale (3 levels), motion (2 durations + ease) | Foundation everything else builds on |
| 2.2 | Register tokens in Tailwind v4 `@theme` and `globals.css`; remove all hard-coded color/size values from components | Single source of truth |
| 2.3 | Font optimization: self-host or add `font-display: swap`; drop Inter Tight if unused outside hero; audit font weights loaded | Performance + FOUT prevention |
| 2.4 | Replace Unicode nav icons with SVG icon set (inline, not a dependency) | Cross-platform consistency |
| 2.5 | Write `docs/DESIGN.md` documenting the system | Reference for all phases |

### Phase 3 — Build & Polish

| # | Task | Why |
|---|---|---|
| 3.1 | Add hero image (`/images/hero-aerial.jpg`) or a suitable placeholder | Broken image on landing |
| 3.2 | Restyle `AppShell`: sidebar + top bar refinement with shadows, better mobile drawer (focus trap, Escape key), consistent icon treatment | Most-seen frame |
| 3.3 | Dashboard: shaped skeleton, metric card hover states, subtle card shadows, secondary text hierarchy | First screen after login |
| 3.4 | Investigation page: improve 3-column layout responsiveness (stack on tablet), event log scrolling UX, workflow node cards with better status indicators | Core feature page |
| 3.5 | Benefits page: card hover/active states, compare table styling (sticky header, zebra rows), better readiness ring placement | Key user decision page |
| 3.6 | Documents page: improve upload zone, cleaner confirm flow, better field editor layout, preview modal instead of inline | Evidence workflow |
| 3.7 | Action plan: fix kanban responsive collapse, improve task card expand/collapse, cleaner dependency display | Task management |
| 3.8 | Auth pages: subtle illustration or brand moment on the login/signup left panel, form validation refinement | First impression |
| 3.9 | Onboarding: progress bar refinement, step transition polish, review summary card styling | Onboarding funnel |
| 3.10 | Secondary pages (cases, agents, notifications, profile, settings, help, readiness, scheme detail): apply design system, add missing interactive states | Completeness |
| 3.11 | Public pages (landing, schemes browser, how-it-works, scheme detail): apply refined tokens, polish cards | Public face |
| 3.12 | Page transitions: add route-level fade/slide using Motion | Perceived quality |
| 3.13 | Micro-interactions: button press feedback, card hover lift, accordion smooth open/close, toast entrance, notification badge pulse | Tactile feel |
| 3.14 | Responsive audit: test and fix layouts at 360px, 768px, 1280px | Mobile-first promise |
| 3.15 | Component reorganization: split `ui.tsx` into focused files, clean folder structure | Maintainability |

### Phase 4 — Quality Gate

| # | Task | Why |
|---|---|---|
| 4.1 | Color contrast audit (WCAG AA): measure and fix all text/background pairs | Accessibility compliance |
| 4.2 | Keyboard navigation: focus trap in drawer/modal, Escape handlers, logical tab order, visible focus rings everywhere | Accessibility compliance |
| 4.3 | ARIA: `aria-describedby` on form fields, `aria-expanded`/`aria-controls` audit, screen reader testing | Accessibility compliance |
| 4.4 | Build + lint: run `next build` + `eslint` + `tsc --noEmit`, fix all errors and warnings | Ship-readiness |
| 4.5 | Performance: lazy-load heavy pages, optimize images (Next.js `<Image>`), check bundle size, eliminate unnecessary re-renders | Load time |
| 4.6 | Dead code sweep: remove unused Tamil code paths, clean up module-level constants | Code hygiene |
