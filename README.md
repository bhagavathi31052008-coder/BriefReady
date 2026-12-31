# BriefReady

AI-powered project requirement clarification platform. Turns vague client requests into structured project briefs with confirmed requirements, unclear items, missing information, evidence-linked analysis, clarification questions, and deliverables checklists.

## Features

- Paste a client request and receive a structured brief
- Three-way classification: Confirmed, Unclear, Missing
- Evidence-linked requirements with exact source quotes and positions
- Prioritized clarification questions
- Interactive deliverables checklist with progress tracking
- Persistent storage with shareable URLs
- Loading, error, and retry UX
- Accessibility: skip link, ARIA labels, keyboard navigation, focus management

## Architecture

See [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) for the full architecture diagram and component details.

**Summary:** React + Vite frontend â†’ FastAPI backend â†’ Gemini AI â†’ SQLite persistence.

## Prerequisites

- Python 3.11+
- Node.js 18+
- Gemini API key (from Google AI Studio)

## Installation

### Backend

```bash
cd backend
pip install -r requirements.txt
cp ../.env.example .env
# Edit .env and set LLM_API_KEY=your-gemini-key
```

### Frontend

```bash
cd frontend
npm install
```

## Running

### Backend

```bash
cd backend
uvicorn app.main:app --reload --port 8000
```

### Frontend

```bash
cd frontend
npm run dev
```

Open `http://localhost:5173` in your browser.

## Environment Configuration

Copy `.env.example` to `backend/.env` and configure:

| Variable | Description | Default |
|---|---|---|
| `LLM_API_KEY` | Gemini API key | (required) |
| `LLM_BASE_URL` | OpenAI-compatible endpoint | `https://generativelanguage.googleapis.com/v1beta/openai` |
| `LLM_MODEL` | Model name | `gemini-3.5-flash-lite` |
| `LLM_TIMEOUT` | Request timeout (seconds) | `30` |
| `CORS_ORIGINS` | Allowed origins (JSON array) | `["http://localhost:5173"]` |

Frontend uses `VITE_API_BASE_URL` (default: `http://localhost:8000`).

## Testing

### Backend

```bash
cd backend
py -3.11 -m pytest -q
```

### Frontend

```bash
cd frontend
npm run test
npm run build
```

## Demo and Repository

- **Demo:** No deployed link. Run locally using the commands above.
- **Repository:** Local Git repository (initialized during development).

## Documentation

- [Round 2 Submission Report](docs/ROUND2_SUBMISSION.md)
- [Architecture](docs/ARCHITECTURE.md)

## Brief Management Dashboard

- Dashboard route: /dashboard (lists, searches, sorts, duplicates and deletes briefs).
- API endpoints added: GET /api/briefs, POST /api/briefs/{id}/duplicate, DELETE /api/briefs/{id}.
- Checklist completion state is stored in browser localStorage.

## Sprint 3 — Advanced AI Intelligence

- Ambiguity detection (e.g. modern design, ASAP, user-friendly) with reasons and clarification questions.
- Contradiction detection for conflicting requirements.
- Requirement categorization: functional, non-functional, design, technical, business.
- Scope creep detection.
- Project risk analysis (deadline, scope, dependency, information).
- Evidence-backed confidence indicators; assumptions never presented as confirmed.
- Integrated into BriefPage Analysis insights section.
- Backend: app/services/intelligence.py, schemas extended; frontend: types/brief.ts, BriefPage.

## Sprint 4 — Interactive Scope Refinement

- Interactive clarification: answer unanswered questions via a refinement panel.
- Client response analysis: paste client responses, match to existing questions (answered/partial/unanswered).
- Change detection: highlights added/removed/modified requirements after refinement.
- Requirement approval: mark requirements as pending/approved/rejected.
- Selective regeneration: regenerate specific sections (requirements, questions, deliverables, risks).
- Version history: updated analyses saved as new versions; restoration preserves newer versions.
- Endpoints: POST /api/briefs/{id}/refine, POST /api/briefs/{id}/client-response, PUT /api/briefs/{id}/approvals/{requirement_id}.
- Refinement service: backend/app/services/refinement.py.

## Sprint 5 — Security, Reliability & Production Hardening

- Authentication: register/login/logout with PBKDF2 password hashing and HMAC-signed expiring tokens (24h).
- Authorization: user ownership on briefs; ownership enforced on read/update/delete/duplicate/versions/export/refine/approvals; anonymous access preserved for existing unauthenticated briefs.
- Shareable links: revocable share tokens with optional expiration; public /shared/{token} read-only, no management endpoints.
- API security: 1MB request size limit, rate limiting on POST /api/briefs (expensive AI endpoint), input validation via Pydantic, generic error messages.
- Reliability: structured /api/ready readiness check, init_db on startup, database failure safe responses.
- Endpoints: POST /api/auth/register, POST /api/auth/login, POST /api/auth/logout, POST /api/briefs/{id}/share, GET /api/shared/{token}, DELETE /api/briefs/{id}/share/{token}.
- Security tests: auth/login, cross-user access denial (403), share token revocation, rate limiting, readiness check.
- Config: SECRET_KEY env var (auto-generated if missing); LLM_API_KEY via backend/.env (untracked).
