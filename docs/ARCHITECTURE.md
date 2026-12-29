# BriefReady — Architecture

## Overview

BriefReady is a full-stack web application that transforms vague client requests into structured project briefs using AI analysis with evidence validation.

## System Architecture

```mermaid
graph TD
    User[User / Client] -->|Paste request| FE[React Frontend<br/>Vite + TypeScript + Tailwind]
    FE -->|POST /api/briefs| API[FastAPI Backend]
    API -->|Validate input| Schema[Pydantic Schemas<br/>BriefCreate]
    API -->|Analyze| Pipeline[Analysis Service]
    Pipeline -->|Normalize input| Norm[Input Normalization]
    Norm -->|Extract requirements| LLM[LLM Adapter<br/>OpenAI-Compatible]
    LLM -->|API call| Gemini[Google Gemini API<br/>gemini-3.5-flash-lite]
    Gemini -->|JSON response| LLM
    LLM -->|Parse + strip markdown| Parse[JSON Parser]
    Parse -->|Validate evidence| EV[Evidence Validator<br/>Exact quote match + positions]
    EV -->|Validated BriefResponse| Pipeline
    Pipeline -->|Save| DB[(SQLite<br/>briefready.db)]
    Pipeline -->|Return BriefResponse + ID| API
    API -->|JSON response| FE
    FE -->|Navigate /brief/:id| BriefPage[Brief Page]
    BriefPage -->|GET /api/briefs/:id| API
    API -->|Retrieve from DB| DB
    DB -->|Brief data| API
    API -->|BriefResponse| BriefPage
    BriefPage -->|Render| UI[Requirements + Evidence +<br/>Questions + Checklist]
    UI -->|Checklist state| LS[(localStorage<br/>per-brief key)]
```

## Component Details

### Frontend (React + Vite + TypeScript)
- **IntakePage:** Textarea input, char counter, example button, health check, loading skeleton, error handling with retry
- **BriefPage:** Source viewer with evidence highlighting, requirement cards (confirmed/unclear/missing), clarification questions, interactive checklist with progress bar
- **SourceViewer:** Renders original request with merged `<mark>` highlights for evidence spans
- **Badge:** Classification badges (green/amber/red) with icons
- **API Client:** `submitBrief()`, `getBrief()` with error categorization

### Backend (FastAPI + Python 3.11)
- **Routes:** `GET /api/health`, `POST /api/briefs`, `GET /api/briefs/{brief_id}`
- **Analysis Service:** `normalize()` → `adapter.complete()` → `parse_llm_output()` → evidence validation
- **LLM Adapter:** Provider-independent, reads from env vars, handles timeouts/errors
- **Evidence Validator:** Exact substring match, position verification, no fuzzy matching

### Database (SQLite)
- **Table:** `briefs(id, raw_request, result_json, created_at)`
- **Purpose:** Persist briefs for URL-based retrieval and sharing
- **Access:** Parameterized queries via Python's built-in sqlite3

### Data Flow
1. User submits request → Frontend validates length → POST to backend
2. Backend validates with Pydantic → normalizes → calls Gemini
3. Gemini returns JSON (possibly markdown-wrapped) → backend strips fences → parses
4. Evidence validator checks each quote exists in source with correct positions
5. Valid brief saved to SQLite → ID returned
6. Frontend navigates to `/brief/{id}` → fetches and renders
7. Refresh retrieves from SQLite; checklist state from localStorage

## Evidence Validation Note

The evidence validator confirms that each quoted phrase exists in the original request with correct positions. It does not guarantee that every AI interpretation or classification is correct. Human review remains part of the workflow.
See `docs/ROUND2_SUBMISSION.md` Section 10.
