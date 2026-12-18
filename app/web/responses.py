"""Response helpers for the fetch-enhanced web layer.

Forms work without JavaScript via ordinary 303 redirects. When the browser
client posts with ``Accept: application/json`` the same route answers with a
small JSON body instead, so the island can update in place or navigate without
a full page load.
"""

from __future__ import annotations

from typing import Any

from fastapi import Request
from fastapi.responses import JSONResponse, RedirectResponse, Response


def wants_json(request: Request) -> bool:
    """Whether the caller asked for the fetch/JSON contract."""
    accept = request.headers.get("accept", "").lower()
    requested_with = request.headers.get("x-requested-with", "").lower()
    return "application/json" in accept or requested_with in {"fetch", "xmlhttprequest"}


def mutation_response(
    request: Request,
    location: str,
    *,
    analytics: dict[str, str] | None = None,
    payload: dict[str, Any] | None = None,
) -> Response:
    """Redirect for normal forms, JSON for fetch-enhanced forms."""
    headers = dict(analytics or {})
    if wants_json(request):
        body: dict[str, Any] = {"ok": True, "redirect": location}
        if payload:
            body.update(payload)
        return JSONResponse(body, headers=headers)
    return RedirectResponse(location, status_code=303, headers=headers)
