from __future__ import annotations

from typing import Literal

from pydantic import BaseModel, Field


Certainty = Literal["confirmed", "unclear", "missing"]
Priority = Literal["high", "medium", "low"]


class EvidenceSpan(BaseModel):
    quote: str = Field(min_length=1)
    start: int = Field(ge=0)
    end: int = Field(ge=0)


class Requirement(BaseModel):
    id: str = Field(min_length=1)
    statement: str = Field(min_length=1)
    classification: Certainty
    evidence: list[EvidenceSpan] = Field(default_factory=list)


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
