export type EvidenceSpan = { quote: string; start: number; end: number };
export type Requirement = { id: string; statement: string; classification: "confirmed" | "unclear" | "missing"; evidence: EvidenceSpan[] };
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
};
export type BriefCreate = { raw_request: string };
