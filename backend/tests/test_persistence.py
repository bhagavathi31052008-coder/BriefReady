import json
import os
import tempfile

import pytest
from fastapi.testclient import TestClient

from app.core import database
from app.main import app

client = TestClient(app)


@pytest.fixture(autouse=True)
def temp_db(tmp_path, monkeypatch):
    db_file = tmp_path / "test.db"
    monkeypatch.setattr(database.settings, "database_path", str(db_file))
    database.init_db()
    yield


def test_create_and_retrieve_brief(monkeypatch):
    # Mock LLM adapter
    import app.api.routes.briefs as briefs_mod

    class FakeAdapter:
        def complete(self, system, user):
            return json.dumps({
                "project_title": "Test Project",
                "summary": "Summary.",
                "confirmed": [{"statement": "Track leads", "evidence": ["track leads"]}],
                "unclear": [],
                "missing": [],
                "questions": [],
                "deliverables": [],
            })

    monkeypatch.setattr(briefs_mod, "OpenAICompatibleAdapter", lambda **kw: FakeAdapter())
    monkeypatch.setattr(briefs_mod.settings, "llm_api_key", "test-key")

    raw = "We need to track leads for our team."
    r = client.post("/api/briefs", json={"raw_request": raw})
    assert r.status_code == 200
    data = r.json()
    assert "id" in data
    assert data["id"]
    assert data["raw_request"] == raw
    assert data["project_title"] == "Test Project"

    brief_id = data["id"]

    # Retrieve
    r2 = client.get(f"/api/briefs/{brief_id}")
    assert r2.status_code == 200
    data2 = r2.json()
    assert data2["id"] == brief_id
    assert data2["project_title"] == "Test Project"
    assert data2["raw_request"] == raw
    assert len(data2["confirmed"]) == 1


def test_retrieve_invalid_id():
    r = client.get("/api/briefs/nonexistent-id-12345")
    assert r.status_code == 404


def test_retrieve_malformed_id():
    r = client.get("/api/briefs/")
    # Should be 404 or 405 (route not found / method not allowed)
    assert r.status_code in (404, 405, 307)
