# ADR 0007 — Product UI architecture

- **Status:** Accepted
- **Date:** 2026-10-05

## Context

Phase 7 needs a complete, coherent application UI without a SPA framework, over
an existing server-rendered shell. The product owner previously asked to defer
bespoke visual design.

## Decision

- **Server-rendered, HTMX-driven.** A persistent shell swaps only `#app-content`
  for internal navigation; fragments are returned for `HX-Request`.
- **Functionality now, visuals later.** Pages use flat daisyUI defaults with
  correct states (empty/loading/error), preserving structure so visual design can
  be applied later without rework.
- **Per-request repository bundle** bound to the user's token (`app/api/
  repositories.py`); routes contain orchestration only, services hold logic.
- **Workspace bootstrap** with a PocketBase rule allowing an owner to create
  their first membership row under the user's own token.
- **Polling, not WebSockets,** for job progress; polling is gated to active jobs.
- **Language metadata drives direction**; no hardcoded RTL lists in the UI.

## Consequences

- No JavaScript framework; behaviour stays in HTMX + small Alpine use.
- Admin pages are separate and gated by an `admin.emails` setting.
- The UI is restyleable without touching routing/handlers.

> **Update (Phase 8).** The "visuals later" posture is complete: bespoke visual
> design was delivered, applied without changing routing or handlers — exactly
> as anticipated. See [`../../DESIGN.md`](../../DESIGN.md).
>
> **Superseded in part (0.9.0).** Full-page server rendering, per-request
> repositories, polling only while active and language-driven direction remain.
> The HTMX shell/partial swaps, Alpine.js, daisyUI and the "Warm Paper Workspace"
> theme were replaced by Svelte 5 islands over complete server-rendered pages and
> the warm paper design system; see
> [ADR 0009](0009-svelte-islands.md).
