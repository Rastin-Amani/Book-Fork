# ADR 0009 — Svelte islands and the warm paper design system

- **Status:** Accepted
- **Date:** 2026-12-18

## Context

The Phase 7/8 UI was a server-rendered HTMX shell with Alpine.js local state,
daisyUI components and partial-page swaps. The product needs a more expressive,
coherent visual system across the app, auth and admin areas, and richer
interactions (estimate, live job panel, review editing, provider/glossary tables
and invoice polling) without turning Book Fork into a SPA or moving
authorization and business rules into the browser.

## Decision

- **Complete server-rendered pages.** Every route renders a full Jinja document;
  internal navigation no longer swaps a partial region or depends on `HX-Request`.
- **Progressive-enhancement Svelte islands.** Interactive regions are marked with
  `data-island`, receive JSON props via `data-props`, and hydrate lazily after
  first paint. Menus ship native `<details>` fallbacks and forms work without
  JavaScript through `303` redirects.
- **Fetch/JSON contract.** `app/web/responses.py` answers `Accept:
  application/json` / `X-Requested-With: fetch` callers with `{"ok": true,
  "redirect": …}` (plus small resource payloads), while plain forms receive `303`.
  Islands poll and mutate through the same routes.
- **Vite build pipeline.** `vite build` bundles `src/main.ts`, lazy island
  chunks, Tailwind CSS 4 and the local shadcn-svelte/bits-ui primitives;
  `scripts/copy-build.mjs` publishes stable paths (`static/app.css`,
  `static/app.js`, `static/chunks/`, brotli sidecars). The Docker asset stage
  follows the same build.
- **CSP narrows.** Compiled same-origin scripts remove the need for
  `'unsafe-eval'`; inline style attributes remain allowed for positioning and
  progress indicators.
- **New visual system.** Warm cream paper, charcoal ink, flat 4px geometry,
  stone hairline borders, pastel stat cards, one orange accent, self-hosted
  Instrument Serif + Geist (with Armenian/Cyrillic fallbacks) and `bf-*`
  component classes plus local shadcn-svelte primitives. Tokens live in
  `src/app.css`; rules live in [`../../DESIGN.md`](../../DESIGN.md).

## Consequences

- No SPA router, client-side authorization or data-fetching framework; the
  server remains the only source of truth and forms still work without JS.
- Interactive pages need `npm run build` (and `npm run check` in development);
  Node is still absent from the runtime image.
- HTMX, Alpine.js, daisyUI, their vendored scripts and the old "Warm Paper
  Workspace" daisyUI theme are removed.
- The Svelte/TypeScript islands add a type-check step (`svelte-check` + `tsc`)
  alongside the Python quality gates.
