"""Analytics contract: one production-scoped tracker, masked recorder, safe events."""

from __future__ import annotations

from pathlib import Path
from types import SimpleNamespace

from app.config import Settings
from app.main import create_app
from app.web.analytics import analytics_headers
from fastapi.testclient import TestClient
from starlette.requests import Request

from tests.integration.test_web import FakeAuthProvider

WEBSITE_ID = "d57e95de-fac6-42ff-b9cd-852f972020e3"


def _settings(tmp_path: Path) -> Settings:
    return Settings(
        _env_file=None,
        app_env="test",
        app_secret_key="test-secret-key",
        encryption_key="test-encryption-key",
        worker_internal_token="test-worker-token",
        storage_local_root=tmp_path / "storage",
        log_level="WARNING",
        umami_website_id=WEBSITE_ID,
        umami_domains="app.bookfork.space",
    )


def test_tracker_is_rendered_once_and_scoped(tmp_path: Path) -> None:
    app = create_app(_settings(tmp_path))
    with TestClient(app) as client:
        app.state.ctx.auth = FakeAuthProvider()
        response = client.get("/login")
        html = response.text
        assert html.count("metrics.rastin.cloud/script.js") == 1
        assert f'data-website-id="{WEBSITE_ID}"' in html
        assert 'data-domains="app.bookfork.space"' in html
        assert 'data-do-not-track="true"' in html
        assert 'data-before-send="umamiBeforeSend"' in html
        assert 'id="umami-config"' in html
        assert 'data-recorder-url="https://metrics.rastin.cloud/recorder.js"' in html
        assert "metrics.rastin.cloud" in response.headers["content-security-policy"]


def _request(website_id: str) -> Request:
    settings = SimpleNamespace(umami_website_id=website_id)
    app = SimpleNamespace(state=SimpleNamespace(settings=settings))
    return Request({"type": "http", "app": app})


def test_analytics_headers_are_absent_when_disabled() -> None:
    request = _request("")
    assert analytics_headers(request, "translation_created") == {}

    enabled = _request(WEBSITE_ID)
    headers = analytics_headers(enabled, "translation_created", {"billing": "own_api"})
    assert '"name": "translation_created"' in headers["X-Analytics-Event"]
    assert '"billing": "own_api"' in headers["X-Analytics-Event"]
