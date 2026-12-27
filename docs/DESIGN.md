# NYAYA-LENS Design System

> **Visual Philosophy:** Light-first, warm civic editorial. Crisp high-contrast ink on warm off-white paper surfaces, anchored by a single strong burnt-vermilion accent and restrained botanical sage. No dark ambient glows, no neon gradients, no glassmorphism, no decorative blur.

All tokens live in `src/app/globals.css` inside `@theme` (and optional `[data-theme="dark"]` overrides). Components must reference token classes or CSS variables—never hard-coded hex values, pixel radii, or ad-hoc durations.

---

## 1. Color System

### Surface & Neutral Ramp
| Token | Light Hex | Dark Hex | Role |
|---|---|---|---|
| `--color-ivory` | `#FAF8F3` | `#161513` | Primary page canvas |
| `--color-cream` | `#F3EFE6` | `#1E1C19` | Sidebar, secondary bands, subtle containers |
| `--color-surface` | `#FFFFFF` | `#25221F` | Elevated cards, inputs, modals |
| `--color-warm` | `#E8E4DC` | `#302C27` | Hover fills, progress tracks, skeleton placeholders |
| `--color-line` | `#DCD7CE` | `#3A352F` | Default 1px borders and dividers |
| `--color-line-strong` | `#C5BEB2` | `#524B42` | Emphasized borders, active input outlines |

### Ink / Text Hierarchy
| Token | Light Hex | Contrast on Ivory | Role |
|---|---|---|---|
| `--color-ink` | `#171717` | 17.1:1 (AAA) | Headings, primary copy, active nav |
| `--color-ink2` | `#5F5A54` | 6.47:1 (AA+) | Supporting text, captions, inactive nav |
| `--color-ink3` | `#6E6861` | ~4.8:1 (AA) | Placeholders, subtle metadata |

### Brand & Accent Ramp
| Token | Light Hex | Contrast | Role |
|---|---|---|---|
| `--color-accent` | `#C8461E` | 4.82:1 w/ white (AA) | Primary buttons, small accent links, eyebrows, active indicator |
| `--color-accent-hover` | `#AE3A16` | 6.0:1 w/ white (AA) | Hover state for primary buttons |
| `--color-accent-vivid` | `#E45D32` | 3.55:1 (Large/UI) | Graphic strokes, ring charts, logo checkmark, display highlights |
| `--color-accent-soft` | `#FBE3DA` | — | Soft accent badge background |
| `--color-accent-ink` | `#9E3413` | 6.1:1 on soft | Text inside soft accent badges |
| `--color-sage` | `#4B573F` | 5.7:1 on softgreen | Secondary botanical accent (verified/ready states) |
| `--color-softgreen` | `#DCE8D6` | — | Soft sage surface |

### Semantic Feedback Tokens
| State | Text Token | Hex | Background Token | Hex | Contrast |
|---|---|---|---|---|---|
| Met / Eligible | `--color-met` | `#2F6B3F` | `--color-met-bg` | `#DCE8D6` | 5.01:1 (AA) |
| Warning / Unknown | `--color-amber` | `#8A5A0B` | `--color-amber-bg` | `#FBEBC8` | 5.03:1 (AA) |
| Error / Not Met | `--color-danger` | `#A8281F` | `--color-danger-bg` | `#F9DEDA` | 5.53:1 (AA) |
| Info / Reference | `--color-info` | `#25567B` | `--color-info-bg` | `#DCEAF5` | 6.2:1 (AA) |

### Optional Dark Mode
- Light mode is the default and primary experience.
- An optional `[data-theme="dark"]` toggle is available in the app top bar (`localStorage` key `nl-theme`).
- Dark mode uses warm charcoal surfaces (`#161513` / `#1E1C19` / `#25221F`) and desaturated semantic tones—never pure `#000000` or glowing accents.

---

## 2. Typography Scale

**Font Pairing:**
- **Display & Headings (`--font-display`):** `Manrope` (weights `500, 600, 700, 800`), tight tracking (`-0.02em` to `-0.04em`), `text-wrap: balance`.
- **Body & UI (`--font-body`):** `Inter` (weights `400, 500, 600`).
- **Tabular Numbers (`.num`):** `font-variant-numeric: tabular-nums` on all scores, percentages, rupee amounts, and notification counts.

| Role / Class | Size | Line Height | Tracking | Weight | Usage |
|---|---|---|---|---|---|
| `.display` | `clamp(2.75rem, 6.5vw, 5.75rem)` | `1.00` | `-0.04em` | `700` | Public hero headlines |
| `.display-2` | `clamp(2rem, 4.2vw, 3.5rem)` | `1.05` | `-0.03em` | `700` | Public section statements |
| `.text-h1` | `clamp(1.75rem, 2.5vw, 2.25rem)` | `1.15` | `-0.025em` | `800` | App page titles (`PageHeader`) |
| `.text-h2` | `clamp(1.25rem, 1.8vw, 1.5rem)` | `1.25` | `-0.02em` | `700` | Section headings |
| `.text-h3` | `1.125rem` (`18px`) | `1.35` | `-0.015em` | `700` | Card titles, empty states |
| `.text-body-lg` | `1.0625rem` (`17px`) | `1.60` | `0` | `400` | Lead paragraphs |
| `.text-body` | `0.9375rem` (`15px`) | `1.55` | `0` | `400` | Default body copy, inputs |
| `.text-caption` | `0.8125rem` (`13px`) | `1.45` | `0` | `400` | Hints, disclaimers, metadata |
| `.text-overline` | `0.75rem` (`12px`) | `1.30` | `+0.12em` | `600` | Uppercase page eyebrows |

**Mobile Input Rule:** On viewports `<= 640px`, `input`, `select`, and `textarea` enforce `font-size: 16px` to prevent iOS Safari auto-zoom.

---

## 3. Spacing, Radius & Elevation

### Spacing Scale (4px Base Grid)
Use Tailwind spacing utilities derived from the 4px (`0.25rem`) grid:
`4px (1)`, `8px (2)`, `12px (3)`, `16px (4)`, `20px (5)`, `24px (6)`, `32px (8)`, `40px (10)`, `48px (12)`, `64px (16)`, `80px (20)`.
- **Card internal padding:** `p-5` (`20px`) or `p-6` (`24px`).
- **Section vertical rhythm:** `space-y-6` (`24px`) or `space-y-8` (`32px`).
- **Page container:** `max-w-[1180px]` centered, `px-4 md:px-8`.

### Radius Scale (3 Levels + Pill)
| Token | Value | Usage |
|---|---|---|
| `--radius-sm` | `8px` | Skip link, small inline chips, inner nested elements |
| `--radius-md` | `12px` | Inputs, nav items, skeletons, list rows |
| `--radius-lg` / `--radius-card` | `20px` | Cards, empty states, error banners, panels |
| `--radius-full` | `9999px` | Primary/secondary buttons, status badges, icon buttons |

**Nested Radius Rule:** When placing a rounded element inside a padded container, maintain `outerRadius = innerRadius + padding` (e.g., `12px` inner element inside a `20px` card with `8px`–`12px` inset).

### Shadow Scale (3 Levels)
Warm-tinted layered shadows (`rgba(23, 23, 23, ...)`) for crisp surface separation without glow:
- `--shadow-sm`: Default cards, secondary buttons, active sidebar pill.
- `--shadow-md`: Interactive cards on hover, dropdowns, floating bars.
- `--shadow-lg`: Mobile navigation drawer, toast notifications, modals.

---

## 4. Motion & Micro-Interactions

- **Easing (`--ease-out-expo`):** `cubic-bezier(0.22, 1, 0.36, 1)` (exported as `EASE` in `src/components/ui.tsx`).
- **Durations:**
  - `--duration-fast` (`150ms`): Hover colors, border focus transitions, icon state changes.
  - `--duration-normal` (`300ms`): Button transitions, active nav pill (`layoutId`), drawer slide.
  - Scroll/mount reveals (`Reveal`, `PageHeader`, `Ring`, `Bar`): `0.45s–0.9s` using `EASE`.
- **Reduced Motion:** Global `@media (prefers-reduced-motion: reduce)` collapses all CSS animation/transition durations to `0.001ms` and disables smooth scroll; Motion components check `useReducedMotion()`.

---

## 5. Iconography

- All UI and navigation icons live in `src/components/icons.tsx`—no raw Unicode symbols (`◎ ⌕ ✦ ⚙ 🔔`) for navigation or status indicators.
- Uniform `24×24` viewBox, `stroke="currentColor"`, `strokeWidth={1.65}`, `strokeLinecap="round"`, `strokeLinejoin="round"`, `aria-hidden="true"`.
- Default size `18px` in navigation, `13px` (`strokeWidth={2}`) inside status pills.

---

## 6. Do / Don't

| Do | Don't |
|---|---|
| Use `bg-ivory`, `bg-cream`, `bg-surface` for visual hierarchy | Stack heavy borders everywhere when spacing already groups items |
| Use `text-accent` (`#C8461E`) for clickable text & buttons | Use `#E45D32` for small text on white/ivory (fails 4.5:1 AA) |
| Use `var(--radius-md)` / `var(--radius-lg)` | Invent ad-hoc `rounded-[18px]` or `rounded-[28px]` values |
| Keep cards calm with `--shadow-sm` / `--shadow-md` | Add neon glows, backdrop-blur glassmorphism, or dark ambient gradients |
| Include `tabular-nums` (`.num`) on all counters and scores | Let numbers jump horizontally during count-up animations |
