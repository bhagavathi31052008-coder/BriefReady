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
        conn.execute(
            """
            CREATE TABLE IF NOT EXISTS brief_versions (
                id TEXT PRIMARY KEY,
                brief_id TEXT NOT NULL,
                version_number INTEGER NOT NULL,
                raw_request TEXT NOT NULL,
                result_json TEXT NOT NULL,
                created_at TEXT NOT NULL,
                FOREIGN KEY (brief_id) REFERENCES briefs(id)
            )
            """
        )
        conn.execute(
            """
            CREATE TABLE IF NOT EXISTS users (
                id TEXT PRIMARY KEY,
                username TEXT NOT NULL UNIQUE,
                password_hash TEXT NOT NULL,
                created_at TEXT NOT NULL
            )
            """
        )
        conn.execute(
            """
            CREATE TABLE IF NOT EXISTS share_tokens (
                token TEXT PRIMARY KEY,
                brief_id TEXT NOT NULL,
                created_at TEXT NOT NULL,
                expires_at TEXT,
                FOREIGN KEY (brief_id) REFERENCES briefs(id)
            )
            """
        )
        # Migration: add user_id to briefs if missing
        cols = [r[1] for r in conn.execute("PRAGMA table_info(briefs)").fetchall()]
        if "user_id" not in cols:
            conn.execute("ALTER TABLE briefs ADD COLUMN user_id TEXT")
        conn.commit()


def save_brief(raw_request: str, result_json: str, user_id: str | None = None) -> str:
    brief_id = str(uuid.uuid4())
    created_at = datetime.now(timezone.utc).isoformat()
    with _connect() as conn:
        conn.execute(
            "INSERT INTO briefs (id, raw_request, result_json, created_at, user_id) VALUES (?, ?, ?, ?, ?)",
            (brief_id, raw_request, result_json, created_at, user_id),
        )
        conn.execute(
            "INSERT INTO brief_versions (id, brief_id, version_number, raw_request, result_json, created_at) VALUES (?, ?, ?, ?, ?, ?)",
            (str(uuid.uuid4()), brief_id, 1, raw_request, result_json, created_at),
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


def list_briefs(search: str = "", sort: str = "newest", user_id: str | None = None) -> list[dict]:
    order = "DESC" if sort != "oldest" else "ASC"
    with _connect() as conn:
        where_parts = []
        params: list = []
        if user_id is None:
            where_parts.append("user_id IS NULL")
        else:
            where_parts.append("user_id = ?")
            params.append(user_id)
        if search.strip():
            where_parts.append("(raw_request LIKE ? OR result_json LIKE ?)")
            like = f"%{search.strip()}%"
            params.extend([like, like])
        where_sql = " AND ".join(where_parts)
        rows = conn.execute(
            f"SELECT id, raw_request, result_json, created_at FROM briefs WHERE {where_sql} ORDER BY created_at {order}",
            params,
        ).fetchall()
    out = []
    for row in rows:
        try:
            result = json.loads(row["result_json"])
        except (json.JSONDecodeError, TypeError):
            result = {}
        out.append({
            "id": row["id"],
            "project_title": result.get("project_title", ""),
            "summary": result.get("summary", ""),
            "created_at": row["created_at"],
        })
    return out


def delete_brief(brief_id: str) -> bool:
    with _connect() as conn:
        conn.execute("DELETE FROM brief_versions WHERE brief_id = ?", (brief_id,))
        cur = conn.execute("DELETE FROM briefs WHERE id = ?", (brief_id,))
        conn.commit()
        return cur.rowcount > 0


def duplicate_brief(brief_id: str) -> str | None:
    with _connect() as conn:
        row = conn.execute(
            "SELECT raw_request, result_json FROM briefs WHERE id = ?", (brief_id,)
        ).fetchone()
        if row is None:
            return None
        new_id = str(uuid.uuid4())
        created_at = datetime.now(timezone.utc).isoformat()
        conn.execute(
            "INSERT INTO briefs (id, raw_request, result_json, created_at) VALUES (?, ?, ?, ?)",
            (new_id, row["raw_request"], row["result_json"], created_at),
        )
        conn.execute(
            "INSERT INTO brief_versions (id, brief_id, version_number, raw_request, result_json, created_at) VALUES (?, ?, ?, ?, ?, ?)",
            (str(uuid.uuid4()), new_id, 1, row["raw_request"], row["result_json"], created_at),
        )
        conn.commit()
    return new_id


def update_brief(brief_id: str, raw_request: str, result_json: str) -> bool:
    with _connect() as conn:
        row = conn.execute("SELECT id FROM briefs WHERE id = ?", (brief_id,)).fetchone()
        if row is None:
            return False
        # determine next version number
        vrow = conn.execute(
            "SELECT COALESCE(MAX(version_number), 0) AS m FROM brief_versions WHERE brief_id = ?",
            (brief_id,),
        ).fetchone()
        next_ver = (vrow["m"] if vrow else 0) + 1
        created_at = datetime.now(timezone.utc).isoformat()
        conn.execute(
            "UPDATE briefs SET raw_request = ?, result_json = ? WHERE id = ?",
            (raw_request, result_json, brief_id),
        )
        conn.execute(
            "INSERT INTO brief_versions (id, brief_id, version_number, raw_request, result_json, created_at) VALUES (?, ?, ?, ?, ?, ?)",
            (str(uuid.uuid4()), brief_id, next_ver, raw_request, result_json, created_at),
        )
        conn.commit()
    return True


def list_versions(brief_id: str) -> list[dict]:
    with _connect() as conn:
        rows = conn.execute(
            "SELECT version_number, created_at FROM brief_versions WHERE brief_id = ? ORDER BY version_number DESC",
            (brief_id,),
        ).fetchall()
    return [{"version_number": r["version_number"], "created_at": r["created_at"]} for r in rows]


def create_user(username: str, password_hash: str) -> str:
    user_id = str(uuid.uuid4())
    created_at = datetime.now(timezone.utc).isoformat()
    with _connect() as conn:
        conn.execute(
            "INSERT INTO users (id, username, password_hash, created_at) VALUES (?, ?, ?, ?)",
            (user_id, username, password_hash, created_at),
        )
        conn.commit()
    return user_id


def get_user_by_username(username: str) -> dict | None:
    with _connect() as conn:
        row = conn.execute(
            "SELECT id, username, password_hash FROM users WHERE username = ?", (username,)
        ).fetchone()
    if row is None:
        return None
    return {"id": row["id"], "username": row["username"], "password_hash": row["password_hash"]}


def get_brief_owner(brief_id: str) -> str | None:
    with _connect() as conn:
        row = conn.execute("SELECT user_id FROM briefs WHERE id = ?", (brief_id,)).fetchone()
    if row is None:
        return None
    return row["user_id"]


def set_brief_owner(brief_id: str, user_id: str) -> None:
    with _connect() as conn:
        conn.execute("UPDATE briefs SET user_id = ? WHERE id = ?", (user_id, brief_id))
        conn.commit()


def create_share_token(brief_id: str, expires_at: str | None = None) -> str:
    from app.core.security import generate_share_token
    from datetime import timedelta
    if expires_at is None:
        expires_at = (datetime.now(timezone.utc) + timedelta(days=30)).isoformat()
    token = generate_share_token()
    created_at = datetime.now(timezone.utc).isoformat()
    with _connect() as conn:
        conn.execute(
            "INSERT INTO share_tokens (token, brief_id, created_at, expires_at) VALUES (?, ?, ?, ?)",
            (token, brief_id, created_at, expires_at),
        )
        conn.commit()
    return token


def get_share_token(token: str) -> dict | None:
    from datetime import datetime, timezone
    with _connect() as conn:
        row = conn.execute(
            "SELECT token, brief_id, created_at, expires_at FROM share_tokens WHERE token = ?", (token,)
        ).fetchone()
    if row is None:
        return None
    if row["expires_at"]:
        try:
            exp = datetime.fromisoformat(row["expires_at"])
            if exp.tzinfo is None:
                exp = exp.replace(tzinfo=timezone.utc)
            if exp < datetime.now(timezone.utc):
                return None
        except ValueError:
            pass
    return {"token": row["token"], "brief_id": row["brief_id"], "created_at": row["created_at"], "expires_at": row["expires_at"]}


def revoke_share_token(token: str) -> bool:
    with _connect() as conn:
        cur = conn.execute("DELETE FROM share_tokens WHERE token = ?", (token,))
        conn.commit()
        return cur.rowcount > 0


def list_share_tokens(brief_id: str) -> list[str]:
    with _connect() as conn:
        rows = conn.execute("SELECT token FROM share_tokens WHERE brief_id = ?", (brief_id,)).fetchall()
    return [r["token"] for r in rows]


def get_version(brief_id: str, version_number: int) -> dict | None:
    with _connect() as conn:
        row = conn.execute(
            "SELECT raw_request, result_json, created_at FROM brief_versions WHERE brief_id = ? AND version_number = ?",
            (brief_id, version_number),
        ).fetchone()
    if row is None:
        return None
    return {
        "raw_request": row["raw_request"],
        "result": json.loads(row["result_json"]),
        "created_at": row["created_at"],
    }
