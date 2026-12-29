import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { vi } from "vitest";
import IntakePage from "../pages/IntakePage";

vi.mock("../lib/api", () => ({
  submitBrief: vi.fn(),
}));

import { submitBrief } from "../lib/api";

describe("IntakePage", () => {
  it("shows validation error on empty input", async () => {
    render(<MemoryRouter><IntakePage /></MemoryRouter>);
    fireEvent.click(screen.getByText("Analyze Request"));
    expect(await screen.findByText(/at least 10 characters/i)).toBeInTheDocument();
  });

  it("shows loading then success", async () => {
    (submitBrief as any).mockResolvedValue({
      project_title: "T", summary: "S", confirmed: [], unclear: [], missing: [], questions: [], deliverables: [],
    });
    render(<MemoryRouter><IntakePage /></MemoryRouter>);
    const ta = screen.getByPlaceholderText("Describe the client's request...");
    fireEvent.change(ta, { target: { value: "We need a dashboard for sales reps to track leads." } });
    fireEvent.click(screen.getByText("Analyze Request"));
    expect(screen.getByText("Analyzing...")).toBeInTheDocument();
    await waitFor(() => expect(submitBrief).toHaveBeenCalled());
  });

  it("shows server error", async () => {
    (submitBrief as any).mockRejectedValue(new Error("API 503"));
    render(<MemoryRouter><IntakePage /></MemoryRouter>);
    const ta = screen.getByPlaceholderText("Describe the client's request...");
    fireEvent.change(ta, { target: { value: "We need a dashboard for sales reps to track leads." } });
    fireEvent.click(screen.getByText("Analyze Request"));
    await waitFor(() => expect(screen.getByText("API 503")).toBeInTheDocument());
  });
});
