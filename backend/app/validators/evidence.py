from __future__ import annotations

from app.models.schemas import EvidenceSpan


def validate_evidence(source: str, quote: str, start: int, end: int) -> bool:
    if not quote or start < 0 or end <= start:
        return False
    if end > len(source):
        return False
    if source[start:end] != quote:
        return False
    # ensure the quote actually occurs at that span and is non-empty after trim
    if quote.strip() != quote:
        return False
    if quote not in source:
        return False
    return True


def find_span(source: str, quote: str) -> tuple[int, int] | None:
    idx = source.find(quote)
    if idx == -1:
        return None
    return idx, idx + len(quote)


def verify_requirement_evidence(source: str, evidence: list[EvidenceSpan]) -> bool:
    if not evidence:
        return False
    for e in evidence:
        if not validate_evidence(source, e.quote, e.start, e.end):
            return False
    return True
