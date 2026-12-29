# BriefReady — Round 2 Submission Report

## 1. Project Title and Overview

**BriefReady** is an AI-powered project requirement clarification platform. It transforms vague client requests (e.g., "Build a modern website quickly") into structured project briefs with confirmed requirements, unclear requirements, missing information, evidence-linked analysis, clarification questions, and deliverables checklists.

**Repository:** Local Git repository (initialized during development; not yet pushed to a remote host).

## 1.1 Three Core Ideas (from original proposal)

The original proposal identified three ideas that set BriefReady apart:

1. **Evidence-backed extraction** — Each extracted requirement traces back to a phrase in the original client message. Implemented: evidence quotes with verified start/end positions in the source text.
2. **Hallucination-resistant briefs** — Assumptions are not silently promoted to requirements; gaps stay marked "To be confirmed" or "Missing." Implemented: evidence validation rejects unverified quotes; classification distinguishes confirmed/unclear/missing. Note: validation verifies that quoted evidence exists in the source text; it does not guarantee that every AI interpretation is correct or eliminate all hallucinations.
3. **Interactive scope refinement** — Users resolve uncertainties, edit requirements, and update the brief as answers arrive. **Partially implemented:** Users can interact with the deliverables checklist and view evidence, but cannot directly edit extracted requirements or update the brief based on new client answers (planned for future).

## 2. Problem Statement and Target Users

**Problem:** Freelancers and small teams frequently receive project requests via chat or email that omit critical details — pages, features, content, deadlines, budget, acceptance criteria. Guessing these details leads to misunderstandings, scope creep, rework, and delayed delivery.

**Target Users:** Freelancers, developers, small teams, startups, digital agencies, and their clients.

**Evidence:** Based on the problem statement document included in the repository (`BriefReady_Problem_Statement.docx`). No user interviews or surveys were conducted; the problem is derived from the provided scenario.

## 3. Proposed Solution and End-to-End Workflow

1. User pastes a client request into the intake form.
2. Frontend sends `POST /api/briefs` with `raw_request`.
3. Backend normalizes input, calls Gemini (via OpenAI-compatible API), and parses structured JSON.
4. Evidence validation verifies each quote exists in the original request with correct positions.
5. Backend saves the brief to SQLite and returns a unique ID.
6. Frontend navigates to `/brief/{id}` and renders the structured brief.
7. User reviews confirmed/unclear/missing requirements, evidence, questions, and deliverables.
8. User interacts with the deliverables checklist (persisted in localStorage per brief).
9. User can share the URL; refreshing retrieves the same brief from SQLite.

## 4. Core Features and Implementation Status

| Feature | Status |
|---|---|
| Paste client request | ✅ Implemented |
| AI requirement extraction (Gemini) | ✅ Implemented |
| Three-way classification (Confirmed/Unclear/Missing) | ✅ Implemented |
| Evidence-linked requirements (exact quotes + positions) | ✅ Implemented |
| Clarification questions (prioritized) | ✅ Implemented |
| Deliverables checklist | ✅ Implemented |
| Interactive checklist with progress | ✅ Implemented |
| Persistent storage (SQLite) | ✅ Implemented |
| Shareable URLs (`/brief/{id}`) | ✅ Implemented |
| Loading/error/retry UX | ✅ Implemented |
| Accessibility (skip link, ARIA, focus management) | ✅ Implemented |
| Evidence highlighting in source text | ✅ Implemented |
| Export (Markdown/PDF) | ❌ Not implemented (future) |
| Vague-term classification | ✅ Partial — vague terms classified as "Unclear" |
| Dedicated vague-term detector | ❌ Not implemented (future) |
| Authentication | ❌ Not implemented (by design for MVP) |
| Multi-user collaboration | ❌ Not implemented (future) |

## 5. System Architecture

See `docs/ARCHITECTURE.md` for the Mermaid diagram.

**Summary:** React + Vite frontend → FastAPI backend → Analysis service → Gemini API. SQLite for persistence. Evidence validation between LLM output and response.

## 6. Frontend, Backend, and Database Design

### Frontend
- React 19 + Vite 8 + TypeScript
- Tailwind CSS v4 + shadcn/ui-style components
- React Router v7 for routing
- TanStack Query not used (simple fetch)
- Pages: IntakePage, BriefPage, NotFound
- Components: Badge, SourceViewer, Card, Button, Textarea
- Types: `BriefCreate`, `BriefResponse`, `Requirement`, `EvidenceSpan`, `ClarificationQuestion`, `Deliverable`

### Backend
- Python 3.11, FastAPI, Pydantic v2, Uvicorn
- Routes: `GET /api/health`, `POST /api/briefs`, `GET /api/briefs/{brief_id}`
- Services: `analysis.py` (pipeline), `validators/evidence.py` (evidence validation)
- Core: `config.py` (settings), `llm.py` (adapter), `database.py` (SQLite)

### Database
- SQLite file: `backend/briefready.db`
- Table: `briefs(id TEXT PK, raw_request TEXT, result_json TEXT, created_at TEXT)`

## 7. API Endpoint Documentation

### GET /api/health
- **Response:** `{"status": "ok", "service": "BriefReady"}`

### POST /api/briefs
- **Request:** `{"raw_request": "string (10-20000 chars)"}`
- **Response:** `BriefResponse` with `id`, `raw_request`, `project_title`, `summary`, `confirmed`, `unclear`, `missing`, `questions`, `deliverables`
- **Errors:** 422 (validation), 503 (LLM failure), 500 (server error)

### GET /api/briefs/{brief_id}
- **Response:** `BriefResponse`
- **Errors:** 404 (not found), 500 (server error)

## 8. AI Model and Gemini Integration

- **Provider:** Google Gemini via OpenAI-compatible endpoint (`https://generativelanguage.googleapis.com/v1beta/openai`)
- **Model:** `gemini-3.5-flash-lite` (configurable via `LLM_MODEL` env var)
- **Adapter:** `OpenAICompatibleAdapter` in `backend/app/core/llm.py` — provider-independent, reads from env vars
- **Config:** `LLM_API_KEY`, `LLM_BASE_URL`, `LLM_MODEL`, `LLM_TIMEOUT` (default 30s)
- **Output format:** JSON (model wraps in markdown fences; backend strips them)
- **Temperature:** 0.2 for deterministic output
- **Timeout:** 30 seconds with retries handled by tenacity (not currently wired)

## 9. Evidence Validation and Reliability

- **Validator:** `backend/app/validators/evidence.py`
- **Rules:** Exact substring match (`quote in source`); verifies start/end positions match the quote; no fuzzy matching. Note: this confirms the quote exists in the source text; it does not verify that the AI's interpretation or classification is correct.
- **Pipeline:** LLM output → parse JSON → validate evidence spans → reject if any confirmed/unclear requirement lacks verified evidence
- **Retry:** LLM called once; if evidence validation fails, `ValueError` raised → 422 response
- **Graceful failure:** Timeouts, rate limits, invalid JSON, and provider errors return safe HTTP errors without exposing credentials

## 10. Technology Stack

| Layer | Technology |
|---|---|
| Frontend | React 19, Vite 8, TypeScript, Tailwind CSS v4 |
| UI Components | shadcn/ui-style (custom), no external component library |
| Routing | React Router v7 |
| Backend | Python 3.11, FastAPI, Uvicorn |
| Validation | Pydantic v2, pydantic-settings |
| Database | SQLite (Python built-in sqlite3) |
| AI | Google Gemini (gemini-3.5-flash-lite) via OpenAI-compatible API |
| HTTP Client | httpx |
| Testing | pytest (backend), Vitest + Testing Library (frontend) |
| Version Control | Git |

## 11. SQLite Schema and Persistence

```sql
CREATE TABLE IF NOT EXISTS briefs (
    id TEXT PRIMARY KEY,
    raw_request TEXT NOT NULL,
    result_json TEXT NOT NULL,
    created_at TEXT NOT NULL
);
```

- DB file: `backend/briefready.db` (gitignored)
- Initialized on startup via `init_db()`
- Each brief gets a UUID; result stored as JSON
- Raw request stored separately for source display

## 12. Security, Privacy, Accessibility, and Responsible AI

- **Security:** Input length limits (10–20,000 chars); CORS configured for localhost; no authentication (MVP by design); no SQL injection (parameterized queries); stored briefs have no access control — any user with a URL can retrieve a brief
- **Privacy:** No user accounts; no persistent storage of client messages beyond the brief; privacy notice on intake page
- **Accessibility:** Skip link, ARIA labels, focus management, keyboard navigation, visible focus rings, semantic landmarks, touch targets ≥44px
- **Responsible AI:** Evidence validation prevents hallucinated requirements; classification distinguishes confirmed/unclear/missing; human review encouraged; AI does not replace client confirmation

## 13. Phase 3 Improvements

### Improvement 1: Visual Differentiation & Evidence Highlighting
- Color-coded badges and borders (green/amber/red) for requirement types
- Evidence quotes as clickable buttons that highlight exact source text
- Overlapping span merging for safe rendering
- Files: `BriefPage.tsx`, `SourceViewer.tsx`, `badge.tsx`

### Improvement 2: Interactive Deliverables Checklist
- Native checkboxes with toggle; progress bar with percentage
- localStorage persistence keyed by brief (hash of raw request)
- Visual distinction between completed (green + strikethrough) and pending
- Files: `BriefPage.tsx`

### Improvement 3: Robust Error Handling & Loading UX
- Skeleton loading UI with ARIA live regions
- Error categorization (network/validation/auth/rate-limit/server)
- Friendly messages with retry for transient errors
- Input preservation on failure; duplicate submission prevention
- Files: `IntakePage.tsx`, `api.ts`

### Improvement 4: Persistent Brief Storage & Shareable URLs
- SQLite storage with unique UUIDs
- `GET /api/briefs/{id}` endpoint
- URL-based routing (`/brief/{id}`)
- Refresh and share support
- Files: `database.py`, `briefs.py`, `BriefPage.tsx`, `IntakePage.tsx`, `App.tsx`

### Improvement 5: Accessibility Audit & Improvements
- Skip-to-main-content link
- Semantic landmarks with `aria-labelledby`
- Focus management (auto-focus on errors, after load)
- ARIA labels on all interactive elements
- Visible focus indicators; touch target sizes
- Files: `IntakePage.tsx`, `BriefPage.tsx`

## 13.1 Files Created During Phase 5 (Documentation Only)

These files were created during the Phase 5 submission preparation and are documentation, not application code:

- `docs/ROUND2_SUBMISSION.md` — this submission report
- `docs/ARCHITECTURE.md` — architecture diagram and component details

## 13.2 Files Created During Phase 3 Improvements (New Application Files)

- `backend/app/core/database.py` — SQLite persistence layer (Improvement 4)
- `backend/tests/test_persistence.py` — 3 persistence tests (Improvement 4)
- `frontend/src/components/SourceViewer.tsx` — evidence highlighting component (Improvement 1)
- `frontend/src/components/ui/badge.tsx` — classification badge component (Improvement 1)
- `frontend/src/pages/BriefPage.test.tsx` — 9 tests (Improvements 1, 2, 5)

## 13.3 Files Modified During Phase 3 Improvements (Existing Application Files)

- `backend/app/api/routes/briefs.py` — save on POST, GET endpoint (Improvement 4)
- `backend/app/models/schemas.py` — added `id`, `raw_request` (Improvement 4)
- `frontend/src/pages/BriefPage.tsx` — accessibility, evidence highlighting, checklist, URL loading (Improvements 1, 2, 4, 5)
- `frontend/src/pages/IntakePage.tsx` — error handling, loading UX, accessibility (Improvements 3, 5)
- `frontend/src/lib/api.ts` — error categorization, `getBrief()` (Improvements 3, 4)
- `frontend/src/types/brief.ts` — added `id`, `raw_request` (Improvement 4)
- `frontend/src/App.tsx` — updated routes (Improvement 4)
- `.gitignore` — added `*.db` (Improvement 4)

## 14. Testing Strategy and Results

### Backend Tests (pytest, Python 3.11)
- `test_health.py`: 1 test (health endpoint)
- `test_evidence.py`: 4 tests (valid evidence, not found, incorrect positions, missing evidence)
- `test_analysis.py`: 3 tests (malformed output, successful analysis, invalid input)
- `test_llm.py`: 4 tests (missing key, auth error, rate limit, malformed JSON)
- `test_api.py`: 3 tests (health, invalid input, no API key → 503)
- `test_persistence.py`: 3 tests (create+retrieve, invalid ID, malformed ID)
- **Total: 18 tests, all passing**

### Frontend Tests (Vitest + Testing Library)
- `IntakePage.test.tsx`: 9 tests (validation, loading, duplicate prevention, success, error categories, retry, skip link)
- `BriefPage.test.tsx`: 9 tests (sections, badges, evidence buttons, highlight, keyboard, original request, checklist, progress, persistence)
- **Total: 18 tests, all passing**

### Build
- Frontend production build: ✅ (32 modules, ~272KB JS, ~20KB CSS)
- TypeScript compilation: ✅ (no errors)

### Manual Browser Verification
No browser automation tool was available. Accessibility and UI behavior were verified via code review and unit tests only. Manual browser testing is still needed for: skip-link visibility, focus management, evidence scroll behavior, color contrast, responsive layout, and screen reader compatibility.

## 15. Known Limitations and Future Improvements

- **No export:** Markdown/PDF export not implemented (proposed in original plan)
- **No dedicated vague-term detector:** Vague terms are classified as "Unclear" but no separate detection mechanism exists
- **No authentication:** Any user with a URL can access a brief
- **No brief deletion/expiration:** Briefs persist indefinitely
- **Checklist client-side only:** Not persisted to database
- **No real-time collaboration:** Single-user only
- **SQLite concurrency:** Could lock under heavy concurrent writes
- **No automated accessibility audit:** Manual review only (no axe tool)
- **No screen reader testing:** Not verified with actual assistive technology
- **No deployment:** Runs locally only
- **LLM dependency:** Requires Gemini API key; no offline mode

## 16. Individual/Team Contribution Section

*[Placeholder — to be filled by team members]*

- **Akhil:** Frontend development, system integration, AI analysis integration, interactive features, testing, debugging, deployment, documentation (per proposal)
- Additional team members: *[To be confirmed]*

## 17. AI Tools and Reused Components Disclosure

- **AI Service:** Google Gemini (gemini-3.5-flash-lite) via OpenAI-compatible API — used at runtime for requirement analysis
- **Development Assistance:** KiloCode (AI coding assistant) and ChatGPT were used during development for code generation, debugging, and documentation
- **Frameworks/Libraries:** React, Vite, TypeScript, Tailwind CSS, FastAPI, Pydantic, httpx, pytest, Vitest, Testing Library
- **Templates/Boilerplate:** Vite React-TS template for frontend scaffold
- **UI Components:** shadcn/ui-style components (custom implementation, not imported from shadcn)
- **No open-source code copied** beyond standard library/framework usage

## 18. Setup and Execution Instructions

### Prerequisites
- Python 3.11+
- Node.js 18+
- Gemini API key (from Google AI Studio)

### Backend Setup
```bash
cd backend
pip install -r requirements.txt
cp ../.env.example .env
# Edit .env and set LLM_API_KEY=your-gemini-key
uvicorn app.main:app --reload --port 8000
```

### Frontend Setup
```bash
cd frontend
npm install
npm run dev
```

### Environment Configuration
Copy `.env.example` to `backend/.env` and fill in:
- `LLM_API_KEY` — your Gemini API key
- `LLM_BASE_URL` — `https://generativelanguage.googleapis.com/v1beta/openai`
- `LLM_MODEL` — `gemini-3.5-flash-lite`
- `LLM_TIMEOUT` — `30`
- `CORS_ORIGINS` — `["http://localhost:5173"]`

### Testing
```bash
# Backend
cd backend && py -3.11 -m pytest -q

# Frontend
cd frontend && npm run test

# Frontend build
cd frontend && npm run build
```

### Demo
No deployed link available. Run locally using the commands above. Open `http://localhost:5173` in a browser.

---

*This document was prepared based on the actual implementation in the repository. No features are claimed that are not implemented. No user interviews or deployment evidence is fabricated.*
