import type { BriefCreate, BriefResponse } from "../types/brief";

export const API_BASE = import.meta.env.VITE_API_BASE_URL ?? "http://localhost:8000";

export async function submitBrief(payload: BriefCreate): Promise<BriefResponse> {
  const res = await fetch(`${API_BASE}/api/briefs`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  if (!res.ok) {
    let detail = `API ${res.status}`;
    try {
      const j = await res.json();
      detail = j.detail ?? detail;
    } catch {}
    throw new Error(detail);
  }
  return res.json();
}
