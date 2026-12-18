# Book Fork — API Reference

> **Important.** Book Fork is a **server-rendered application**, not a public REST
> API. Browser routes return complete HTML pages, and interactive islands opt
> into a small fetch/JSON contract with `Accept: application/json` (or
> `X-Requested-With: fetch`). The only standalone JSON endpoints are the health
> checks, `/metrics`, `GET /api/me`, and the fetch responses used by the bundled
> islands. This document exists so integrators and operators know exactly what
> each route accepts and returns.

> **Verification status.** Sourced from the routers in `app/api/routes/`, the
> response helpers in `app/web/responses.py`, the dependency layer
> `app/api/dependencies.py`, and the exception taxonomy in `app/exceptions.py`.

---

## 1. Conventions

- **Base URL:** `APP_BASE_URL` (default `http://localhost:8000`), optionally
  mounted under `ROOT_PATH`.
- **Content type:** HTML routes are form-encoded or multipart on submission.
  Without JavaScript they return `303` redirects (or a rendered page/error).
  With `Accept: application/json` or `X-Requested-With: fetch|xmlhttprequest`,
  mutations return `{"ok": true, "redirect": "…"}` and may include a resource
  payload (see each route).
- **CSRF:** every state-changing browser request requires a CSRF token, sent as
  the `X-CSRF-Token` header (the bundled fetch client injects it globally) or a
  `csrf_token` form field. Missing/invalid tokens return **403**
  `permission_denied`.
- **Auth:** `/app/*` and `/admin/*` require a signed-in user. `/admin/*`
  additionally requires the email to be in `admin.emails`.
- **Error body shape (JSON clients):** framework/domain errors handled centrally
  return `{"code": "<machine_code>", "message": "<safe message>"}`. Route-level
  fetch error responses may also include `{"ok": false, "message": "…"}` (and
  the current invoice for billing reconcile). Browser routes render
  `pages/error.html` for HTML callers. See §8.
- **Analytics:** successful mutations that emit a product event attach an
  `X-Analytics-Event` header containing `{name, data}` for the bundled client to
  forward to Umami.
- **Redirects:** plain form posts use HTTP `303` with `Location`; fetch callers
  receive `200` JSON `{"ok": true, "redirect": "…"}` and the client navigates.

---

## 2. Public pages

| Method | Path | Returns |
| --- | --- | --- |
| GET | `/` | Redirects to `/app` when signed in, otherwise `/login`. |
| GET | `/login` | Single sign-in/sign-up page (Google/GitHub); redirects to `/app` when already signed in. |
| GET | `/signup` | Redirects to `/login` — the OAuth page creates the account on first use. |
| GET | `/dashboard` | Redirects to `/app` (signed in) or `/login`. |

## 3. Authentication (`/auth/*`)

Sign-in is **OAuth2-only** (Google or GitHub) through PocketBase's manual code
exchange. `/login` lists the providers enabled in PocketBase; there is no
password, reset or verification flow. The callback is a top-level browser
navigation, so every failure redirects to `/login?error=<code>` rather than
returning JSON:

| Code | Message |
| --- | --- |
| `cancelled` | Sign-in was cancelled. |
| `state` | That sign-in link expired. Please try again. |
| `unavailable` | Could not reach the sign-in service. Please try again. |
| `failed` | We could not complete sign-in. Please try again. |
| `password` | Password sign-in is no longer available. Continue with Google or GitHub. |

| Method | Path | Notes |
| --- | --- | --- |
| GET | `/auth/oauth2/callback` | Provider redirect target. Validates the signed `state` cookie, exchanges the code, sets the encrypted session cookie, then `303` to `/app`. |
| POST | `/login` | Removed password form. Old/cached forms get a `303` redirect to `/login?error=password`. |
| POST | `/auth/logout` | CSRF-protected. Clears the session and state cookies; `303` to `/login` for plain forms or JSON `{ok, redirect}` for fetch callers. |


### `GET /api/me`

Returns the current user as JSON. Requires authentication.

```json
{ "id": "…", "email": "you@example.com", "name": "Ada", "verified": false }
```

## 4. Authenticated application (`/app/*`)

All routes require authentication and use the caller's PocketBase token.

### Dashboard and documents

| Method | Path | Returns |
| --- | --- | --- |
| GET | `/app` and `/app/` | Dashboard page. |
| GET | `/app/translations` | Translation list page. |
| GET | `/app/documents` | Document list page. |
| GET | `/app/documents/{document_id}` | Document detail page. |
| GET | `/app/documents/{document_id}/source` | Streams the original source file as an attachment. 404 if not owned. |

### New translation

| Method | Path | Form fields | Notes |
| --- | --- | --- | --- |
| GET | `/app/translations/new` | — | New-translation form. |
| POST | `/app/translations/estimate` | `document_id`, `source_language`, `target_language`, `connection_id`, `quality_mode` | CSRF. Always returns JSON: `{"ok": true, "estimate": {"words", "pages", "blocks", "price", "currency", "billing_mode", "provider_connection", "model_identifier"}}`; validation errors are `422 {"ok": false, "message": "…"}`. |
| POST | `/app/translations` | `document_id`, `source_language`, `target_language`, `connection_id`, `quality_mode`, `profile_id`, `persist_memory`, `upload` (file) | CSRF + translation rate limit. Uploads or reuses a document, checks size/upload/job limits, builds a plan and queues a job. Plain form: `303` to `/app/translations/{id}` (or the invoice page when payment is required); fetch: `{"ok": true, "redirect": "…"}` with `X-Analytics-Event: translation_created`. |

### Job page, actions and review

| Method | Path | Form fields | Notes |
| --- | --- | --- | --- |
| GET | `/app/translations/{job_id}` | — | Job page. 404 if not owned. |
| GET | `/app/translations/{job_id}/status` | — | Fetch callers get `{"ok": true, "job": {…}}`; otherwise renders `partials/job_status.html`. Used by the 2s active-job poll. |
| POST | `/app/translations/{job_id}/cancel` | — | CSRF. Sets `cancellation_requested`. Fetch: `{"ok": true, "job": {…}}`; plain form: `303` to the job page. |
| POST | `/app/translations/{job_id}/retry` | — | CSRF + retry rate limit. Requeues and resumes failed and never-attempted segments; completed segments are kept. Increments `retry_count`. Same response contract as cancel. |
| GET | `/app/translations/{job_id}/download` | query `format` (`pdf`/`epub`) | Streams an output attachment; falls back across available outputs. 404 when no output exists. |
| GET | `/app/translations/{job_id}/review` | — | Review page. |
| POST | `/app/translations/{job_id}/segments/{segment_id}` | `translated_text`, `approve` | CSRF. Updates the segment; `approve` sets status `validated`. Fetch: `{"ok": true, "segment": {…}}`; plain form: `303` to the review page anchored at the segment. |

### Providers

| Method | Path | Form fields / notes |
| --- | --- | --- |
| GET | `/app/providers` | List connections. |
| GET | `/app/providers/new` | Add-provider form (enabled catalog protocols). |
| POST | `/app/providers` | CSRF. `name`, `provider_id`, `base_url`, `api_key`, `default_model`, `billing_mode` (`own_api`/`managed`). Stores the key encrypted. Plain form: `303` to `/app/providers`; fetch: `{"ok": true, "redirect", "connection"}` with `X-Analytics-Event: provider_connected`. |
| POST | `/app/providers/{id}/credential` | CSRF. `api_key`. Replaces the encrypted key in place. Plain form: `303`; fetch: `{"ok": true, "redirect", "connection"}`. 422 when blank; 404 if not owned. |
| POST | `/app/providers/{id}/test` | CSRF + provider-test rate limit. Fetch: `{"ok": true, "result": {"ok", "status", "message"}}`; otherwise renders `partials/connection_test.html`; 404 if not owned. |
| POST | `/app/providers/{id}/toggle` | CSRF. Plain form: `303`; fetch: `{"ok": true, "redirect", "connection"}`. |
| POST | `/app/providers/{id}/delete` | CSRF. Plain form: `303`; fetch: `{"ok": true, "redirect"}`; 404 if not owned. |

### Glossaries

| Method | Path | Form fields / notes |
| --- | --- | --- |
| GET | `/app/glossaries` | List glossaries. |
| GET | `/app/glossaries/new` | Create-glossary form. |
| POST | `/app/glossaries` | CSRF. `name`, `description`. Plain form: `303` to `/app/glossaries/{id}`; fetch: `{"ok": true, "redirect", "glossary"}`. |
| GET | `/app/glossaries/{id}` | Glossary detail with terms. 404 if not owned. |
| POST | `/app/glossaries/{id}/terms` | CSRF. `source_language`, `target_language`, `source_term`, `target_term`, `preferred`, `forbidden`, `notes`. Plain form: `303` to the glossary; fetch: `{"ok": true, "redirect", "term"}`. |
| POST | `/app/glossaries/{id}/terms/{term_id}/delete` | CSRF. Plain form: `303` to the glossary; fetch: `{"ok": true, "redirect"}`. |

### Settings, billing and memory

| Method | Path | Returns / notes |
| --- | --- | --- |
| GET | `/app/translation-memory` | Memory list (up to 200 entries). |
| GET | `/app/settings` | Settings hub. |
| GET | `/app/settings/languages` | Language registry + variants. |
| GET | `/app/settings/profiles` | Available profiles. |
| GET | `/app/settings/billing` | Pricing, free allowance, orders and invoices. |
| GET | `/app/settings/billing/invoices/{id}` | Invoice page. 404 if not owned. |
| GET | `/app/settings/billing/invoices/{id}/status` | Fetch: `{"ok": true, "invoice": {…}}`; otherwise renders `partials/invoice_status.html`. Polled while the invoice is open. |
| POST | `/app/settings/billing/invoices/{id}/checkout` | CSRF. Creates the provider checkout. Plain form: `303` to the checkout URL; fetch: `{"ok": true, "redirect"}` with `X-Analytics-Event: checkout_started`. |
| POST | `/app/settings/billing/invoices/{id}/reconcile` | CSRF. Re-reads the invoice from the provider. Fetch: `{"ok": true, "error": null, "invoice": {…}}`, or on a domain error the error status with `{"ok": false, "message", "error", "invoice"}`; plain form re-renders `partials/invoice_status.html`. |
| POST | `/api/webhooks/gumroad` | Gumroad webhook; requires `?secret=` matching the configured webhook secret. Re-verifies the sale against the Gumroad API before changing state. |

## 5. Admin (`/admin/*`)

Requires an authenticated user whose email is in `admin.emails` **and** a
configured `POCKETBASE_SERVICE_CREDENTIAL` (admin queries run with the superuser
token). CSRF is required on all mutations. `{slug}` is one of the resource slugs
listed in the [Admin Guide](admin-guide.md).

Mutations return a plain `303` redirect (or re-rendered form/page on non-JSON
errors) for ordinary form posts, and JSON `{"ok": true, "redirect": "…"}` (or
`{"ok": false, "message": "…"}` with the error status) for fetch callers.

| Method | Path | Notes |
| --- | --- | --- |
| GET | `/admin` and `/admin/` | Hub grouped by category. |
| GET | `/admin/metrics` | Metrics snapshot page. |
| GET | `/admin/prompt-versions/compare` | query `left`, `right` version ids. |
| GET | `/admin/{slug}` | List (≤ 200 records). |
| GET | `/admin/{slug}/new` | New form (if `can_create`). |
| POST | `/admin/{slug}` | Create (if `can_create`). |
| GET | `/admin/{slug}/{record_id}/edit` | Edit form. |
| POST | `/admin/{slug}/{record_id}` | Update (if `can_update`). |
| POST | `/admin/{slug}/{record_id}/delete` | Delete (if `can_delete`). |
| POST | `/admin/prompt-versions/{id}/activate` | Activate and archive siblings. |
| POST | `/admin/prompt-versions/{id}/archive` | Archive. |
| GET | `/admin/prompt-templates/{id}/new-version` | New-version form. |
| POST | `/admin/prompt-templates/{id}/new-version` | `body`, `notes`, `status`. |
| GET | `/admin/billing` | Open-invoice reconcile page. |
| POST | `/admin/billing/{invoice_id}/reconcile` | Reconcile an open invoice. |

## 6. Health and metrics

| Method | Path | Response |
| --- | --- | --- |
| GET | `/health` | `{"status": "ok"}` — process liveness. |
| GET | `/health/ready` | JSON readiness. 200 when PocketBase and storage are reachable, else 503. Body: `{"ready": bool, "checks": [{"name", "ok", "detail"?}]}`. |
| GET | `/health/worker` | 200 when a worker heartbeated within 180 s, else 503. Body includes `alive` and the worker list. |
| GET | `/metrics` | Prometheus text exposition (per process). |

## 7. Interactive API documentation

When `ENABLE_DOCS` is true **and** `APP_ENV` is not `production`, FastAPI serves
`/docs` (Swagger UI), `/redoc` and `/openapi.json`. In production these are
disabled regardless of the setting.

## 8. Error codes

Domain errors define a stable `code` plus an HTTP status and a safe message. The
technical detail stays in logs. Business/validation errors use lower-case codes;
Phase 8 added the upper-case codes below. JSON error bodies are
`{"code": "…", "message": "…"}`; fetch-specific route catches may add
`"ok": false`.

| Code | HTTP | Meaning |
| --- | --- | --- |
| `validation_error` | 422 | Submitted data invalid. |
| `authentication_required` | 401 | No valid session. |
| `permission_denied` | 403 | Not permitted (includes CSRF failure). |
| `not_found` | 404 | Resource missing or not owned. |
| `conflict` | 409 | Conflicts with current state. |
| `rate_limited` | 429 | Too many requests. |
| `configuration_error` | 500 | Server misconfigured. |
| `prompt_render_error` | 422 | Prompt template could not render. |
| `ocr_unavailable` | 422 | Document needs OCR but none is configured. |
| `upstream_error` | 502 | An external dependency failed. |
| `DOCUMENT_UNSUPPORTED` | 422 | Document type not supported. |
| `DOCUMENT_CORRUPTED` | 422 | Document could not be read. |
| `DOCUMENT_TOO_LARGE` | 413 | Document exceeds the allowed size. |
| `LANGUAGE_UNSUPPORTED` | 422 | Language not supported. |
| `MODEL_UNSUPPORTED` | 422 | No configured model supports the language pair. |
| `PROVIDER_AUTH_FAILED` | 502 | Provider rejected the credentials. |
| `PROVIDER_RATE_LIMITED` | 503 | Provider is rate limiting. |
| `PROVIDER_TIMEOUT` | 504 | Provider did not respond in time. |
| `PROVIDER_UNAVAILABLE` | 502 | Provider unavailable. |
| `TRANSLATION_VALIDATION_FAILED` | 422 | A translation failed validation. |
| `OUTPUT_GENERATION_FAILED` | 500 | Translated document could not be generated. |
| `USAGE_LIMIT_EXCEEDED` | 429 | A configured usage limit was reached. |

The fallback codes `http_error` and `internal_error` are used for framework and
unexpected errors respectively.
