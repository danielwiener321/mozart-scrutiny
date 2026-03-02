import { describe, it, expect, vi, beforeEach } from "vitest";

// ── Mock validateApiKey ────────────────────────────────────────────────
const mockFrom = vi.fn();
const mockSupabase = { from: mockFrom };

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

// Import after mock setup
import { validateApiKey, ApiAuthError } from "@/lib/auth/api-key";
import { GET, POST } from "@/app/api/v1/projects/route";
import { NextRequest } from "next/server";

function makeRequest(
  method: string,
  url: string = "http://localhost:3000/api/v1/projects",
  body?: any,
  headers?: Record<string, string>
) {
  const init: RequestInit = { method, headers: headers || {} };
  if (body) {
    init.body = JSON.stringify(body);
    (init.headers as Record<string, string>)["content-type"] = "application/json";
  }
  return new NextRequest(url, init);
}

describe("GET /api/v1/projects", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("returns project list for authenticated user", async () => {
    vi.mocked(validateApiKey).mockResolvedValue({
      userId: "user-1",
      supabase: {
        from: vi.fn().mockReturnValue({
          select: vi.fn().mockReturnValue({
            eq: vi.fn().mockReturnValue({
              order: vi.fn().mockReturnValue({
                then: (r: any) =>
                  r({
                    data: [
                      { id: "p-1", name: "Project 1", url: "https://example.com" },
                    ],
                    error: null,
                  }),
              }),
            }),
          }),
        }),
      } as any,
    });

    const req = makeRequest("GET");
    const res = await GET(req);
    const json = await res.json();

    expect(res.status).toBe(200);
    expect(json.projects).toHaveLength(1);
    expect(json.projects[0].name).toBe("Project 1");
  });

  it("returns 401 for invalid auth", async () => {
    const { ApiAuthError: MockApiAuthError } = await import("@/lib/auth/api-key");
    vi.mocked(validateApiKey).mockRejectedValue(
      new MockApiAuthError("Invalid API token", 401)
    );

    const req = makeRequest("GET");
    const res = await GET(req);
    const json = await res.json();

    expect(res.status).toBe(401);
    expect(json.error).toContain("Invalid");
  });
});

describe("POST /api/v1/projects", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("creates a project and returns 201", async () => {
    vi.mocked(validateApiKey).mockResolvedValue({
      userId: "user-1",
      supabase: {
        from: vi.fn().mockReturnValue({
          insert: vi.fn().mockReturnValue({
            select: vi.fn().mockReturnValue({
              single: vi.fn().mockReturnValue({
                data: { id: "p-new", name: "New Project", url: null, description: null, created_at: "2024-01-01" },
                error: null,
              }),
            }),
          }),
        }),
      } as any,
    });

    const req = makeRequest("POST", undefined, { name: "New Project" });
    const res = await POST(req);
    const json = await res.json();

    expect(res.status).toBe(201);
    expect(json.project.name).toBe("New Project");
  });

  it("returns 400 when name is missing", async () => {
    vi.mocked(validateApiKey).mockResolvedValue({
      userId: "user-1",
      supabase: mockSupabase as any,
    });

    const req = makeRequest("POST", undefined, {});
    const res = await POST(req);
    const json = await res.json();

    expect(res.status).toBe(400);
    expect(json.error).toContain("name is required");
  });

  it("returns 401 for invalid auth", async () => {
    const { ApiAuthError: MockApiAuthError } = await import("@/lib/auth/api-key");
    vi.mocked(validateApiKey).mockRejectedValue(
      new MockApiAuthError("Missing or invalid Authorization header", 401)
    );

    const req = makeRequest("POST", undefined, { name: "Test" });
    const res = await POST(req);

    expect(res.status).toBe(401);
  });
});
