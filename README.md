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

**Summary:** React + Vite frontend → FastAPI backend → Gemini AI → SQLite persistence.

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
