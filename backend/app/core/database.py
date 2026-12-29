from __future__ import annotations

import json
import sqlite3
import uuid
from datetime import datetime, timezone
from pathlib import Path

from app.core.config import settings


def _db_path() -> Path:
    return Path(settings.database_path)


def _connect() -> sqlite3.Connection:
    path = _db_path()
    path.parent.mkdir(parents=True, exist_ok=True)
    conn = sqlite3.connect(str(path))
    conn.row_factory = sqlite3.Row
    return conn


def init_db() -> None:
    with _connect() as conn:
        conn.execute(
            """
            CREATE TABLE IF NOT EXISTS briefs (
                id TEXT PRIMARY KEY,
                raw_request TEXT NOT NULL,
                result_json TEXT NOT NULL,
                created_at TEXT NOT NULL
            )
            """
        )
        conn.commit()


def save_brief(raw_request: str, result_json: str) -> str:
    brief_id = str(uuid.uuid4())
    created_at = datetime.now(timezone.utc).isoformat()
    with _connect() as conn:
        conn.execute(
            "INSERT INTO briefs (id, raw_request, result_json, created_at) VALUES (?, ?, ?, ?)",
            (brief_id, raw_request, result_json, created_at),
        )
        conn.commit()
    return brief_id


def get_brief(brief_id: str) -> dict | None:
    with _connect() as conn:
        row = conn.execute(
            "SELECT id, raw_request, result_json, created_at FROM briefs WHERE id = ?",
            (brief_id,),
        ).fetchone()
    if row is None:
        return None
    return {
        "id": row["id"],
        "raw_request": row["raw_request"],
        "result": json.loads(row["result_json"]),
        "created_at": row["created_at"],
    }
