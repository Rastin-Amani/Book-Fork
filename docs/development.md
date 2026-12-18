# Development

## Prerequisites

- Python **3.14** (managed by `uv`; no system install needed)
- Node.js **24 LTS** and npm
- [`uv`](https://docs.astral.sh/uv/)
- PocketBase 0.40.x (optional locally; tests do not require it)

## Setup

```bash
uv sync
npm install
cp .env.example .env
uv run python scripts/generate_secrets.py   # paste into .env
npm run build           # build Svelte islands + Tailwind CSS into static/
```

## Run

```bash
# API + web (reload)
uv run fastapi dev app/main.py

# Worker (separate terminal)
uv run python -m worker.main
```

Visit http://localhost:8000. Health: `/health`, readiness: `/health/ready`.

## Commands

| Command | Purpose |
| --- | --- |
| `uv sync` | Install Python deps from `uv.lock`. |
| `npm install` | Install JS deps from `package-lock.json`. |
| `npm run build` | Build Svelte islands, CSS and chunks into `static/` with Vite. |
| `npm run check` | Type-check the Svelte/TypeScript islands (`svelte-check` + `tsc`). |
| `uv run fastapi dev app/main.py` | Development server. |
| `uv run python -m worker.main` | Worker process. |
| `uv run python scripts/seed.py` | Apply seeds (idempotent). |
| `uv run python scripts/configure_auth.py` | Push Google/GitHub OAuth credentials into PocketBase and enforce OAuth-only sign-in. |
| `uv run python scripts/push_schema.py` | Push schema to a remote PocketBase. |
| `uv run pytest` | Test suite (hermetic; no PocketBase needed). |
| `uv run ruff check .` | Lint. |
| `uv run ruff format --check .` | Format check. |
| `uv run mypy .` | Static types (strict). |
| `docker compose up --build` | Full local stack incl. PocketBase. |

## Quality gates

Run before committing:

```bash
uv run ruff check .
uv run ruff format --check .
uv run mypy .
uv run pytest
```

## Tests

Tests are hermetic — they never require a live PocketBase. Upstream HTTP is
mocked with `httpx.MockTransport` and the application context is built from test
settings. Layout:

- `tests/unit/` — config, crypto, CSRF, SSRF, rate limiting, storage, PB client.
- `tests/integration/` — health, pages, auth flow, CSRF enforcement, full-page
  rendering and the fetch/JSON contract.

## PocketBase

`pb_migrations/` contains the reproducible schema. Apply it by running
PocketBase with this directory:

```bash
pocketbase serve --http=0.0.0.0:8090 --migrationsDir=./pb_migrations
```

`--automigrate` is on by default, so collection edits made in the Dashboard
generate migration files here — review and commit them.

### OAuth sign-in providers

`1750000140_oauth_only_auth.js` disables password/OTP/MFA sign-in and allows user
records to be created only by the OAuth2 code exchange. The client ids and
secrets are not schema; put them in `.env` and apply them:

```bash
# GOOGLE_OAUTH_CLIENT_ID / _SECRET, GITHUB_OAUTH_CLIENT_ID / _SECRET
uv run python scripts/configure_auth.py
```

Register `<APP_BASE_URL>/auth/oauth2/callback` as the redirect URI at both
providers. The script is idempotent and leaves providers that have no
credentials in the environment untouched.

### Seeding

Seeds live in `seeds/` and are applied through the repository layer
(idempotent, no credentials):

```bash
# POCKETBASE_SERVICE_CREDENTIAL may be a superuser token or "identity:password"
uv run python scripts/seed.py
```

### Remote instances

PocketBase migrations only run inside the server process. If your instance
cannot run this repository's migrations, push the already-migrated schema
through the Admin API:

```bash
uv run python scripts/push_schema.py \
  --source-db /path/to/pb_data/data.db \
  --target-url https://pocketbase.example.com \
  --identity admin@example.com --password '...'
```


## Frontend assets

The UI is server-rendered Jinja templates plus Svelte islands (`src/`), bundled
with Vite and Tailwind CSS 4. `npm run build` runs `vite build` and
`scripts/copy-build.mjs`, which publishes `static/app.css`, `static/app.js`,
lazy island chunks in `static/chunks/`, and brotli sidecars. Those files are
git-ignored; the self-hosted font files under `static/assets/fonts/` are source
and committed. Run `npm run build` after a fresh clone or whenever `src/` or
`templates/` changes, and `npm run check` to type-check the islands.

The visual system is the warm paper workspace: cream canvas, charcoal ink,
stone hairline borders, pastel stat cards, orange accents, and self-hosted
Instrument Serif + Geist. Tokens live in `src/app.css`, product chrome in
`src/app-ui.css`, and the rules in [`../DESIGN.md`](../DESIGN.md).
