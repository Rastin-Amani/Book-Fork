"""Browser security response headers.

A single place that attaches defensive headers to every response. The compiled
Svelte islands and Tailwind bundle are same-origin assets, so scripts need no
``'unsafe-eval'``. Inline style attributes are still set by bits-ui/floating
positioning and progress indicators, hence ``style-src 'unsafe-inline'``.

The policy is overridable with ``CONTENT_SECURITY_POLICY`` for deployments that
want to tighten style attributes further.
"""

from __future__ import annotations

from collections.abc import Awaitable, Callable
from urllib.parse import urlsplit

from starlette.middleware.base import BaseHTTPMiddleware
from starlette.requests import Request
from starlette.responses import Response

DEFAULT_CSP = (
    "default-src 'self'; "
    "script-src 'self'; "
    "style-src 'self' 'unsafe-inline'; "
    "img-src 'self' data:; "
    "font-src 'self'; "
    "connect-src 'self'; "
    "form-action 'self'; "
    "frame-ancestors 'none'; "
    "base-uri 'self'; "
    "object-src 'none'"
)


def csp_with_analytics(csp: str, script_url: str) -> str:
    """Allow the self-hosted Umami origin in an otherwise unchanged policy."""
    parts = urlsplit(script_url)
    origin = f"{parts.scheme}://{parts.netloc}"
    return (
        csp.replace(
            "script-src 'self';",
            f"script-src 'self' {origin};",
        )
        .replace("img-src 'self' data:;", f"img-src 'self' data: {origin};")
        .replace("connect-src 'self';", f"connect-src 'self' {origin};")
    )


class SecurityHeadersMiddleware(BaseHTTPMiddleware):
    def __init__(self, app: object, *, csp: str | None = None, hsts: bool = False) -> None:
        super().__init__(app)  # type: ignore[arg-type]
        self._csp = csp or DEFAULT_CSP
        self._hsts = hsts

    async def dispatch(
        self, request: Request, call_next: Callable[[Request], Awaitable[Response]]
    ) -> Response:
        response = await call_next(request)
        headers = response.headers
        headers.setdefault("Content-Security-Policy", self._csp)
        headers.setdefault("X-Content-Type-Options", "nosniff")
        headers.setdefault("Referrer-Policy", "strict-origin-when-cross-origin")
        headers.setdefault(
            "Permissions-Policy", "camera=(), microphone=(), geolocation=(), payment=()"
        )
        headers.setdefault("X-Frame-Options", "DENY")
        headers.setdefault("Cross-Origin-Opener-Policy", "same-origin")
        if self._hsts:
            headers.setdefault("Strict-Transport-Security", "max-age=31536000; includeSubDomains")
        return response
