from __future__ import annotations

from typing import Literal

from pydantic import BaseModel, Field


Certainty = Literal["confirmed", "unclear", "missing"]
Priority = Literal["high", "medium", "low"]
ApprovalStatus = Literal["pending", "approved", "rejected"]


class EvidenceSpan(BaseModel):
    quote: str = Field(min_length=1)
    start: int = Field(ge=0)
    end: int = Field(ge=0)


class Requirement(BaseModel):
    id: str = Field(min_length=1)
    statement: str = Field(min_length=1)
    classification: Certainty
    evidence: list[EvidenceSpan] = Field(default_factory=list)
    approval: ApprovalStatus = "pending"


class ClarificationQuestion(BaseModel):
    id: str = Field(min_length=1)
    question: str = Field(min_length=1)
    priority: Priority
    related_requirement_ids: list[str] = Field(default_factory=list)


class Deliverable(BaseModel):
    id: str = Field(min_length=1)
    item: str = Field(min_length=1)
    completion_criteria: str = Field(min_length=1)


class BriefCreate(BaseModel):
    raw_request: str = Field(min_length=10, max_length=20000)


class BriefSummary(BaseModel):
    id: str
    project_title: str = ""
    summary: str = ""
    created_at: str = ""


class BriefUpdate(BaseModel):
    raw_request: str = Field(min_length=10, max_length=20000)
    project_title: str = Field(min_length=1)
    summary: str = Field(min_length=1)
    confirmed: list[Requirement] = Field(default_factory=list)
    unclear: list[Requirement] = Field(default_factory=list)
    missing: list[Requirement] = Field(default_factory=list)
    questions: list[ClarificationQuestion] = Field(default_factory=list)
    deliverables: list[Deliverable] = Field(default_factory=list)


class BriefVersion(BaseModel):
    version_number: int
    created_at: str = ""


class Ambiguity(BaseModel):
    phrase: str
    reason: str
    clarification_question: str


class Contradiction(BaseModel):
    statement_a: str
    statement_b: str
    explanation: str


class ScopeCreep(BaseModel):
    phrase: str
    reason: str
    clarification_question: str


class Risk(BaseModel):
    kind: str
    description: str
    source: str


class BriefResponse(BaseModel):
    id: str = ""
    raw_request: str = ""
    project_title: str = Field(min_length=1)
    summary: str = Field(min_length=1)
    confirmed: list[Requirement] = Field(default_factory=list)
    unclear: list[Requirement] = Field(default_factory=list)
    missing: list[Requirement] = Field(default_factory=list)
    questions: list[ClarificationQuestion] = Field(default_factory=list)
    deliverables: list[Deliverable] = Field(default_factory=list)
    ambiguities: list[Ambiguity] = Field(default_factory=list)
    contradictions: list[Contradiction] = Field(default_factory=list)
    scope_creep: list[ScopeCreep] = Field(default_factory=list)
    risks: list[Risk] = Field(default_factory=list)
    categories: dict[str, list[str]] = Field(default_factory=dict)


class ClarificationAnswer(BaseModel):
    question_id: str
    answer: str = Field(min_length=1)


class RefinementRequest(BaseModel):
    raw_request: str | None = None
    client_response: str | None = None
    answers: list[ClarificationAnswer] = Field(default_factory=list)
    sections_to_regenerate: list[str] = Field(default_factory=list)


class RequirementChange(BaseModel):
    requirement_id: str
    statement: str
    change_type: Literal["added", "removed", "modified", "unchanged"]


class BriefDiff(BaseModel):
    added: list[Requirement] = Field(default_factory=list)
    removed: list[Requirement] = Field(default_factory=list)
    modified: list[RequirementChange] = Field(default_factory=list)


class QuestionStatus(BaseModel):
    question_id: str
    question: str
    status: Literal["answered", "partially_answered", "unanswered"]
    matched_content: str | None = None


class ClientResponseAnalysis(BaseModel):
    total_questions: int = 0
    answered: int = 0
    partially_answered: int = 0
    unanswered: int = 0
    question_statuses: list[QuestionStatus] = Field(default_factory=list)


class RefinementResponse(BaseModel):
    brief: BriefResponse
    diff: BriefDiff
    version_number: int