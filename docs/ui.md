# Product UI & UX

Server-rendered FastAPI + Jinja2 pages with Svelte 5 islands bundled by Vite,
styled with Tailwind CSS 4 and local shadcn-svelte primitives. No SPA router and
no client-rendered app shell. The browser-facing app lives under `/app/*`; admin
under `/admin/*`.

> **Design note.** The frontend follows the "warm paper workspace" system: a
> warm cream canvas, charcoal ink, flat 4px geometry, hairline stone borders,
> pastel stat cards, one orange accent, and self-hosted Instrument Serif + Geist.
> Tokens live in `src/app.css`, product chrome classes in `src/app-ui.css`, and
> the full rules in [`../DESIGN.md`](../DESIGN.md).

## Application shell

Every page is a complete server-rendered document (`templates/layouts/base.html`
for the app, `templates/layouts/auth.html` for sign-in). The app shell has a
sticky translucent header (brand, desktop nav, primary "New translation" action,
account menu), a skip link, the global toast root, `main#main-content`, and an
ink footer. Navigation loads full pages; there is no partial-page swap protocol.

Interactive regions are server-rendered fallbacks mounted as Svelte islands:

| Island (`data-island`) | Region | Fallback without JS |
| --- | --- | --- |
| `toast` | Global toast host | No toasts |
| `account-menu` | Desktop account dropdown | Native `<details>` menu |
| `mobile-nav` | Mobile navigation sheet | Native `<details>` menu |
| `translation-new` | Estimate card + create submit | Ordinary form post |
| `job-status` | Job progress, cancel/retry, downloads | Server-rendered panel (no polling) |
| `review-segments` | Segment edit/save/approve | Ordinary forms + redirect |
| `providers-table` | Provider test, key rotation, toggle, delete | Ordinary forms |
| `glossary-terms` | Glossary term add/delete | Ordinary forms |
| `invoice-status` | Invoice status, checkout, reconcile | Server-rendered invoice panel |

`src/main.ts` imports each island lazily as its own chunk, hydrates after the
first painted frame (requestIdleCallback where available), and preloads
overlay chunks on hover/focus. Props are passed as JSON in `data-props`; a
malformed payload never takes the page down.

## Fetch/JSON contract and progressive enhancement

Forms work without JavaScript via ordinary `303` redirects. With JavaScript:

- `form[data-enhance-form]` is intercepted and posted with
  `Accept: application/json` and `X-Requested-With: fetch`, plus the CSRF token
  from `meta[name="csrf-token"]` and `X-CSRF-Token`.
- `app/web/responses.py::mutation_response` answers JSON callers with
  `{"ok": true, "redirect": "…"}` (plus endpoint payloads where useful) and
  ordinary forms with `303` and `Location`.
- Errors for fetch callers return `{"ok": false, "message": "…"}` with the real
  HTTP status; the client shows an error toast.
- `X-Analytics-Event` response headers are forwarded to Umami by the client
  (`src/lib/client.ts`) before following the redirect.

Islands use `apiRequest` in `src/lib/client.ts`, which adds the same CSRF and
JSON headers and handles 401 redirects, error extraction and analytics headers.

## Routes

```
/                         → /app (or /login when signed out)
/login /signup            single OAuth page (Google/GitHub)
/app                      dashboard
/app/translations         list
/app/translations/new     upload + options + estimate
/app/translations/{id}    job page (polling, actions, download)
/app/translations/{id}/review
/app/documents            list
/app/documents/{id}       detail (+ source download)
/app/glossaries           list / new / detail (terms)
/app/translation-memory   list
/app/providers            list / new / test / toggle / delete
/app/settings             hub
/app/settings/languages
/app/settings/profiles
/app/settings/billing
/admin, /admin/{resource}   declarative admin CRUD (see ../docs/admin-guide.md)
```

Every `/app/*` and `/admin/*` route requires authentication; `/admin/*` also
requires the user's email to be listed in the `admin.emails` setting.

## Workspace bootstrap

Every user gets a personal workspace on first use
(`app/workspaces/service.py`), backed by `workspaces` + `workspace_members`
(owner membership allowed by a PocketBase rule so bootstrap works under the
user's own token). All resources are workspace-scoped.

## New-translation workflow

Upload (or pick) a document → source/target language → profile → provider →
quality → review the estimate → start. The estimate island calls
`POST /app/translations/estimate` (JSON) and renders words, estimated pages,
provider/model, and the flat book price or a "free with your key" notice. Without
JavaScript the form still posts directly to create the job.

- **Language picker** options come from the language registry (native names,
  direction), never a hardcoded list. Source supports **Auto-detect**; when
  chosen, the source is detected at creation time via the document engine +
  detector and persisted on the document.
- **Provider selection** offers Auto (Book Fork), your connections (…your API), with
  advanced provider/model via the connection's default model.
- **Create** builds a `TranslationPlan` (capability- and cost-aware), stores its
  snapshot on the job and queues it; the worker does the rest.

## Job page

Shows document, source→target, status, progress bar, completed/total/failed
segments and provider/model. The `job-status` island polls
`GET /app/translations/{id}/status` with the JSON contract every 2s **only while
the job is active**, and stops once the job reaches a terminal state. Actions
are state-gated: Cancel while active, Retry-failed when failed, Download when an
output exists. Progress and status come from the server, never faked.

## Review

A per-segment Original/Translation view with save and approve. With JavaScript
the `review-segments` island updates segments through the JSON contract and
shows save errors in place; without it the row form posts and redirects back to
the segment.

## Providers, glossaries, memory, settings

- Providers: add (name, base URL, API key, default model, billing mode), **Test
  connection** (safe diagnostic), enable/disable, delete. Keys are encrypted and
  never displayed after saving. The `providers-table` island handles test,
  key rotation, toggle and delete in place.
- Glossaries: create, per-term table (source/target language, terms,
  preferred/forbidden, notes), add/delete. The `glossary-terms` island appends
  and removes rows without a reload.
- Translation memory: read-only list.
- Settings: languages (direction/script/native names), profiles, billing
  (pricing, orders, invoices). The invoice page polls its status endpoint while
  the invoice is open and offers **Continue to payment** / **Check status**

## RTL / LTR

Direction and language are rendered from backend metadata (`lang`/`dir`,
native-name `dir`). Nothing hardcodes `fa = rtl` in templates or islands.

## Accessibility & mobile

Semantic HTML, labels, keyboard-friendly controls, visible focus, a skip link,
`aria-live`/`role="alert"` toasts, `aria-busy` on enhanced forms, native
`<details>` menu fallbacks, and `prefers-reduced-motion` handling. Layouts use
responsive grids and overflow-contained tables for narrow screens.

## Reusable components

`templates/partials/` holds server-rendered panel/row fallbacks (job status,
invoice status, segment row, provider row, glossary term row, connection test).
`templates/components/` holds `brand`, `icons`, `nav`, `toast`, `status` and
`analytics`. `src/lib/components/app/` holds the Svelte islands;
`src/lib/components/ui/` holds the local shadcn-svelte primitives.
