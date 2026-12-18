# Book Fork — Design System

> "Warm paper workspace": a warm cream canvas, charcoal ink, flat stone borders,
> small pastel surfaces, one orange accent, and an editorial serif/sans pairing
> (Instrument Serif + Geist).

This is the implemented visual system. The single source of truth for tokens is
[`src/app.css`](src/app.css); the authenticated product and auth chrome add their
component classes in [`src/app-ui.css`](src/app-ui.css). This document explains
the decisions and the rules that keep it coherent.

**Mode:** Operate for the product (`/app`, `/admin`), Persuade for the landing
page, Read for auth. The system is light-only.

---

## Surfaces

| Level | Token | Value | Role |
| --- | --- | --- | --- |
| Canvas | `--background` | `#fbf9f3` | Page and auth canvas — never pure white at the base |
| Card | `--card` | `#ffffff` | Content cards and panels |
| Muted | `--secondary` / `--muted` | `#efede7` | Quiet fills, pills, input surfaces |
| Border | `--border` | `#e0dbcf` | Hairlines, dividers, table rules |
| Input | `--input` | `#c9c3b6` | Form field outlines |
| Ink | `--ink` | `#222426` | Dark hero chamber and high-contrast surfaces |

## Colour

| Token | Value | Use |
| --- | --- | --- |
| `--foreground` | `#222426` | Primary text and ink-filled buttons |
| `--muted-foreground` | `#5f6368` | Secondary text, metadata, eyebrows |
| `--primary` | `#222426` | Primary buttons and high-contrast actions |
| `--orange` | `#e96d3e` | Small accent: eyebrow dots, live markers, selected details |
| `--success` | `#2e6a4d` | Completed, enabled, validated |
| `--warning` | `#8a5600` | Caution, review, awaiting payment |
| `--destructive` | `#a82d24` | Failed, destructive, validation errors |
| `--info` | `#2f5c9e` | Informational status and links |
| `--pastel-yellow` | `#fff5c4` | Stat cards and small highlights |
| `--pastel-blue` | `#cedef7` | Stat cards and small highlights |
| `--pastel-lavender` | `#ded4f9` | Stat cards and small highlights |

Use **semantic tokens and their Tailwind utilities** (`bg-background`,
`border-border`, `text-muted-foreground`, `bg-primary/10`). Reserve orange and
the pastels for accents and highlights, not body text or large decorative areas.

## Typography

- **Geist** (variable, self-hosted) via `--font-sans` for all UI and body copy.
  Weights 400 body, 500 UI/links, 600–700 headings. Never below 400.
- **Instrument Serif** via `--font-serif` for display, page titles and editorial
  headings. Normal weight with tight tracking.
- **Geist Mono** via `--font-mono` for eyebrows, IDs, counts, code and technical
  labels.
- **Fallbacks:** `Noto Sans Armenian` / `Noto Serif Armenian` for Armenian and
  `Source Serif 4` for Cyrillic display. Cyrillic sans (`Geist Cyrillic`) is
  applied only on `html:lang(ru)` so other locales do not download it.
- All faces are declared in [`src/fonts.css`](src/fonts.css) and served from
  `/static/assets/fonts/` (committed files; CSP is `font-src 'self'`).

| Role | Class / style |
| --- | --- |
| Display heading | `.bf-title` (serif, clamp 2.35–3.45rem, tracking `-0.022em`) |
| Page title | `.bf-title-sm` (serif, clamp 1.9–2.6rem) |
| Lead copy | `.bf-lead` (0.9375rem, muted, 62ch max) |
| Eyebrow | `.bf-eyebrow` (0.6875rem, uppercase, tracking `0.08em`, orange dot) |
| Mono / metadata | `.bf-mono` (0.75rem) |
| Body | 14–16px, `--foreground` or `--muted-foreground` |

## Shape & elevation

- Base radius is 4px (`--radius: 0.25rem`); small controls use `rounded-sm`,
  pills and avatars use `rounded-full`.
- **No drop shadows on content surfaces** — separate with a 1px `--border`
  hairline or a tonal shift between canvas, card and muted fills. The only
  elevation is `--shadow-pop` on genuinely floating overlays: dropdowns, menus
  and toasts.
- Cards are flat bordered rectangles (`.bf-card`) with `.bf-card-pad` or
  `.bf-card-head`; stat cards may use a pastel fill with `border-color:
  transparent`.

## Component conventions

Server-rendered templates compose a small set of shared classes from
`src/app-ui.css`; interactive islands use local shadcn-svelte/bits-ui primitives
in `src/lib/components/ui/` plus Tailwind utilities.

| Content block | Class / primitive |
| --- | --- |
| Shell and navigation | `.site-header`, `.shell`, `.nav-*`, `.mobile-nav-link` |
| Buttons | `.btn-bf` with `.btn-bf-primary`, `.btn-bf-outline`, `.btn-bf-ghost`, `.btn-bf-sm`/`.btn-bf-lg` |
| Page headers | `.bf-page`, `.bf-crumbs`, `.bf-page-head`, `.bf-eyebrow`, `.bf-title-sm`, `.bf-lead` |
| Cards and panels | `.bf-card`, `.bf-card-pad`, `.bf-card-head`, `.bf-card-title` |
| Stats | `.bf-stats` + `.bf-stat` (first neutral, following pastel) |
| Tables | `.bf-table` inside `.bf-table-wrap` |
| Status | `.bf-badge` with `is-success`, `is-error`, `is-warning`, `is-info`; `status_badge(status)` in `templates/components/status.html` |
| Progress | `.bf-progress` / `.bf-progress > span` (also Svelte progress primitive) |
| Forms | `.bf-input`, `.bf-select`, `.bf-textarea`, `.bf-file`, `.bf-check`, `.bf-label`, `.bf-form-grid` |
| Notices | `.bf-alert` with `.bf-alert-title` / `.bf-alert-body` |
| Empty states | `.bf-empty`, `.bf-icon-box`, `.bf-empty-title`, `.bf-empty-text` |
| Menus and sheets | Svelte `dropdown-menu` / `sheet` over bits-ui, with native `<details>` fallback |
| Auth providers | `.btn-bf .btn-bf-outline` inside the auth split panel |

## Layout & navigation

- App shell (`templates/layouts/base.html`): sticky translucent header with the
  brand seal, desktop nav, primary "New translation" action and account menu;
  skip link; global toast root; `main#main-content`; dark ink footer with
  workspace/library/account links. `.bf-wrap` constrains content to 1180px with
  1.25rem/2rem inline padding.
- Mobile navigation collapses to a sheet island with a native `<details>`
  fallback; account and mobile menus preload their chunk on hover/focus.
- Auth (`templates/layouts/auth.html`): split panel — editorial proposition on
  the left, carded provider buttons on the right; stacks on narrow screens.
- Dashboard: dark ink welcome hero, then a four-up stat strip (neutral + three
  pastel cards), then a 2/3 + 1/3 recent/quick-start grid.
- Detail and workflow pages: breadcrumbs, one page header with a single primary
  action, then carded content. Forms use a reading width or a 2-column form +
  estimate/action rail for the translation workflow.
- Navigation loads complete server-rendered pages. Interactive regions hydrate
  as Svelte islands after first paint; menus keep native `<details>` fallbacks.

## Motion

- 150–200ms colour/transform transitions, a soft rise on page enter, and a
  subtle progress/reveal choreography defined in `src/app.css`.
- `prefers-reduced-motion: reduce` collapses every animation and transition.

## Rules

**Do** keep the cream canvas, reserve orange for small accents, use 4px radii,
separate with hairline stone borders, use pastel surfaces sparingly, use
Instrument Serif for display/page titles and Geist for UI, keep mono for
technical text, and use semantic tokens only.

**Don't** use white as the page background, put two primary CTAs in one view,
add drop shadows to cards, use orange for large fills or body text, stack two
dark chambers on one screen, or use chromatic colour as decoration.

## Files

- `src/app.css` — Tailwind v4 import, design tokens, base typography, shared
  shell/marketing styles and motion.
- `src/app-ui.css` — `bf-*` product, auth and admin component classes.
- `src/fonts.css` — self-hosted `@font-face` declarations.
- `static/assets/fonts/` — committed woff2 files and OFL licences.
- `src/lib/components/app/` — Svelte islands (menus, estimate, job/review,
  providers, glossaries, invoice, toast).
- `src/lib/components/ui/` — local shadcn-svelte primitives (button, badge,
  dropdown-menu, sheet, tabs, progress).
- `templates/components/` — `brand`, `icons`, `nav`, `toast`, `status`,
  `analytics`.
- `templates/layouts/` — `base` (app), `auth`.
