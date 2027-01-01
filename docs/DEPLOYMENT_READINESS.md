# BriefReady — Deployment Readiness

Current state as of the "Finalize BriefReady core features and QA fixes" commit.

## 1. Repository / Git

- Branch: `master`
- Remote: `origin` → `https://github.com/bhagavathi31052008-coder/BriefReady.git`
- Latest commit: `Finalize BriefReady core features and QA fixes`
- No `.env`, database files, `node_modules`, or build artifacts are tracked; only `.env.example` files are tracked.

## 2. Frontend build

- Command: `npm run build` (runs `tsc -b && vite build`), output `frontend/dist/`.
- Vercel SPA routing is configured in `frontend/vercel.json` (rewrite `/(.*)` → `/index.html`) so direct navigation/refresh on `/dashboard`, `/login`, `/register`, `/brief/:id`, `/shared/:token` works.
- Frontend API base: `VITE_API_BASE_URL` (build-time). In production it must point to the deployed Railway backend; in dev it defaults to `http://localhost:8000`.

## 3. Backend

- Start (Railway via `backend/railway.toml`): `uvicorn app.main:app --host 0.0.0.0 --port $PORT`, healthcheck `/api/health`, restart on failure.
- Python 3.11 (3.14 incompatible with pinned pydantic). Dependencies in `backend/requirements.txt`.
- Database: SQLite. On Railway, point `DATABASE_PATH` to a persistent volume (e.g. `/data/briefready.db`) so data survives restarts/redeploys.
- Startup runs `init_db()`, creating all tables (`briefs`, `brief_versions`, `users`, `share_tokens`).

## 4. Environment variables

### Backend (`backend/.env`, not committed)
| Variable | Required | Default | Description |
|---|---|---|---|
| `LLM_API_KEY` | Yes (for generation/refinement) | — | Gemini API key |
| `LLM_BASE_URL` | No | `https://generativelanguage.googleapis.com/v1beta/openai` | OpenAI-compatible Gemini endpoint |
| `LLM_MODEL` | No | `gemini-3.5-flash-lite` | Model name |
| `LLM_TIMEOUT` | No | `30` | Request timeout (s) |
| `CORS_ORIGINS` | No | `["http://localhost:5173"]` | JSON array of allowed origins; must include the deployed frontend origin |
| `DATABASE_PATH` | No | `backend/briefready.db` | SQLite file path (use persistent volume in production) |
| `SECRET_KEY` | No | auto-generated per process | HMAC token signing key; set explicitly in production so tokens survive restarts |

### Frontend (build-time, `VITE_API_BASE_URL`)
- Must be set to the Railway backend URL for the deployed frontend. Without it in production the app refuses to call a relative backend (fails fast rather than silently misrouting).

## 5. Implemented security / reliability

- Authentication: register/login/logout, PBKDF2-SHA256 password hashing, HMAC-signed 24h tokens (`app/core/security.py`).
- Authorization: per-user ownership enforced (403) on read/update/delete/duplicate/versions/export/refine/approvals; anonymous briefs remain accessible without an owner.
- Share links: revocable tokens with a default 30-day expiration; public read-only `/api/shared/{token}` and `/shared/{token}` page.
- API security: 1 MB request size limit, rate limiting (10/min) on `POST /api/briefs`, Pydantic validation, generic error messages, CORS from env.
- Reliability: `/api/health` and `/api/ready`, `init_db` on startup, safe handling of malformed LLM output, unverified evidence rejection.
- Evidence: exact-substring validation against the source request for confirmed/unclear requirements (refinement accepts string or object evidence).

## 6. Deployment configuration

- Frontend: Vercel project rooted at `frontend/` (uses `frontend/vercel.json`). Set `VITE_API_BASE_URL` to the Railway backend URL at build time.
- Backend: Railway service rooted at `backend/` (`railway.toml`). Set `LLM_API_KEY` (and optionally `SECRET_KEY`, `CORS_ORIGINS`, `DATABASE_PATH`) in Railway environment variables / persistent volume. Add the Vercel frontend origin to `CORS_ORIGINS`.
- The Railway backend URL is configured via the platform (not stored in the repo) and is referenced by the frontend's `VITE_API_BASE_URL`.

## 7. Known limitations / notes

- SQLite on a persistent volume is required for production data durability; ephemeral filesystems lose data on restart.
- CORS must be updated per deployment (local `http://localhost:5173` / `http://127.0.0.1:5173` vs production Vercel origin).
- Share tokens expire after 30 days by default and must be revoked manually to invalidate earlier.
- `docs/DEPLOYMENT_READINESS.md` previously described an older state (no remote/auth/rate limiting); this document supersedes it.