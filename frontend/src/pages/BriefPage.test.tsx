import { render, screen, fireEvent } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import BriefPage from "../pages/BriefPage";
import type { BriefResponse } from "../types/brief";

const brief: BriefResponse = {
  id: "test-id",
  raw_request: "We need to track leads and integrate with Salesforce.",
  project_title: "Test Project",
  summary: "Summary text.",
  confirmed: [{ id: "C-1", statement: "Track leads", classification: "confirmed", evidence: [{ quote: "track leads", start: 11, end: 22 }] }],
  unclear: [{ id: "U-1", statement: "Integration scope", classification: "unclear", evidence: [{ quote: "integrate", start: 27, end: 36 }] }],
  missing: [{ id: "M-1", statement: "Budget", classification: "missing", evidence: [] }],
  questions: [{ id: "Q-1", question: "What is budget?", priority: "high", related_requirement_ids: [] }],
  deliverables: [{ id: "D-1", item: "Dashboard", completion_criteria: "Working UI" }],
};

function renderBrief() {
  return render(
    <MemoryRouter initialEntries={[{ pathname: "/brief/result", state: { brief, raw: "We need to track leads and integrate with Salesforce." } }]}>
      <BriefPage />
    </MemoryRouter>
  );
}

describe("BriefPage", () => {
  it("renders distinct sections", () => {
    renderBrief();
    expect(screen.getByText("Confirmed requirements")).toBeInTheDocument();
    expect(screen.getByText("Unclear requirements")).toBeInTheDocument();
    expect(screen.getByText("Missing information")).toBeInTheDocument();
  });

  it("shows classification badges", () => {
    renderBrief();
    expect(screen.getByText("Confirmed")).toBeInTheDocument();
    expect(screen.getByText("Unclear")).toBeInTheDocument();
    expect(screen.getByText("Missing")).toBeInTheDocument();
  });

  it("renders evidence quotes as buttons", () => {
    renderBrief();
    const btn = screen.getByRole("button", { name: /Highlight source evidence: track leads/i });
    expect(btn).toBeInTheDocument();
  });

  it("highlights source text on evidence click", () => {
    renderBrief();
    const btn = screen.getByRole("button", { name: /Highlight source evidence: track leads/i });
    fireEvent.click(btn);
    const mark = screen.getByText("track leads");
    expect(mark.tagName.toLowerCase()).toBe("mark");
  });

  it("handles keyboard activation", () => {
    renderBrief();
    const btn = screen.getByRole("button", { name: /Highlight source evidence: track leads/i });
    fireEvent.keyDown(btn, { key: "Enter" });
    const mark = screen.getByText("track leads");
    expect(mark.tagName.toLowerCase()).toBe("mark");
  });

  it("renders deliverables as checkboxes", () => {
    renderBrief();
    const checkbox = screen.getByRole("checkbox", { name: /Dashboard/i });
    expect(checkbox).toBeInTheDocument();
    expect(checkbox).not.toBeChecked();
  });

  it("toggles deliverable completion", () => {
    renderBrief();
    const checkbox = screen.getByRole("checkbox", { name: /Dashboard/i });
    fireEvent.click(checkbox);
    expect(checkbox).toBeChecked();
    expect(screen.getByText("1 of 1 completed")).toBeInTheDocument();
  });

  it("shows progress bar", () => {
    renderBrief();
    expect(screen.getByRole("progressbar")).toBeInTheDocument();
  });

  it("persists to localStorage", () => {
    renderBrief();
    const checkbox = screen.getByRole("checkbox", { name: /Dashboard/i });
    fireEvent.click(checkbox);
    expect(Object.keys(localStorage).some((k) => k.startsWith("briefready-checklist-"))).toBe(true);
  });
});
