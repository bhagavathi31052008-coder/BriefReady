from fastapi.testclient import TestClient

from app.main import app

client = TestClient(app)


def test_health_still_works():
    r = client.get("/api/health")
    assert r.status_code == 200


def test_invalid_input_api():
    r = client.post("/api/briefs", json={"raw_request": "short"})
    assert r.status_code == 422


def test_no_api_key_returns_503(monkeypatch):
    import app.core.config as config
    monkeypatch.setattr(config.settings, "llm_api_key", "")
    r = client.post("/api/briefs", json={"raw_request": "We need a dashboard for sales reps to track leads."})
    assert r.status_code == 503
