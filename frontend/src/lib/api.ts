import type { BriefCreate, BriefResponse } from "../types/brief";

const rawApiBase = import.meta.env.VITE_API_BASE_URL;

if (import.meta.env.PROD && !rawApiBase) {
  throw new Error(
    "VITE_API_BASE_URL must be set in production. The frontend cannot fall back to a local backend."
  );
}

export const API_BASE = rawApiBase ? rawApiBase : "http://localhost:8000";

export type ApiErrorCategory = "network" | "validation" | "auth" | "rate_limit" | "server" | "unknown";

export class ApiError extends Error {
  category: ApiErrorCategory;
  status: number;
  constructor(message: string, category: ApiErrorCategory, status: number) {
    super(message);
    this.name = "ApiError";
    this.category = category;
    this.status = status;
  }
}

function categorize(status: number, detail: string): { category: ApiErrorCategory; message: string } {
  if (status === 0) return { category: "network", message: "Network error. Check your connection and try again." };
  if (status === 422 || status === 400) return { category: "validation", message: detail || "Invalid request. Please check your input." };
  if (status === 401 || status === 403) return { category: "auth", message: "Authentication failed. Please check your API configuration." };
  if (status === 429) return { category: "rate_limit", message: "Rate limit exceeded. Please wait a moment and try again." };
  if (status >= 500) return { category: "server", message: "Server error. The analysis service may be temporarily unavailable." };
  return { category: "unknown", message: detail || "An unexpected error occurred." };
}

export async function submitBrief(payload: BriefCreate): Promise<BriefResponse> {
  let res: Response;
  try {
    res = await fetch(`${API_BASE}/api/briefs`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
  } catch {
    throw new ApiError("Network error. Check your connection and try again.", "network", 0);
  }

  if (!res.ok) {
    let detail = "";
    try {
      const j = await res.json();
      detail = typeof j.detail === "string" ? j.detail : Array.isArray(j.detail) ? j.detail.map((d: { msg?: string }) => d.msg).join(", ") : "";
    } catch {
      detail = "";
    }
    const { category, message } = categorize(res.status, detail);
    throw new ApiError(message, category, res.status);
  }

  let data: BriefResponse;
  try {
    data = await res.json();
  } catch {
    throw new ApiError("Received an invalid response from the server.", "server", res.status);
  }

  if (!data || typeof data.project_title !== "string" || !Array.isArray(data.confirmed)) {
    throw new ApiError("Received an unexpected response format.", "server", res.status);
  }

  return data;
}

export async function getBrief(id: string): Promise<BriefResponse> {
  let res: Response;
  try {
    res = await fetch(`${API_BASE}/api/briefs/${encodeURIComponent(id)}`);
  } catch {
    throw new ApiError("Network error. Check your connection and try again.", "network", 0);
  }

  if (!res.ok) {
    let detail = "";
    try {
      const j = await res.json();
      detail = typeof j.detail === "string" ? j.detail : "";
    } catch {
      detail = "";
    }
    throw new ApiError(detail || "Brief not found.", res.status === 404 ? "validation" : "server", res.status);
  }

  let data: BriefResponse;
  try {
    data = await res.json();
  } catch {
    throw new ApiError("Received an invalid response from the server.", "server", res.status);
  }

  if (!data || typeof data.project_title !== "string") {
    throw new ApiError("Received an unexpected response format.", "server", res.status);
  }

  return data;
}
