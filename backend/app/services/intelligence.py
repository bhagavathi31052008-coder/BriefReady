from __future__ import annotations

import re
from dataclasses import dataclass, field
from typing import Any

AMBIGUOUS_PHRASES = {
    "modern design": "Design direction is subjective and unspecified.",
    "user-friendly": "User-friendliness depends on the target users and tasks.",
    "asap": "A deadline is vague without a date or priority.",
    "fast": "Speed needs a measurable target.",
    "quickly": "Quickly needs a measurable target.",
    "scalable": "Scale is unspecified.",
    "easy": "Ease of use depends on users and context.",
    "robust": "Robustness criteria are undefined.",
    "nice": "Specificity is too low to act on.",
    "better": "Comparison baseline is missing.",
    "complete": "Completeness scope is undefined.",
    "seamless": "Seamless experience is subjective.",
    "secure": "Security requirements are unspecified.",
    "mobile-friendly": "Platforms and behaviors are unspecified.",
    "real-time": "Real-time semantics are unspecified.",
    "collaborative": "Collaboration needs and scope are undefined.",
}

CATEGORY_KEYWORDS = {
    "functional": ["must include", "should include", "allow", "enable", "support", "track", "save", "send", "display"],
    "non-functional": ["fast", "reliable", "secure", "scalable", "user-friendly", "easy", "efficient", "consistent"],
    "design": ["modern", "design", "layout", "color", "typography", "aesthetic", "looks"],
    "technical": ["api", "database", "server", "integration", "payment", "auth", "auth", "web", "app", "platform"],
    "business": ["revenue", "customers", "sales", "marketing", "cost", "budget", "goal", "target"],
}


@dataclass
class Ambiguity:
    phrase: str
    reason: str
    clarification_question: str


@dataclass
class Contradiction:
    statement_a: str
    statement_b: str
    explanation: str


@dataclass
class ScopeCreep:
    phrase: str
    reason: str
    clarification_question: str


@dataclass
class Risk:
    kind: str
    description: str
    source: str


@dataclass
class IntelligenceResult:
    ambiguities: list[Ambiguity] = field(default_factory=list)
    contradictions: list[Contradiction] = field(default_factory=list)
    scope_creep: list[ScopeCreep] = field(default_factory=list)
    risks: list[Risk] = field(default_factory=list)
    categories: dict[str, list[str]] = field(default_factory=dict)


def _normalize(text: str) -> str:
    return re.sub(r"\s+", " ", text.strip())


def _find_phrases(source: str, phrases: dict[str, str]) -> list[str]:
    lower = source.lower()
    out = []
    for p in phrases:
        # Match whole words/phrases only; never invent a phrase from a substring.
        pattern = r"(?<!\w)" + re.escape(p) + r"(?!\w)"
        if re.search(pattern, lower):
            out.append(p)
    return out


def detect_ambiguity(raw: str) -> list[Ambiguity]:
    source = _normalize(raw)
    out = []
    for phrase in _find_phrases(source, AMBIGUOUS_PHRASES):
        reason = AMBIGUOUS_PHRASES[phrase]
        q = f"Please clarify what '{phrase}' means in this project (specific target, criteria, or examples)."
        out.append(Ambiguity(phrase=phrase, reason=reason, clarification_question=q))
    return out


def _looks_negated(sentence: str, word: str) -> bool:
    lower = sentence.lower()
    idx = lower.find(word)
    if idx == -1:
        return False
    window = lower[max(0, idx - 12):idx]
    return any(neg in window for neg in [" not ", " no ", " without ", "non-", "un-", "in-"])


def detect_contradictions(raw: str) -> list[Contradiction]:
    source = _normalize(raw)
    out = []
    sentences = re.split(r"[.!?;]", source)
    opposite_pairs = [
        ("real-time", "not real-time"),
        ("include", "exclude"),
        ("support", "not support"),
        ("online", "offline"),
    ]
    for a, b in opposite_pairs:
        sentences_a = [s for s in sentences if a in s.lower() and not _looks_negated(s, b.split()[0])]
        sentences_b = [s for s in sentences if b in s.lower()]
        if sentences_a and sentences_b and a not in b:
            out.append(Contradiction(
                statement_a=sentences_a[0].strip(),
                statement_b=sentences_b[0].strip(),
                explanation="These statements appear to conflict and require clarification.",
            ))
    # Explicit contradiction within a single statement (e.g. real-time / not real-time)
    if not out:
        lower = source.lower()
        for phrase in ["real-time", "online", "offline", "include", "exclude"]:
            negated_pattern = re.compile(r"\bnot\b[^.;\n]{0,30}\b" + re.escape(phrase) + r"\b")
            if phrase in lower and negated_pattern.search(lower):
                out.append(Contradiction(
                    statement_a=phrase,
                    statement_b="not " + phrase,
                    explanation="The request states the opposite and requires clarification.",
                ))
                break
    return out


def _categorize(statement: str) -> list[str]:
    lower = statement.lower()
    cats = []
    for cat, kws in CATEGORY_KEYWORDS.items():
        if any(k in lower for k in kws):
            cats.append(cat)
    return cats or ["business"]


def categorize_requirements(items: list[str]) -> dict[str, list[str]]:
    categories = {k: [] for k in CATEGORY_KEYWORDS}
    for stmt in items:
        for cat in _categorize(stmt):
            categories[cat].append(stmt)
    return {k: v for k, v in categories.items() if v}


def detect_scope_creep(raw: str) -> list[ScopeCreep]:
    source = _normalize(raw)
    out = []
    phrases = {
        "and also": "Adding extra capabilities may expand scope.",
        "and also integrate": "Integration work may expand scope.",
        "multiple platforms": "Supporting multiple platforms may expand scope.",
        "payment processing": "Payment processing adds scope and compliance.",
        "mobile app": "Adding a mobile app may expand scope.",
        "advanced analytics": "Advanced analytics may expand scope.",
        "ai": "AI features may expand scope.",
    }
    for phrase, reason in phrases.items():
        if phrase in source.lower():
            out.append(ScopeCreep(
                phrase=phrase,
                reason=reason,
                clarification_question=f"Is '{phrase}' in scope, or should it be a later phase?",
            ))
    return out


def analyze_risks(raw: str) -> list[Risk]:
    source = _normalize(raw)
    risks = []
    lower = source.lower()
    if "asap" in lower or "deadline" in lower or "urgent" in lower:
        risks.append(Risk("deadline", "A tight or undefined deadline may compress scope and quality.", "request"))
    if "and also" in lower or "multiple platforms" in lower or "payment" in lower:
        risks.append(Risk("scope", "Additional integrations or platforms may expand scope beyond the initial plan.", "request"))
    if "payment" in lower or "auth" in lower or "integration" in lower:
        risks.append(Risk("dependency", "Third-party or security dependencies may introduce lead time and compliance work.", "request"))
    if "we need" in lower and not any(k in lower for k in ["must", "should"]):
        risks.append(Risk("requirements", "Requirements are stated without explicit acceptance criteria or priorities.", "request"))
    if not risks:
        risks.append(Risk("requirements", "Provide measurable acceptance criteria, constraints, and priorities to enable a complete risk assessment.", "request"))
    return risks


def build_intelligence(raw: str) -> IntelligenceResult:
    source = _normalize(raw)
    statements = []
    # Extract statements heuristically for categorization
    for sentence in re.split(r"[.!?;]", source):
        s = sentence.strip()
        if s:
            statements.append(s)
    return IntelligenceResult(
        ambiguities=detect_ambiguity(source),
        contradictions=detect_contradictions(source),
        scope_creep=detect_scope_creep(source),
        risks=analyze_risks(source),
        categories=categorize_requirements(statements),
    )
