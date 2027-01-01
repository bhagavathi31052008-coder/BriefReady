import { render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter, Routes, Route } from "react-router-dom";
import { describe, it, expect } from "vitest";
import SharedBriefPage from "./SharedBriefPage";
import { API_BASE, createShareLink, setToken } from "../lib/api";

async function json(res: Response) {
  return await res.json();
}

describe("Public share page integration (real backend)", () => {
  it("loads a shared brief without authentication", async () => {
    const uniq = Date.now().toString(36);
    const creds = { username: `sq${uniq}`, password: "Secret1234" };

    let res = await fetch(`${API_BASE}/api/auth/register`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(creds),
    });
    let tok: string;
    if (res.ok) {
      tok = (await json(res)).access_token;
    } else {
      res = await fetch(`${API_BASE}/api/auth/login`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(creds),
      });
      tok = (await json(res)).access_token;
    }

    res = await fetch(`${API_BASE}/api/briefs`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${tok}` },
      body: JSON.stringify({ raw_request: "We need a bakery website with a product catalog and enquiry form." }),
    });
    const brief = await json(res);
    expect(res.ok).toBe(true);

    // Use the real frontend share API (authenticated) to create the link.
    setToken(tok);
    const share = await createShareLink(brief.id);
    expect(share.url).toContain("/shared/");
    const token = share.token;

    // Public page: no Authorization header is sent, must still render the brief.
    render(
      <MemoryRouter initialEntries={[`/shared/${token}`]}>
        <Routes>
          <Route path="/shared/:token" element={<SharedBriefPage />} />
        </Routes>
      </MemoryRouter>
    );

    await waitFor(() => expect(screen.getByText(brief.project_title)).toBeInTheDocument());
    expect(screen.getByText(/Confirmed requirements/i)).toBeInTheDocument();
  });
});