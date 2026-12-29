# BriefReady — Deployment Readiness Audit (Phase 6A)

## 1. Git Status and Repository

- **Branch:** `master`
- **Commits:** 1 (`8c0a8b9` — "Initial working version: BriefReady with Gemini integration")
- **Uncommitted changes:** 10 modified files + 6 untracked files (all Phase 3–5 work)
- **GitHub remote:** None configured (`git remote -v` returns empty)
- **Verified:** No `.env` or `.db` files tracked by Git; only `.env.example` files are tracked

## 2. Frontend Production Build

- **Command:** `npm run build` (runs `tsc -b && vite build`)
- **Output directory:** `frontend/dist/`
- **Build output:** `dist/index.html`, `dist/assets/index-*.css` (~20KB), `dist/assets/index-*.js` (~272KB)
- **Verified:** Build succeeds with no TypeScript errors

## 3. Backend Startup

- **Command:** `uvicorn app.main:app --host 0.0.0.0 --port $PORT` (must add `--host 0.0.0.0` for hosting)
- **Python version:** 3.11+ (tested with 3.11; 3.14 incompatible with pinned pydantic)
- **Dependencies:** `pip install -r backend/requirements.txt`
- **Note:** `requirements.txt` pins exact versions; no `sqlalchemy` (uses built-in `sqlite3`)

## 4. Environment Variables

### Backend (from `.env.example`)
| Variable | Required | Default | Description |
|---|---|---|---|
| `LLM_API_KEY` | Yes | — | Gemini API key |
| `LLM_BASE_URL` | No | Gemini OpenAI-compatible URL | LLM endpoint |
| `LLM_MODEL` | No | `gemini-2.5-flash` (config default; .env uses `gemini-3.5-flash-lite`) | Model name |
| `LLM_TIMEOUT` | No | `30` | Request timeout (seconds) |
| `CORS_ORIGINS` | No | `["http://localhost:5173"]` | Allowed origins (JSON array) |

### Frontend
| Variable | Required | Default | Description |
|---|---|---|---|
| `VITE_API_BASE_URL` | No | `http://localhost:8000` | Backend API URL |

## 5. CORS Configuration

- **File:** `backend/app/main.py` lines 8–14
- **Current:** `allow_origins=settings.cors_origins` (from env, default `["http://localhost:5173"]`)
- **Assessment:** Can support a separately hosted frontend by setting `CORS_ORIGINS` to the production frontend URL. Must update env var at deploy time.

## 6. Host/Port Binding

- **Current:** Uvicorn started with `--port 8000` (binds to `127.0.0.1` by default)
- **Issue:** Default bind is localhost only; hosting platforms require `0.0.0.0`
- **Fix needed:** Start with `--host 0.0.0.0 --port $PORT` (platform provides `$PORT`)

## 7. SQLite Database Path

- **File:** `backend/app/core/database.py` line 9: `DB_PATH = Path(__file__).resolve().parents[2] / "briefready.db"`
- **Resolved path:** `backend/briefready.db` (relative to project root)
- **Survival:** On platforms with ephemeral filesystems (Render free tier, Heroku), the DB file will be lost on restart/redeploy
- **Recommendation:** For reliable persistence, use a managed database (PostgreSQL) or a platform with persistent disk (Railway, Fly.io)

## 8. Persistent Storage Requirement

- **Current:** SQLite file on local disk
- **Reliability:** Not suitable for production on ephemeral filesystems
- **Options:**
  - Railway/Fly.io: persistent disk available (free tier)
  - Render: ephemeral filesystem (free tier); DB lost on restart
  - Supabase/Neon: managed PostgreSQL (free tier) — requires code change from sqlite3 to psycopg2

## 9. Deployment Blockers and Security Concerns

### Blockers
1. **No GitHub remote:** Repository is local only; must push to GitHub for most hosting platforms
2. **No `Procfile` or `render.yaml`:** Hosting platforms need startup configuration
3. **SQLite on ephemeral filesystem:** Data loss on restart (Render/Heroku free tier)
4. **CORS default:** Points to localhost; must update for production frontend URL
5. **Host binding:** Must use `0.0.0.0` instead of default localhost

### Security Concerns
1. **No authentication:** Any user with a brief URL can access it
2. **API key in `.env`:** Must be set as environment variable on hosting platform, not committed
3. **CORS wildcards:** `allow_methods=["*"]` and `allow_headers=["*"]` — acceptable for MVP but should be tightened
4. **No rate limiting:** Could be abused; acceptable for MVP/student project
5. **No HTTPS enforcement:** Handled by hosting platform typically

### Configuration Changes Needed (not yet applied)
- Add `--host 0.0.0.0` to uvicorn startup
- Set `CORS_ORIGINS` to production frontend URL
- Set `LLM_API_KEY` as platform secret
- Consider persistent disk or managed DB for SQLite

## 10. Recommended Hosting Architecture (Student-Friendly, Free/Low-Cost)

### Option A: Railway (Recommended)
- **Frontend:** Vercel (free tier) — static site from `frontend/dist/`
- **Backend:** Railway (free tier) — Python service with persistent disk for SQLite
- **Database:** SQLite on persistent disk (Railway provides 1GB free)
- **Pros:** Persistent disk, easy GitHub integration, free tier
- **Cons:** Free tier has usage limits

### Option B: Render
- **Frontend:** Render Static Site (free) — from `frontend/dist/`
- **Backend:** Render Web Service (free) — Python, but ephemeral filesystem
- **Database:** SQLite lost on restart; upgrade to Render PostgreSQL (free tier) requires code change
- **Pros:** Simple setup, free tier
- **Cons:** Ephemeral filesystem on free tier

### Option C: Fly.io
- **Frontend:** Vercel or Netlify (free)
- **Backend:** Fly.io (free tier) — persistent volumes available
- **Database:** SQLite on persistent volume
- **Pros:** Persistent volumes, generous free tier
- **Cons:** More complex setup

### Recommendation
**Option A (Railway + Vercel)** is the best fit: persistent disk for SQLite, free tier, GitHub integration, minimal code changes. The only change needed is setting environment variables and adding `--host 0.0.0.0`.

### Verified Facts vs. Recommendations

**Verified (from code inspection):**
- Build command: `npm run build` → `frontend/dist/`
- Backend: FastAPI + Uvicorn, Python 3.11
- DB path: `backend/briefready.db` (relative to project)
- CORS: configurable via env, defaults to localhost
- No remote Git repo configured
- No deployment configuration files (Procfile, render.yaml, etc.)

**Recommendations (not yet implemented):**
- Hosting platform choice
- Persistent disk or managed DB
- Host binding change
- Environment variable configuration on platform
- Git remote setup and push
