# syntax=docker/dockerfile:1

# --- Stage 1: build frontend assets (Svelte islands + Tailwind CSS 4) --------
FROM node:24-bookworm-slim AS assets
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY vite.config.ts svelte.config.js tsconfig.json tsconfig.app.json tsconfig.node.json components.json ./
COPY scripts/copy-build.mjs ./scripts/
COPY src ./src
COPY templates ./templates
COPY app ./app
RUN npm run build

# --- Stage 2: Python runtime --------------------------------------------------
FROM python:3.14-slim AS runtime
ENV PYTHONUNBUFFERED=1 \
    PYTHONDONTWRITEBYTECODE=1 \
    UV_LINK_MODE=copy \
    UV_CACHE_DIR=/app/.cache/uv \
    PATH="/app/.venv/bin:$PATH"
COPY --from=ghcr.io/astral-sh/uv:0.12.23 /uv /uvx /bin/

WORKDIR /app
COPY pyproject.toml uv.lock README.md ./
RUN uv sync --frozen --no-dev --no-install-project

COPY app ./app
COPY worker ./worker
COPY docker-entrypoint.sh ./
COPY templates ./templates
COPY static ./static
COPY seeds ./seeds
COPY pb_migrations ./pb_migrations
COPY --from=assets /app/static/app.css ./static/app.css
COPY --from=assets /app/static/app.js ./static/app.js
COPY --from=assets /app/static/chunks ./static/chunks

RUN uv sync --frozen --no-dev

# Run as a non-root user. The runtime cache lives under /app so `uv run` has a
# writable cache without a home directory.
RUN useradd --system --uid 1001 book-fork \
    && mkdir -p /app/var/storage \
    && rm -rf /app/.cache \
    && mkdir -p /app/.cache/uv \
    && chown -R book-fork:book-fork /app
USER book-fork

EXPOSE 8000
# Web + a pool of worker processes in one container (Dokploy "Dockerfile"
# deploy). Scale the pool with WORKERS (default 1); run the worker alone with
# `docker run ... python -m worker.main`.
CMD ["sh", "docker-entrypoint.sh"]
