from __future__ import annotations

import json
import re
import uuid
from typing import Any, Protocol

from app.models.schemas import (
    BriefCreate,
    BriefResponse,
    ClarificationQuestion,
    Deliverable,
    Ambiguity,
    Contradiction,
    ScopeCreep,
    Risk,
    EvidenceSpan,
    Requirement,
)
from app.validators.evidence import find_span, verify_requirement_evidence


class LLMAdapter(Protocol):
    def complete(self, system: str, user: str) -> str: ...


SYSTEM_PROMPT = """You are a requirements analyst. Given a raw client request, return JSON with keys:
project_title, summary, confirmed (list), unclear (list), missing (list), questions (list), deliverables (list).
Each requirement: {statement, evidence: [exact quote string]}.
confirmed/unclear require evidence quotes from the request. missing requires no evidence.
Only mark a requirement as confirmed when it is explicitly stated in the request; do not classify assumptions or inferences as confirmed.
Identify missing information thoroughly, including business contact details, product catalog content, enquiry form fields, and submission destinations when not provided.
questions: {question, priority (high/medium/low), related (list of requirement ids)}. Questions must be specific, non-duplicative, and directly tied to missing or unclear requirements; do not ask about information already provided.
deliverables: {item, completion_criteria}.
Only use information explicitly stated; mark unknowns as missing. Return valid JSON only."""


def normalize(text: str) -> str:
    return re.sub(r"\s+", " ", text.strip())


def _make_id(prefix: str, i: int) -> str:
    return f"{prefix}-{i+1}"


def parse_llm_output(raw: str, source: str) -> BriefResponse:
    # Strip markdown code fences if present
    text = raw.strip()
    if text.startswith("```"):
        lines = text.splitlines()
        # Remove first line (```json or ```) and last line (```)
        if lines and lines[-1].strip() == "```":
            lines = lines[1:-1]
        elif lines:
            lines = lines[1:]
        text = "\n".join(lines).strip()
    try:
        data: dict[str, Any] = json.loads(text)
    except json.JSONDecodeError as exc:
        raise ValueError("Malformed LLM output") from exc

    confirmed: list[Requirement] = []
    for i, r in enumerate(data.get("confirmed", [])):
        evs: list[EvidenceSpan] = []
        for q in r.get("evidence", []):
            span = find_span(source, q)
            if span is not None:
                evs.append(EvidenceSpan(quote=q, start=span[0], end=span[1]))
        if not verify_requirement_evidence(source, evs):
            raise ValueError("Unverified evidence on confirmed requirement")
        confirmed.append(Requirement(id=_make_id("C", i), statement=r["statement"], classification="confirmed", evidence=evs))

    unclear: list[Requirement] = []
    for i, r in enumerate(data.get("unclear", [])):
        evs = []
        for q in r.get("evidence", []):
            span = find_span(source, q)
            if span is not None:
                evs.append(EvidenceSpan(quote=q, start=span[0], end=span[1]))
        if not verify_requirement_evidence(source, evs):
            raise ValueError("Unverified evidence on unclear requirement")
        unclear.append(Requirement(id=_make_id("U", i), statement=r["statement"], classification="unclear", evidence=evs))

    missing: list[Requirement] = []
    for i, r in enumerate(data.get("missing", [])):
        missing.append(Requirement(id=_make_id("M", i), statement=r["statement"], classification="missing", evidence=[]))

    questions: list[ClarificationQuestion] = []
    for i, q in enumerate(data.get("questions", [])):
        questions.append(ClarificationQuestion(
            id=_make_id("Q", i),
            question=q["question"],
            priority=q.get("priority", "medium"),
            related_requirement_ids=q.get("related", []),
        ))

    deliverables: list[Deliverable] = []
    for i, d in enumerate(data.get("deliverables", [])):
        deliverables.append(Deliverable(
            id=_make_id("D", i),
            item=d["item"],
            completion_criteria=d["completion_criteria"],
        ))

    return BriefResponse(
        project_title=data.get("project_title", "Untitled Project"),
        summary=data.get("summary", ""),
        confirmed=confirmed,
        unclear=unclear,
        missing=missing,
        questions=questions,
        deliverables=deliverables,
    )


def analyze(raw: str, adapter: LLMAdapter) -> BriefResponse:
    source = normalize(raw)
    if len(source) < 10:
        raise ValueError("Input too short")
    raw_out = adapter.complete(SYSTEM_PROMPT, source)
    brief = parse_llm_output(raw_out, source)
    return _merge_intelligence(brief, source)


def analyze_from_create(payload: BriefCreate, adapter: LLMAdapter) -> BriefResponse:
    return analyze(payload.raw_request, adapter)

def _merge_intelligence(brief: BriefResponse, raw: str) -> BriefResponse:
    from app.services.intelligence import build_intelligence
    result = build_intelligence(raw)
    brief.ambiguities = [
        Ambiguity(phrase=a.phrase, reason=a.reason, clarification_question=a.clarification_question)
        for a in result.ambiguities
    ]
    brief.contradictions = [
        Contradiction(statement_a=c.statement_a, statement_b=c.statement_b, explanation=c.explanation)
        for c in result.contradictions
    ]
    brief.scope_creep = [
        ScopeCreep(phrase=s.phrase, reason=s.reason, clarification_question=s.clarification_question)
        for s in result.scope_creep
    ]
    brief.risks = [Risk(kind=r.kind, description=r.description, source=r.source) for r in result.risks]
    brief.categories = result.categories
    return brief
