import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { MemoryRouter, Routes, Route } from "react-router-dom";
import { describe, it, expect } from "vitest";
import BriefPage from "./BriefPage";
import { API_BASE, setToken } from "../lib/api";

describe("Share button integration (real backend)", () => {
  it("creates a usable public link when Share is clicked", async () => {
    const uniq = Date.now().toString(36);
    const creds = { username: `sb${uniq}`, password: "Secret1234" };

    let res = await fetch(`${API_BASE}/api/auth/register`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(creds),
    });
    let tok: string;
    if (res.ok) tok = (await res.json()).access_token;
    else {
      res = await fetch(`${API_BASE}/api/auth/login`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(creds),
      });
      tok = (await res.json()).access_token;
    }
    setToken(tok);

    res = await fetch(`${API_BASE}/api/briefs`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${tok}` },
      body: JSON.stringify({ raw_request: "We need a bakery website with a product catalog and enquiry form." }),
    });
    const brief = await res.json();

    render(
      <MemoryRouter initialEntries={[{ pathname: `/brief/${brief.id}`, state: { brief, raw: brief.raw_request } }]}>
        <Routes>
          <Route path="/brief/:id" element={<BriefPage />} />
        </Routes>
      </MemoryRouter>
    );

    fireEvent.click(await screen.findByText("Share"));

    // A public link is created and displayed; opening it must not require login (covered by the shared page test).
    await waitFor(() => expect(screen.getByText(/\/shared\/[A-Za-z0-9_-]+/)).toBeInTheDocument());
    expect(screen.getByText(/Copy link|Copied/)).toBeInTheDocument();
  });
});