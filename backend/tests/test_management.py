import json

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


def seed_brief():
    result = {
        "project_title": "Test Project",
        "summary": "Summary.",
        "confirmed": [],
        "unclear": [],
        "missing": [],
        "questions": [],
        "deliverables": [],
    }
    return database.save_brief("We need to track leads.", json.dumps(result))


def test_list_briefs_empty():
    r = client.get("/api/briefs")
    assert r.status_code == 200
    assert r.json() == []


def test_list_briefs_returns_seeded():
    seed_brief()
    r = client.get("/api/briefs")
    assert r.status_code == 200
    data = r.json()
    assert len(data) == 1
    assert data[0]["project_title"] == "Test Project"


def test_search_briefs():
    seed_brief()
    r = client.get("/api/briefs", params={"search": "track"})
    assert r.status_code == 200
    assert len(r.json()) == 1
    r2 = client.get("/api/briefs", params={"search": "nonexistent-term-xyz"})
    assert r2.status_code == 200
    assert r2.json() == []


def test_sort_briefs():
    seed_brief()
    r = client.get("/api/briefs", params={"sort": "oldest"})
    assert r.status_code == 200
    assert len(r.json()) == 1


def test_delete_brief():
    bid = seed_brief()
    r = client.delete(f"/api/briefs/{bid}")
    assert r.status_code == 200
    assert r.json() == {"deleted": True}
    r2 = client.get(f"/api/briefs/{bid}")
    assert r2.status_code == 404


def test_delete_missing_brief():
    r = client.delete("/api/briefs/nonexistent-id")
    assert r.status_code == 404


def test_duplicate_brief():
    bid = seed_brief()
    r = client.post(f"/api/briefs/{bid}/duplicate")
    assert r.status_code == 200
    data = r.json()
    assert data["id"] != bid
    assert data["project_title"] == "Test Project"
    # original still exists
    r2 = client.get(f"/api/briefs/{bid}")
    assert r2.status_code == 200
    # duplicate retrievable
    r3 = client.get(f"/api/briefs/{data['id']}")
    assert r3.status_code == 200


def test_duplicate_missing_brief():
    r = client.post("/api/briefs/nonexistent-id/duplicate")
    assert r.status_code == 404

def test_version_history_and_restore():
    bid = seed_brief()
    r = client.get(f"/api/briefs/{bid}/versions")
    assert r.status_code == 200
    assert len(r.json()) == 1
    v = client.get(f"/api/briefs/{bid}/versions/1")
    assert v.status_code == 200
    assert v.json()["project_title"] == "Test Project"
    rr = client.post(f"/api/briefs/{bid}/versions/1/restore")
    assert rr.status_code == 200
    vs = client.get(f"/api/briefs/{bid}/versions")
    assert len(vs.json()) == 2


def test_export_pdf():
    bid = seed_brief()
    r = client.get(f"/api/briefs/{bid}/export/pdf")
    assert r.status_code == 200
    assert r.headers["content-type"] == "application/pdf"
    assert r.content.startswith(b"%PDF")


def test_export_docx():
    bid = seed_brief()
    r = client.get(f"/api/briefs/{bid}/export/docx")
    assert r.status_code == 200
    assert "wordprocessingml" in r.headers["content-type"]
