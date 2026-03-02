import { describe, it, expect, vi, beforeEach } from "vitest";

// ── Mock auth ─────────────────────────────────────────────────────────
vi.mock("@/lib/auth/api-key", () => ({
  validateApiKey: vi.fn(),
  ApiAuthError: class ApiAuthError extends Error {
    status: number;
    constructor(message: string, status: number) {
      super(message);
      this.status = status;
    }
  },
}));

import { validateApiKey, ApiAuthError } from "@/lib/auth/api-key";
import { GET } from "@/app/api/v1/findings/route";
import { NextRequest } from "next/server";

function makeRequest(url: string) {
  return new NextRequest(url, { method: "GET" });
}

function mockAuthWithSupabase(fromHandler: (table: string) => any) {
  vi.mocked(validateApiKey).mockResolvedValue({
    userId: "user-1",
    supabase: { from: vi.fn(fromHandler) } as any,
  });
}

describe("GET /api/v1/findings", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("returns findings filtered by projectId", async () => {
    mockAuthWithSupabase((table) => {
      if (table === "projects") {
        return {
          select: vi.fn().mockReturnValue({
            eq: vi.fn().mockReturnValue({
              eq: vi.fn().mockReturnValue({
                single: vi.fn().mockReturnValue({
                  data: { id: "proj-1" },
                  error: null,
                }),
              }),
            }),
          }),
        };
      }
      if (table === "audits") {
        return {
          select: vi.fn().mockReturnValue({
            eq: vi.fn().mockReturnValue({
              then: (r: any) =>
                r({ data: [{ id: "audit-1" }], error: null }),
            }),
          }),
        };
      }
      if (table === "findings") {
        return {
          select: vi.fn().mockReturnValue({
            in: vi.fn().mockReturnValue({
              order: vi.fn().mockReturnValue({
                eq: vi.fn().mockReturnValue({
                  eq: vi.fn().mockReturnValue({
                    then: (r: any) =>
                      r({
                        data: [
                          { id: "f-1", severity: "major", title: "Issue" },
                        ],
                        error: null,
                      }),
                  }),
                }),
                then: (r: any) =>
                  r({
                    data: [{ id: "f-1", severity: "major", title: "Issue" }],
                    error: null,
                  }),
              }),
            }),
          }),
        };
      }
      return {};
    });

    const req = makeRequest(
      "http://localhost:3000/api/v1/findings?projectId=proj-1"
    );
    const res = await GET(req);
    const json = await res.json();

    expect(res.status).toBe(200);
    expect(json.findings).toBeDefined();
    expect(json.count).toBeDefined();
  });

  it("returns findings filtered by auditId", async () => {
    mockAuthWithSupabase((table) => {
      if (table === "audits") {
        return {
          select: vi.fn().mockReturnValue({
            eq: vi.fn().mockReturnValue({
              single: vi.fn().mockReturnValue({
                data: { id: "audit-1", project_id: "proj-1" },
                error: null,
              }),
            }),
          }),
        };
      }
      if (table === "projects") {
        return {
          select: vi.fn().mockReturnValue({
            eq: vi.fn().mockReturnValue({
              eq: vi.fn().mockReturnValue({
                single: vi.fn().mockReturnValue({
                  data: { id: "proj-1" },
                  error: null,
                }),
              }),
            }),
          }),
        };
      }
      if (table === "findings") {
        return {
          select: vi.fn().mockReturnValue({
            eq: vi.fn().mockReturnValue({
              order: vi.fn().mockReturnValue({
                eq: vi.fn().mockReturnValue({
                  eq: vi.fn().mockReturnValue({
                    then: (r: any) =>
                      r({
                        data: [
                          { id: "f-1", severity: "critical", title: "Critical issue" },
                          { id: "f-2", severity: "minor", title: "Minor issue" },
                        ],
                        error: null,
                      }),
                  }),
                }),
                then: (r: any) =>
                  r({
                    data: [
                      { id: "f-1", severity: "critical", title: "Critical issue" },
                      { id: "f-2", severity: "minor", title: "Minor issue" },
                    ],
                    error: null,
                  }),
              }),
            }),
          }),
        };
      }
      return {};
    });

    const req = makeRequest(
      "http://localhost:3000/api/v1/findings?auditId=audit-1"
    );
    const res = await GET(req);
    const json = await res.json();

    expect(res.status).toBe(200);
    expect(json.findings).toHaveLength(2);
    expect(json.count).toBe(2);
  });

  it("returns 400 when neither projectId nor auditId given", async () => {
    mockAuthWithSupabase(() => ({}));

    const req = makeRequest("http://localhost:3000/api/v1/findings");
    const res = await GET(req);
    const json = await res.json();

    expect(res.status).toBe(400);
    expect(json.error).toContain("required");
  });

  it("returns 401 for invalid auth", async () => {
    const { ApiAuthError: MockError } = await import("@/lib/auth/api-key");
    vi.mocked(validateApiKey).mockRejectedValue(
      new MockError("Invalid API token", 401)
    );

    const req = makeRequest(
      "http://localhost:3000/api/v1/findings?projectId=proj-1"
    );
    const res = await GET(req);

    expect(res.status).toBe(401);
  });

  it("returns 404 for nonexistent project", async () => {
    mockAuthWithSupabase((table) => {
      if (table === "projects") {
        return {
          select: vi.fn().mockReturnValue({
            eq: vi.fn().mockReturnValue({
              eq: vi.fn().mockReturnValue({
                single: vi.fn().mockReturnValue({
                  data: null,
                  error: { message: "Not found" },
                }),
              }),
            }),
          }),
        };
      }
      return {};
    });

    const req = makeRequest(
      "http://localhost:3000/api/v1/findings?projectId=nonexistent"
    );
    const res = await GET(req);

    expect(res.status).toBe(404);
  });
});
