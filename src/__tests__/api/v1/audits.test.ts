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

// ── Mock pipeline/audit services ──────────────────────────────────────
vi.mock("@/lib/services/pipeline-service", () => ({
  runFullPipeline: vi.fn().mockResolvedValue({
    projectId: "proj-1",
    auditId: "audit-1",
    findings: [
      { id: "f-1", severity: "major", category: "ux", title: "Issue 1" },
    ],
    score: 85,
  }),
}));

vi.mock("@/lib/services/audit-service", () => ({
  runAudit: vi.fn().mockResolvedValue({
    auditId: "audit-1",
    score: 90,
    findingsCount: 1,
    summary: "Audit completed.",
  }),
}));

import { validateApiKey, ApiAuthError } from "@/lib/auth/api-key";
import { POST } from "@/app/api/v1/audits/route";
import { GET } from "@/app/api/v1/audits/[id]/route";
import { NextRequest } from "next/server";

function makeRequest(
  method: string,
  url: string = "http://localhost:3000/api/v1/audits",
  body?: any
) {
  const init: RequestInit = { method };
  if (body) {
    init.body = JSON.stringify(body);
    init.headers = { "content-type": "application/json" };
  }
  return new NextRequest(url, init);
}

function mockAuth(overrides?: Partial<ReturnType<typeof makeMockSupabase>>) {
  const supabase = { ...makeMockSupabase(), ...overrides };
  vi.mocked(validateApiKey).mockResolvedValue({
    userId: "user-1",
    supabase: supabase as any,
  });
  return supabase;
}

function makeMockSupabase() {
  return {
    from: vi.fn((table: string) => {
      if (table === "llm_keys") {
        return {
          select: vi.fn().mockReturnValue({
            eq: vi.fn().mockReturnValue({
              or: vi.fn().mockReturnValue({
                limit: vi.fn().mockReturnValue({
                  then: (r: any) =>
                    r({
                      data: [
                        { provider: "openai", api_key_encrypted: "sk-test", is_valid: true },
                      ],
                      error: null,
                    }),
                }),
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
      if (table === "audits") {
        return {
          select: vi.fn().mockReturnValue({
            eq: vi.fn().mockReturnValue({
              single: vi.fn().mockReturnValue({
                data: {
                  id: "audit-1",
                  project_id: "proj-1",
                  status: "completed",
                  score: 85,
                  summary: "Done",
                  config: {},
                  started_at: "2024-01-01",
                  completed_at: "2024-01-01",
                  created_at: "2024-01-01",
                },
                error: null,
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
      return {
        select: vi.fn().mockReturnValue({
          eq: vi.fn().mockReturnValue({
            single: vi.fn().mockReturnValue({ data: null, error: null }),
          }),
        }),
      };
    }),
  };
}

describe("POST /api/v1/audits", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("starts full pipeline when url is provided", async () => {
    mockAuth();

    const req = makeRequest("POST", undefined, { url: "https://example.com" });
    const res = await POST(req);
    const json = await res.json();

    expect(res.status).toBe(201);
    expect(json.auditId).toBe("audit-1");
    expect(json.projectId).toBe("proj-1");
    expect(json.score).toBe(85);
    expect(json.findings).toHaveLength(1);
  });

  it("returns 401 for invalid auth", async () => {
    const { ApiAuthError: MockError } = await import("@/lib/auth/api-key");
    vi.mocked(validateApiKey).mockRejectedValue(
      new MockError("Invalid API token", 401)
    );

    const req = makeRequest("POST", undefined, { url: "https://example.com" });
    const res = await POST(req);

    expect(res.status).toBe(401);
  });

  it("returns 400 when neither url nor projectId given", async () => {
    mockAuth();

    const req = makeRequest("POST", undefined, {});
    const res = await POST(req);
    const json = await res.json();

    expect(res.status).toBe(400);
    expect(json.error).toContain("required");
  });

  it("returns 400 when no LLM key configured", async () => {
    vi.mocked(validateApiKey).mockResolvedValue({
      userId: "user-1",
      supabase: {
        from: vi.fn((table: string) => {
          if (table === "llm_keys") {
            return {
              select: vi.fn().mockReturnValue({
                eq: vi.fn().mockReturnValue({
                  or: vi.fn().mockReturnValue({
                    limit: vi.fn().mockReturnValue({
                      then: (r: any) => r({ data: [], error: null }),
                    }),
                  }),
                }),
              }),
            };
          }
          return { select: vi.fn().mockReturnValue({ eq: vi.fn() }) };
        }),
      } as any,
    });

    const req = makeRequest("POST", undefined, { url: "https://example.com" });
    const res = await POST(req);
    const json = await res.json();

    expect(res.status).toBe(400);
    expect(json.error).toContain("No LLM API key");
  });
});

describe("GET /api/v1/audits/:id", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("returns audit details with findings", async () => {
    const supabase = makeMockSupabase();
    vi.mocked(validateApiKey).mockResolvedValue({
      userId: "user-1",
      supabase: supabase as any,
    });

    const req = makeRequest(
      "GET",
      "http://localhost:3000/api/v1/audits/audit-1"
    );
    const res = await GET(req, { params: Promise.resolve({ id: "audit-1" }) });
    const json = await res.json();

    expect(res.status).toBe(200);
    expect(json.audit.id).toBe("audit-1");
    expect(json.audit.score).toBe(85);
    expect(json.findings).toBeDefined();
  });

  it("returns 401 for invalid auth", async () => {
    const { ApiAuthError: MockError } = await import("@/lib/auth/api-key");
    vi.mocked(validateApiKey).mockRejectedValue(
      new MockError("Invalid API token", 401)
    );

    const req = makeRequest(
      "GET",
      "http://localhost:3000/api/v1/audits/audit-1"
    );
    const res = await GET(req, { params: Promise.resolve({ id: "audit-1" }) });

    expect(res.status).toBe(401);
  });

  it("returns 404 for nonexistent audit", async () => {
    vi.mocked(validateApiKey).mockResolvedValue({
      userId: "user-1",
      supabase: {
        from: vi.fn().mockReturnValue({
          select: vi.fn().mockReturnValue({
            eq: vi.fn().mockReturnValue({
              single: vi.fn().mockReturnValue({
                data: null,
                error: { message: "Not found" },
              }),
            }),
          }),
        }),
      } as any,
    });

    const req = makeRequest(
      "GET",
      "http://localhost:3000/api/v1/audits/nonexistent"
    );
    const res = await GET(req, {
      params: Promise.resolve({ id: "nonexistent" }),
    });

    expect(res.status).toBe(404);
  });
});
