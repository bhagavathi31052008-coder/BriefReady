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
  confirmed: [],
  unclear: [],
  missing: [],
  questions: [],
  deliverables: [],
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

import { createShareLink, getBrief } from "../lib/api";

function renderSharePage() {
  return render(
    <MemoryRouter initialEntries={["/brief/test-id"]}>
      <Routes>
        <Route path="/brief/:id" element={<BriefPage />} />
      </Routes>
    </MemoryRouter>
  );
}

describe("Share flow", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    (getBrief as any).mockResolvedValue(brief);
    Object.defineProperty(navigator, "clipboard", {
      value: { writeText: vi.fn().mockResolvedValue(undefined) },
      configurable: true,
    });
  });

  it("creates a share link and shows it with a copy button", async () => {
    (createShareLink as any).mockResolvedValue({ token: "tok123", url: "/shared/tok123" });
    renderSharePage();
    await waitFor(() => expect(screen.getByText("Test Project")).toBeInTheDocument());
    fireEvent.click(screen.getByText("Share"));
    await waitFor(() => expect(screen.getByText(/shared\/tok123/)).toBeInTheDocument());
    expect(screen.getByText(/Cop(ied|link)/)).toBeInTheDocument();
    expect(createShareLink).toHaveBeenCalledWith("test-id");
  });

  it("shows an error when creating a share link fails", async () => {
    (createShareLink as any).mockRejectedValue(new Error("Failed to create share link."));
    renderSharePage();
    await waitFor(() => expect(screen.getByText("Test Project")).toBeInTheDocument());
    fireEvent.click(screen.getByText("Share"));
    await waitFor(() => expect(screen.getByRole("alert")).toHaveTextContent("Failed to create share link."));
  });
});