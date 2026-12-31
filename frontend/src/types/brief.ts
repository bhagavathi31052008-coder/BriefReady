export type EvidenceSpan = { quote: string; start: number; end: number };
export type Requirement = { id: string; statement: string; classification: "confirmed" | "unclear" | "missing"; evidence: EvidenceSpan[]; approval?: "pending" | "approved" | "rejected" };
export type ClarificationQuestion = { id: string; question: string; priority: "high" | "medium" | "low"; related_requirement_ids: string[] };
export type Deliverable = { id: string; item: string; completion_criteria: string };
export type BriefResponse = {
  id: string;
  raw_request: string;
  project_title: string;
  summary: string;
  confirmed: Requirement[];
  unclear: Requirement[];
  missing: Requirement[];
questions: ClarificationQuestion[];
    deliverables: Deliverable[];
    ambiguities?: Ambiguity[];
    contradictions?: Contradiction[];
    scope_creep?: ScopeCreep[];
    risks?: Risk[];
};
export type BriefCreate = { raw_request: string };
export type BriefVersion = { version_number: number; created_at: string };
export type BriefSummary = { id: string; project_title: string; summary: string; created_at: string };

export type Ambiguity = { phrase: string; reason: string; clarification_question: string };
export type Contradiction = { statement_a: string; statement_b: string; explanation: string };
export type ScopeCreep = { phrase: string; reason: string; clarification_question: string };
export type Risk = { kind: string; description: string; source: string };

export type ClarificationAnswer = { question_id: string; answer: string };
export type RefinementRequest = { raw_request?: string; client_response?: string; answers: ClarificationAnswer[]; sections_to_regenerate: string[] };
export type RequirementChange = { requirement_id: string; statement: string; change_type: "added" | "removed" | "modified" | "unchanged" };
export type BriefDiff = { added: Requirement[]; removed: Requirement[]; modified: RequirementChange[] };
export type QuestionStatus = { question_id: string; question: string; status: "answered" | "partially_answered" | "unanswered"; matched_content?: string };
export type ClientResponseAnalysis = { total_questions: number; answered: number; partially_answered: number; unanswered: number; question_statuses: QuestionStatus[] };
export type RefinementResponse = { brief: BriefResponse; diff: BriefDiff; version_number: number };
