from __future__ import annotations

import json
import re
from typing import Any

from app.models.schemas import (
    BriefDiff,
    BriefResponse,
    BriefUpdate,
    ClarificationAnswer,
    ClientResponseAnalysis,
    ClarificationQuestion,
    Deliverable,
    EvidenceSpan,
    QuestionStatus,
    RefinementRequest,
    RefinementResponse,
    Requirement,
    RequirementChange,
)
from app.validators.evidence import find_span, verify_requirement_evidence


REFINE_SYSTEM_PROMPT = """You are a requirements analyst refining a project brief based on client feedback.

You will receive:
1. The current brief analysis (as JSON)
2. Client answers to clarification questions (as text)
3. The original client request
4. Sections to regenerate (e.g. requirements, questions, deliverables, risks)

Your task:
- Incorporate the client's answers into the brief
- Regenerate only the sections requested
- Preserve all other sections unchanged
- For confirmed/unclear requirements: include exact evidence quotes from the source request
- For missing requirements: no evidence needed
- For clarification questions: include question, priority (high/medium/low), related requirement ids
- For deliverables: include item and completion_criteria
- Only use information explicitly stated; mark unknowns as missing
- Return valid JSON only with keys: project_title, summary, confirmed, unclear, missing, questions, deliverables"""


def _statements_key(req: Requirement) -> str:
    return req.statement.strip().lower()


def compute_brief_diff(old: BriefResponse, new: BriefResponse) -> BriefDiff:
    """Compare two briefs and produce a diff of added/removed/modified requirements."""
    all_old = old.confirmed + old.unclear + old.missing
    all_new = new.confirmed + new.unclear + new.missing

    added: list[Requirement] = []
    removed: list[Requirement] = []
    modified: list[RequirementChange] = []

    old_statements = {_statements_key(r) for r in all_old}
    new_statements = {_statements_key(r) for r in all_new}

    # Find added (new statements not in old)
    for new_req in all_new:
        if _statements_key(new_req) not in old_statements:
            added.append(new_req)

    # Find removed (old statements not in new)
    for old_req in all_old:
        if _statements_key(old_req) not in new_statements:
            removed.append(old_req)

    # Find modified (same statement key but different classification or details)
    for new_req in all_new:
        old_match = next((r for r in all_old if _statements_key(r) == _statements_key(new_req)), None)
        if old_match is not None:
            if (old_match.statement != new_req.statement or
                old_match.classification != new_req.classification):
                modified.append(RequirementChange(
                    requirement_id=new_req.id,
                    statement=new_req.statement,
                    change_type="modified",
                ))

    return BriefDiff(added=added, removed=removed, modified=modified)


def analyze_client_response(
    questions: list[ClarificationQuestion],
    client_response: str,
) -> ClientResponseAnalysis:
    """Match a client response to clarification questions, identifying answered/partial/unanswered."""
    if not questions:
        return ClientResponseAnalysis()

    source = client_response.strip()
    question_statuses: list[QuestionStatus] = []
    answered = 0
    partially_answered = 0
    unanswered = 0

    sentences = [s.strip() for s in re.split(r"[.!?]+", source) if s.strip()]

    for q in questions:
        q_words = set(q.question.lower().split())
        stop = {"the", "a", "an", "is", "are", "was", "were", "be", "been", "to", "of", "and", "or", "in", "on", "at", "for", "with", "by", "from", "as", "what", "how", "when", "where", "why", "who", "please", "clarify", "does", "do", "can", "could", "would", "should", "will", "shall"}
        q_words = q_words - stop
        if not q_words:
            q_words = set(q.question.lower().split())

        best_match = ""
        best_score = 0.0
        for sentence in sentences:
            s_words = set(sentence.lower().split())
            if not s_words:
                continue
            overlap = len(q_words & s_words)
            score = overlap / len(q_words)
            if score > best_score:
                best_score = score
                best_match = sentence

        if best_score >= 0.5:
            status = "answered"
            matched_content = best_match
            answered += 1
        elif best_score >= 0.25:
            status = "partially_answered"
            matched_content = best_match
            partially_answered += 1
        else:
            status = "unanswered"
            matched_content = None
            unanswered += 1

        question_statuses.append(QuestionStatus(
            question_id=q.id,
            question=q.question,
            status=status,
            matched_content=matched_content,
        ))

    return ClientResponseAnalysis(
        total_questions=len(questions),
        answered=answered,
        partially_answered=partially_answered,
        unanswered=unanswered,
        question_statuses=question_statuses,
    )


def build_refinement_prompt(
    current_brief: BriefResponse,
    raw_request: str,
    answers: list[ClarificationAnswer],
    sections_to_regenerate: list[str],
) -> str:
    """Build the user prompt for the LLM refinement call."""
    sections = sections_to_regenerate or ["requirements", "questions", "deliverables", "risks"]
    sections_str = ", ".join(sections)

    answers_text = ""
    if answers:
        answers_text = "\nClient answers:\n"
        for a in answers:
            answers_text += f"- Q: {a.question_id}\n  A: {a.answer}\n"

    return f"""Current brief analysis:
{json.dumps(current_brief.model_dump(), indent=2)}

Original client request:
{raw_request}

{answers_text}

Sections to regenerate: {sections_str}

Please return the updated brief as JSON, incorporating the client's answers and regenerating only the specified sections. Preserve evidence quotes from the source request for confirmed and unclear requirements."""


def _extract_evidence_quote(item: Any) -> str | None:
    """Return the quote string from a string or object evidence item, or None."""
    if isinstance(item, str):
        return item
    if isinstance(item, dict):
        for key in ("quote", "text", "content", "value"):
            val = item.get(key)
            if isinstance(val, str) and val:
                return val
        return None
    return None


def _validate_evidence_spans(source: str, evidence_items: list[Any]) -> list[EvidenceSpan]:
    """Validate evidence quotes against the source text and return EvidenceSpan objects.

    Accepts evidence items as plain strings or objects containing a quote field.
    Skips malformed items instead of raising.
    """
    evs: list[EvidenceSpan] = []
    has_quote = False
    for q in evidence_items:
        quote = _extract_evidence_quote(q)
        if quote is None:
            continue  # malformed item; skip gracefully
        has_quote = True
        span = find_span(source, quote)
        if span is not None:
            evs.append(EvidenceSpan(quote=quote, start=span[0], end=span[1]))
    if has_quote and not evs:
        raise ValueError("Unverified evidence on requirement")
    if evs and not verify_requirement_evidence(source, evs):
        raise ValueError("Unverified evidence on requirement")
    return evs


def parse_refinement_output(raw: str, source: str) -> BriefResponse:
    """Parse LLM refinement output into a BriefResponse, validating evidence."""
    text = raw.strip()
    if text.startswith("```"):
        lines = text.splitlines()
        if lines and lines[-1].strip() == "```":
            lines = lines[1:-1]
        elif lines:
            lines = lines[1:]
        text = "\n".join(lines).strip()

    try:
        data: dict[str, Any] = json.loads(text)
    except json.JSONDecodeError as exc:
        raise ValueError("Malformed LLM refinement output") from exc

    confirmed: list[Requirement] = []
    for i, r in enumerate(data.get("confirmed", [])):
        evs = _validate_evidence_spans(source, r.get("evidence", []))
        confirmed.append(Requirement(
            id=f"C-{i+1}",
            statement=r["statement"],
            classification="confirmed",
            evidence=evs,
            approval="pending",
        ))

    unclear: list[Requirement] = []
    for i, r in enumerate(data.get("unclear", [])):
        evs = _validate_evidence_spans(source, r.get("evidence", []))
        unclear.append(Requirement(
            id=f"U-{i+1}",
            statement=r["statement"],
            classification="unclear",
            evidence=evs,
            approval="pending",
        ))

    missing: list[Requirement] = []
    for i, r in enumerate(data.get("missing", [])):
        missing.append(Requirement(
            id=f"M-{i+1}",
            statement=r["statement"],
            classification="missing",
            evidence=[],
            approval="pending",
        ))

    questions: list[ClarificationQuestion] = []
    for i, q in enumerate(data.get("questions", [])):
        questions.append(ClarificationQuestion(
            id=f"Q-{i+1}",
            question=q["question"],
            priority=q.get("priority", "medium"),
            related_requirement_ids=q.get("related", []),
        ))

    deliverables: list[Deliverable] = []
    for i, d in enumerate(data.get("deliverables", [])):
        deliverables.append(Deliverable(
            id=f"D-{i+1}",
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