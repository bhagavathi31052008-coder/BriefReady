import json

import httpx
import pytest

from app.core.llm import OpenAICompatibleAdapter


class FakeResponse:
    def __init__(self, status_code, payload=None, json_exc=None):
        self.status_code = status_code
        self._payload = payload or {}
        self._json_exc = json_exc

    def json(self):
        if self._json_exc:
            raise self._json_exc
        return self._payload

    def raise_for_status(self):
        if self.status_code >= 400:
            raise httpx.HTTPStatusError("error", request=httpx.Request("POST", "http://x"), response=httpx.Response(self.status_code))


def test_missing_api_key():
    with pytest.raises(RuntimeError):
        OpenAICompatibleAdapter(api_key="").complete("s", "u")


def test_invalid_key_maps_to_auth_error(monkeypatch):
    monkeypatch.setattr(httpx.Client, "post", lambda self, *a, **k: FakeResponse(401))
    with pytest.raises(RuntimeError, match="authentication"):
        OpenAICompatibleAdapter(api_key="bad").complete("s", "u")


def test_rate_limit_maps(monkeypatch):
    monkeypatch.setattr(httpx.Client, "post", lambda self, *a, **k: FakeResponse(429))
    with pytest.raises(RuntimeError, match="rate limit"):
        OpenAICompatibleAdapter(api_key="k").complete("s", "u")


def test_malformed_json(monkeypatch):
    monkeypatch.setattr(httpx.Client, "post", lambda self, *a, **k: FakeResponse(200, json_exc=json.JSONDecodeError("x", "", 0)))
    with pytest.raises(RuntimeError, match="Malformed"):
        OpenAICompatibleAdapter(api_key="k").complete("s", "u")
