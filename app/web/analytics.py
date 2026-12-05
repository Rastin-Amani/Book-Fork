"""Umami product events.

Mutating routes return an ``analytics-event`` HX-Trigger entry; the browser
forwards it to ``umami.track``. Keeping the event in the client session is what
lets Umami count the person who actually completed the action instead of an
anonymous server request.
"""

from __future__ import annotations

import json

from fastapi import Request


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
    return {"HX-Trigger": json.dumps({"analytics-event": payload})}
