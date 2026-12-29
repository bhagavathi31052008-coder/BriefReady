import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { vi } from "vitest";
import IntakePage from "../pages/IntakePage";

vi.mock("../lib/api", () => ({
  submitBrief: vi.fn(),
  ApiError: class extends Error {
    category: string;
    status: number;
    constructor(message: string, category: string, status: number) {
      super(message);
      this.category = category;
      this.status = status;
    }
  },
}));

import { submitBrief, ApiError } from "../lib/api";

describe("IntakePage", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("disables submit button when input is too short", () => {
    render(<MemoryRouter><IntakePage /></MemoryRouter>);
    const btn = screen.getByText("Analyze Request");
    expect(btn).toBeDisabled();
  });

  it("shows loading skeleton", async () => {
    (submitBrief as any).mockImplementation(() => new Promise(() => {}));
    render(<MemoryRouter><IntakePage /></MemoryRouter>);
    const ta = screen.getByPlaceholderText("Describe the client's request...");
    fireEvent.change(ta, { target: { value: "We need a dashboard for sales reps to track leads." } });
    fireEvent.click(screen.getByText("Analyze Request"));
    expect(screen.getByRole("status")).toBeInTheDocument();
    expect(screen.getByText("Analyzing your request…")).toBeInTheDocument();
  });

  it("prevents duplicate submissions", async () => {
    (submitBrief as any).mockImplementation(() => new Promise(() => {}));
    render(<MemoryRouter><IntakePage /></MemoryRouter>);
    const ta = screen.getByPlaceholderText("Describe the client's request...");
    fireEvent.change(ta, { target: { value: "We need a dashboard for sales reps to track leads." } });
    const btn = screen.getByText("Analyze Request");
    fireEvent.click(btn);
    fireEvent.click(btn);
    expect(submitBrief).toHaveBeenCalledTimes(1);
  });

  it("shows loading then success", async () => {
    (submitBrief as any).mockResolvedValue({
      project_title: "T", summary: "S", confirmed: [], unclear: [], missing: [], questions: [], deliverables: [],
    });
    render(<MemoryRouter><IntakePage /></MemoryRouter>);
    const ta = screen.getByPlaceholderText("Describe the client's request...");
    fireEvent.change(ta, { target: { value: "We need a dashboard for sales reps to track leads." } });
    fireEvent.click(screen.getByText("Analyze Request"));
    expect(screen.getByText("Analyzing…")).toBeInTheDocument();
    await waitFor(() => expect(submitBrief).toHaveBeenCalled());
  });

  it("preserves input on error", async () => {
    (submitBrief as any).mockRejectedValue(new ApiError("Server error.", "server", 500));
    render(<MemoryRouter><IntakePage /></MemoryRouter>);
    const ta = screen.getByPlaceholderText("Describe the client's request...");
    fireEvent.change(ta, { target: { value: "We need a dashboard for sales reps to track leads." } });
    fireEvent.click(screen.getByText("Analyze Request"));
    await waitFor(() => expect(screen.getByText("Server error.")).toBeInTheDocument());
    expect((ta as HTMLTextAreaElement).value).toBe("We need a dashboard for sales reps to track leads.");
  });

  it("shows network error message", async () => {
    (submitBrief as any).mockRejectedValue(new ApiError("Network error. Check your connection and try again.", "network", 0));
    render(<MemoryRouter><IntakePage /></MemoryRouter>);
    const ta = screen.getByPlaceholderText("Describe the client's request...");
    fireEvent.change(ta, { target: { value: "We need a dashboard for sales reps to track leads." } });
    fireEvent.click(screen.getByText("Analyze Request"));
    await waitFor(() => expect(screen.getByText(/Network error/)).toBeInTheDocument());
    expect(screen.getByText("Retry")).toBeInTheDocument();
  });

  it("shows server error with retry", async () => {
    (submitBrief as any).mockRejectedValue(new ApiError("Server error. The analysis service may be temporarily unavailable.", "server", 500));
    render(<MemoryRouter><IntakePage /></MemoryRouter>);
    const ta = screen.getByPlaceholderText("Describe the client's request...");
    fireEvent.change(ta, { target: { value: "We need a dashboard for sales reps to track leads." } });
    fireEvent.click(screen.getByText("Analyze Request"));
    await waitFor(() => expect(screen.getByText(/Server error/)).toBeInTheDocument());
    expect(screen.getByText("Retry")).toBeInTheDocument();
  });

  it("shows validation error without retry", async () => {
    (submitBrief as any).mockRejectedValue(new ApiError("Invalid request.", "validation", 422));
    render(<MemoryRouter><IntakePage /></MemoryRouter>);
    const ta = screen.getByPlaceholderText("Describe the client's request...");
    fireEvent.change(ta, { target: { value: "We need a dashboard for sales reps to track leads." } });
    fireEvent.click(screen.getByText("Analyze Request"));
    await waitFor(() => expect(screen.getByText("Invalid request.")).toBeInTheDocument());
    expect(screen.queryByText("Retry")).not.toBeInTheDocument();
  });
  it("has skip-to-main-content link", () => {
    render(<MemoryRouter><IntakePage /></MemoryRouter>);
    const skipLink = screen.getByText("Skip to main content");
    expect(skipLink).toBeInTheDocument();
    expect(skipLink).toHaveAttribute("href", "#main-content");
  });

});
