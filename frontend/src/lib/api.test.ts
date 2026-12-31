import { vi, describe, it, expect, beforeEach, afterEach } from "vitest";

describe("API_BASE", () => {
  beforeEach(() => {
    vi.resetModules();
  });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("falls back to localhost in non-production when VITE_API_BASE_URL is unset", async () => {
    vi.stubEnv("PROD", false);
    vi.stubEnv("VITE_API_BASE_URL", "");
    const { API_BASE } = await import("./api");
    expect(API_BASE).toBe("http://localhost:8000");
  });

  it("uses VITE_API_BASE_URL when it is set", async () => {
    vi.stubEnv("PROD", false);
    vi.stubEnv("VITE_API_BASE_URL", "https://example.com");
    const { API_BASE } = await import("./api");
    expect(API_BASE).toBe("https://example.com");
  });

  it("throws in production when VITE_API_BASE_URL is missing", async () => {
    vi.stubEnv("PROD", true);
    vi.stubEnv("VITE_API_BASE_URL", "");
    await expect(import("./api")).rejects.toThrow(/VITE_API_BASE_URL must be set in production/);
  });
});