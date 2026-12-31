import type { BriefCreate, BriefResponse, BriefSummary, BriefVersion, RefinementRequest, RefinementResponse, ClientResponseAnalysis } from "../types/brief";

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
      headers: { "Content-Type": "application/json", ...authHeaders() },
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
    res = await fetch(`${API_BASE}/api/briefs/${encodeURIComponent(id)}`, {
      headers: authHeaders(),
    });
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

export async function listBriefs(search = "", sort = "newest"): Promise<BriefSummary[]> {
  const params = new URLSearchParams();
  if (search) params.set("search", search);
  params.set("sort", sort);
  const res = await fetch(`${API_BASE}/api/briefs?${params.toString()}`, {
    headers: authHeaders(),
  });
  if (!res.ok) throw new ApiError("Failed to load briefs.", "server", res.status);
  return res.json();
}

export async function deleteBrief(id: string): Promise<void> {
  const res = await fetch(`${API_BASE}/api/briefs/${encodeURIComponent(id)}`, {
    method: "DELETE",
    headers: authHeaders(),
  });
  if (!res.ok) throw new ApiError("Failed to delete brief.", "server", res.status);
}

export async function duplicateBrief(id: string): Promise<BriefResponse> {
  const res = await fetch(`${API_BASE}/api/briefs/${encodeURIComponent(id)}/duplicate`, {
    method: "POST",
    headers: authHeaders(),
  });
  if (!res.ok) throw new ApiError("Failed to duplicate brief.", "server", res.status);
  return res.json();
}

export async function updateBrief(id: string, payload: BriefResponse): Promise<BriefResponse> {
  const res = await fetch(`${API_BASE}/api/briefs/${encodeURIComponent(id)}`, {
    method: "PUT",
    headers: { "Content-Type": "application/json", ...authHeaders() },
    body: JSON.stringify(payload),
  });
  if (!res.ok) throw new ApiError("Failed to update brief.", "server", res.status);
  return res.json();
}

export async function listVersions(id: string): Promise<BriefVersion[]> {
  const res = await fetch(`${API_BASE}/api/briefs/${encodeURIComponent(id)}/versions`, {
    headers: authHeaders(),
  });
  if (!res.ok) throw new ApiError("Failed to load versions.", "server", res.status);
  return res.json();
}

export async function getVersion(id: string, version: number): Promise<BriefResponse> {
  const res = await fetch(`${API_BASE}/api/briefs/${encodeURIComponent(id)}/versions/${version}`, {
    headers: authHeaders(),
  });
  if (!res.ok) throw new ApiError("Failed to load version.", "server", res.status);
  return res.json();
}

export async function restoreVersion(id: string, version: number): Promise<BriefResponse> {
  const res = await fetch(`${API_BASE}/api/briefs/${encodeURIComponent(id)}/versions/${version}/restore`, {
    method: "POST",
    headers: authHeaders(),
  });
  if (!res.ok) throw new ApiError("Failed to restore version.", "server", res.status);
  return res.json();
}

export async function refineBrief(id: string, payload: RefinementRequest): Promise<RefinementResponse> {
  const res = await fetch(`${API_BASE}/api/briefs/${encodeURIComponent(id)}/refine`, {
    method: "POST",
    headers: { "Content-Type": "application/json", ...authHeaders() },
    body: JSON.stringify(payload),
  });
  if (!res.ok) throw new ApiError("Failed to refine brief.", "server", res.status);
  return res.json();
}

export async function analyzeClientResponse(id: string, payload: RefinementRequest): Promise<ClientResponseAnalysis> {
  const res = await fetch(`${API_BASE}/api/briefs/${encodeURIComponent(id)}/client-response`, {
    method: "POST",
    headers: { "Content-Type": "application/json", ...authHeaders() },
    body: JSON.stringify(payload),
  });
  if (!res.ok) throw new ApiError("Failed to analyze client response.", "server", res.status);
  return res.json();
}

export async function setApproval(id: string, requirementId: string, status: "pending" | "approved" | "rejected"): Promise<BriefResponse> {
  const res = await fetch(`${API_BASE}/api/briefs/${encodeURIComponent(id)}/approvals/${encodeURIComponent(requirementId)}?status=${status}`, {
    method: "PUT",
    headers: authHeaders(),
  });
  if (!res.ok) throw new ApiError("Failed to set approval.", "server", res.status);
  return res.json();
}

export async function createShareLink(id: string): Promise<{ token: string; url: string }> {
  const res = await fetch(`${API_BASE}/api/briefs/${encodeURIComponent(id)}/share`, {
    method: "POST",
    headers: authHeaders(),
  });
  if (!res.ok) throw new ApiError("Failed to create share link.", "server", res.status);
  return res.json();
}

export async function revokeShareLink(id: string, token: string): Promise<void> {
  const res = await fetch(`${API_BASE}/api/briefs/${encodeURIComponent(id)}/share/${encodeURIComponent(token)}`, {
    method: "DELETE",
    headers: authHeaders(),
  });
  if (!res.ok) throw new ApiError("Failed to revoke share link.", "server", res.status);
}

export async function getSharedBrief(token: string): Promise<BriefResponse> {
  const res = await fetch(`${API_BASE}/api/shared/${encodeURIComponent(token)}`);
  if (!res.ok) throw new ApiError("Share link not found or expired.", res.status === 404 ? "validation" : "server", res.status);
  return res.json();
}

export type LoginRequest = { username: string; password: string };
export type RegisterRequest = { username: string; password: string };
export type TokenResponse = { access_token: string; token_type: string };

export async function login(payload: LoginRequest): Promise<TokenResponse> {
  const res = await fetch(`${API_BASE}/api/auth/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  if (!res.ok) throw new ApiError("Invalid credentials.", "auth", res.status);
  return res.json();
}

export async function register(payload: RegisterRequest): Promise<TokenResponse> {
  const res = await fetch(`${API_BASE}/api/auth/register`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  if (!res.ok) throw new ApiError("Registration failed.", "server", res.status);
  return res.json();
}

export function getToken(): string | null {
  if (typeof window === "undefined") return null;
  return localStorage.getItem("briefready_token");
}

export function setToken(token: string): void {
  if (typeof window === "undefined") return;
  localStorage.setItem("briefready_token", token);
}

export function removeToken(): void {
  if (typeof window === "undefined") return;
  localStorage.removeItem("briefready_token");
}

export function authHeaders(): Record<string, string> {
  const token = getToken();
  return token ? { Authorization: `Bearer ${token}` } : {};
}
