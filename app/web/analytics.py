"""Umami product events.

Mutating routes attach an ``X-Analytics-Event`` response header containing
``{name, data}``. The fetch-enhanced browser client forwards it to
``umami.track`` before following the redirect, so the event is counted for the
client session that actually completed the action.
"""

from __future__ import annotations

import json

from fastapi import Request

ANALYTICS_EVENT_HEADER = "X-Analytics-Event"


def analytics_headers(
    request: Request, name: str, data: dict[str, object] | None = None
) -> dict[str, str]:
    """Headers for a successful mutation, or ``{}`` when analytics is off."""
    settings = request.app.state.settings
    if not settings.umami_website_id:
        return {}
    payload: dict[str, object] = {"name": name}
    if data:
        payload["data"] = data
    return {ANALYTICS_EVENT_HEADER: json.dumps(payload)}
