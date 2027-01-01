import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { MemoryRouter, Routes, Route } from "react-router-dom";
import { vi } from "vitest";
import BriefPage from "../pages/BriefPage";
import type { BriefResponse } from "../types/brief";

const brief: BriefResponse = {
  id: "test-id",
  raw_request: "We need to track leads and integrate with Salesforce.",
  project_title: "Test Project",
  summary: "Summary text.",
  confirmed: [{ id: "C-1", statement: "Track leads", classification: "confirmed", evidence: [{ quote: "track leads", start: 11, end: 22 }] }],
  unclear: [],
  missing: [],
  questions: [{ id: "Q-1", question: "What is budget?", priority: "high", related_requirement_ids: [] }],
  deliverables: [{ id: "D-1", item: "Dashboard", completion_criteria: "Working UI" }],
  ambiguities: [{ phrase: "integrate", reason: "Scope unclear", clarification_question: "Clarify integration" }],
  risks: [{ kind: "scope", description: "Integration expands scope", source: "request" }],
};

vi.mock("../lib/api", () => ({
  getBrief: vi.fn(),
  updateBrief: vi.fn(),
  listVersions: vi.fn().mockResolvedValue([]),
  getVersion: vi.fn(),
  restoreVersion: vi.fn(),
  ApiError: class extends Error {},
  API_BASE: "http://localhost:8000",
  refineBrief: vi.fn(),
  analyzeClientResponse: vi.fn(),
  setApproval: vi.fn(),
  createShareLink: vi.fn(),
  revokeShareLink: vi.fn(),
  getSharedBrief: vi.fn(),
  authHeaders: vi.fn(() => ({})),
  login: vi.fn(),
  register: vi.fn(),
  submitBrief: vi.fn(),
  listBriefs: vi.fn(),
  duplicateBrief: vi.fn(),
  deleteBrief: vi.fn(),
  getToken: vi.fn(() => "fake-token"),
  setToken: vi.fn(),
  removeToken: vi.fn(),
}));

import { getBrief } from "../lib/api";

function renderCopyPage() {
  return render(
    <MemoryRouter initialEntries={["/brief/test-id"]}>
      <Routes>
        <Route path="/brief/:id" element={<BriefPage />} />
      </Routes>
    </MemoryRouter>
  );
}

describe("Copy flow", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    (getBrief as any).mockResolvedValue(brief);
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, "clipboard", { value: { writeText }, configurable: true });
  });

  it("copies formatted brief content and shows success", async () => {
    renderCopyPage();
    await waitFor(() => expect(screen.getByText("Test Project")).toBeInTheDocument());
    fireEvent.click(screen.getByText("Copy"));
    await waitFor(() => expect(screen.getByText("Copied")).toBeInTheDocument());
    expect(navigator.clipboard.writeText).toHaveBeenCalled();
    const copied = (navigator.clipboard.writeText as any).mock.calls[0][0] as string;
    expect(copied).toContain("Test Project");
    expect(copied).toContain("Confirmed requirements:");
    expect(copied).toContain("Track leads");
    expect(copied).toContain("Clarification questions:");
    expect(copied).toContain("Deliverables:");
    expect(copied).toContain("Insights:");
    expect(copied).toContain("scope");
  });

  it("shows an error when clipboard copy fails", async () => {
    Object.defineProperty(navigator, "clipboard", {
      value: { writeText: vi.fn().mockRejectedValue(new Error("clipboard denied")) },
      configurable: true,
    });
    renderCopyPage();
    await waitFor(() => expect(screen.getByText("Test Project")).toBeInTheDocument());
    fireEvent.click(screen.getByText("Copy"));
    await waitFor(() => expect(screen.getByRole("alert")).toHaveTextContent("clipboard denied"));
  });
});