import { describe, it, expect, vi, beforeEach } from "vitest";
import { validateApiKey, ApiAuthError } from "@/lib/auth/api-key";

// ── Mock Supabase createClient ────────────────────────────────────────
const mockSingle = vi.fn();
const mockEq = vi.fn(() => ({ single: mockSingle }));
const mockSelect = vi.fn(() => ({ eq: mockEq }));
const mockUpdate = vi.fn(() => ({ eq: vi.fn(() => ({ eq: vi.fn() })) }));
const mockFrom = vi.fn((table: string) => ({
  select: mockSelect,
  update: mockUpdate,
}));

vi.mock("@supabase/supabase-js", () => ({
  createClient: vi.fn(() => ({
    from: mockFrom,
  })),
}));

describe("API Key Auth", () => {
  beforeEach(() => {
    vi.clearAllMocks();

    // Reset the chain: from → select → eq → single
    mockSingle.mockReturnValue({
      data: { user_id: "user-1", revoked_at: null },
      error: null,
    });
    mockEq.mockReturnValue({ single: mockSingle });
    mockSelect.mockReturnValue({ eq: mockEq });
    mockUpdate.mockReturnValue({
      eq: vi.fn(() => ({ eq: vi.fn() })),
    });
  });

  it("validates a valid Bearer token and returns userId", async () => {
    const result = await validateApiKey("Bearer valid-token-123");

    expect(result.userId).toBe("user-1");
    expect(result.supabase).toBeDefined();
    expect(mockFrom).toHaveBeenCalledWith("api_tokens");
  });

  it("throws ApiAuthError for missing Authorization header", async () => {
    try {
      await validateApiKey(null);
      expect.unreachable("Should have thrown");
    } catch (err) {
      expect(err).toBeInstanceOf(ApiAuthError);
      expect((err as ApiAuthError).status).toBe(401);
      expect((err as ApiAuthError).message).toContain("Missing");
    }
  });

  it("throws ApiAuthError for non-Bearer header", async () => {
    try {
      await validateApiKey("Basic dXNlcjpwYXNz");
      expect.unreachable("Should have thrown");
    } catch (err) {
      expect(err).toBeInstanceOf(ApiAuthError);
      expect((err as ApiAuthError).status).toBe(401);
    }
  });

  it("throws ApiAuthError for empty Bearer token", async () => {
    try {
      await validateApiKey("Bearer ");
      expect.unreachable("Should have thrown");
    } catch (err) {
      expect(err).toBeInstanceOf(ApiAuthError);
      expect((err as ApiAuthError).status).toBe(401);
      expect((err as ApiAuthError).message).toContain("Empty");
    }
  });

  it("throws ApiAuthError for invalid/unknown token", async () => {
    mockSingle.mockReturnValue({
      data: null,
      error: { message: "Not found" },
    });

    try {
      await validateApiKey("Bearer unknown-token");
      expect.unreachable("Should have thrown");
    } catch (err) {
      expect(err).toBeInstanceOf(ApiAuthError);
      expect((err as ApiAuthError).status).toBe(401);
      expect((err as ApiAuthError).message).toContain("Invalid");
    }
  });

  it("throws ApiAuthError for revoked token", async () => {
    mockSingle.mockReturnValue({
      data: { user_id: "user-1", revoked_at: "2024-01-01T00:00:00Z" },
      error: null,
    });

    try {
      await validateApiKey("Bearer revoked-token");
      expect.unreachable("Should have thrown");
    } catch (err) {
      expect(err).toBeInstanceOf(ApiAuthError);
      expect((err as ApiAuthError).status).toBe(401);
      expect((err as ApiAuthError).message).toContain("revoked");
    }
  });

  it("updates last_used_at on successful validation", async () => {
    await validateApiKey("Bearer valid-token");

    // update should have been called on api_tokens
    expect(mockFrom).toHaveBeenCalledWith("api_tokens");
    expect(mockUpdate).toHaveBeenCalledWith(
      expect.objectContaining({ last_used_at: expect.any(String) })
    );
  });
});
