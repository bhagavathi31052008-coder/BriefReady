import { render, screen, waitFor } from "@testing-library/react";
import { vi } from "vitest";

vi.mock("../lib/api", () => ({
  listBriefs: vi.fn().mockResolvedValue([]),
  deleteBrief: vi.fn(),
  duplicateBrief: vi.fn(),
  ApiError: class extends Error {},
}));

import App from "./App";

describe("ProtectedRoute", () => {
  beforeEach(() => {
    localStorage.clear();
    window.history.replaceState({}, "", "/");
  });

  it("renders dashboard content when authenticated", async () => {
    localStorage.setItem("briefready_token", "fake-token");
    window.history.replaceState({}, "", "/dashboard");
    render(<App />);
    await waitFor(() => expect(screen.getByText("Your briefs")).toBeInTheDocument());
  });

  it("redirects to login when unauthenticated", async () => {
    window.history.replaceState({}, "", "/dashboard");
    render(<App />);
    await waitFor(() => expect(screen.getAllByText("Sign in").length).toBeGreaterThan(0));
  });
});