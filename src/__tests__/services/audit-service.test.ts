import { describe, it, expect, vi, beforeEach } from "vitest";
import { runAudit } from "@/lib/services/audit-service";
import { createMockSupabase } from "../setup";

// ── Mock LLM calls ────────────────────────────────────────────────────
vi.mock("@/lib/llm/index", () => ({
  callLLM: vi.fn().mockResolvedValue(
    JSON.stringify([
      {
        severity: "major",
        category: "ux",
        title: "Missing form validation feedback",
        description: "The login form has no visible error states",
        suggested_fix: "Add inline validation messages",
        heuristic: "Help Users Recognize, Diagnose, and Recover from Errors",
      },
    ])
  ),
  createLLMProvider: vi.fn(),
}));

// ── Fixtures ───────────────────────────────────────────────────────────
function makeFixtures() {
  return {
    projects: [
      {
        id: "proj-1",
        url: "https://example.com",
        name: "Example",
        product_summary: "A test app",
        user_id: "user-1",
      },
    ],
    knowledge_items: [
      {
        id: "ki-1",
        project_id: "proj-1",
        title: "Home",
        content: JSON.stringify({
          headings: ["Welcome"],
          forms: [{ action: "/login", method: "post", fields: ["email", "password"] }],
          meta: { description: "Test page" },
          images: [{ src: "/logo.png", alt: "Logo" }],
        }),
        type: "page",
        source: "crawl",
        url: "https://example.com",
        metadata: {},
        created_at: "2024-01-01T00:00:00Z",
      },
    ],
    journeys: [
      {
        id: "j-1",
        project_id: "proj-1",
        name: "Login flow",
        persona: "Returning user",
        priority: "critical",
        created_at: "2024-01-01T00:00:00Z",
      },
    ],
    journey_steps: [
      {
        id: "js-1",
        journey_id: "j-1",
        step_order: 1,
        action: "Navigate to the homepage at https://example.com",
        expected_outcome: "Homepage loads with login form",
      },
      {
        id: "js-2",
        journey_id: "j-1",
        step_order: 2,
        action: "Fill in email and password fields",
        expected_outcome: "Fields accept input",
      },
    ],
    audits: [],
    findings: [],
  };
}

describe("audit-service", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("creates audit record and returns results", async () => {
    const fixtures = makeFixtures();
    const supabase = createMockSupabase(fixtures);

    const result = await runAudit({
      projectId: "proj-1",
      provider: "openai",
      apiKey: "test-key",
      supabase,
    });

    expect(result.auditId).toBeDefined();
    expect(typeof result.score).toBe("number");
    expect(result.score).toBeGreaterThanOrEqual(5);
    expect(result.score).toBeLessThanOrEqual(100);
    expect(typeof result.findingsCount).toBe("number");
    expect(result.summary).toContain("Audit completed");
  });

  it("calls LLM for each journey step", async () => {
    const { callLLM } = await import("@/lib/llm/index");
    const fixtures = makeFixtures();
    const supabase = createMockSupabase(fixtures);

    await runAudit({
      projectId: "proj-1",
      provider: "openai",
      apiKey: "test-key",
      supabase,
    });

    // Should be called once per step (2 steps in fixture)
    expect(callLLM).toHaveBeenCalledTimes(2);
  });

  it("fires onProgress callback at each stage", async () => {
    const fixtures = makeFixtures();
    const supabase = createMockSupabase(fixtures);
    const progressEvents: Array<{ event: string; data: any }> = [];

    await runAudit({
      projectId: "proj-1",
      provider: "openai",
      apiKey: "test-key",
      supabase,
      onProgress: (event, data) => {
        progressEvents.push({ event, data });
      },
    });

    const phases = progressEvents.map((e) => e.data.phase).filter(Boolean);
    expect(phases).toContain("init");
    expect(phases).toContain("journeys");
    expect(phases).toContain("step");
    expect(phases).toContain("summary");
  });

  it("handles LLM errors gracefully (returns empty findings)", async () => {
    const { callLLM } = await import("@/lib/llm/index");
    vi.mocked(callLLM).mockResolvedValue("INVALID JSON — not a json array");

    const fixtures = makeFixtures();
    const supabase = createMockSupabase(fixtures);

    const result = await runAudit({
      projectId: "proj-1",
      provider: "openai",
      apiKey: "test-key",
      supabase,
    });

    // No valid findings parsed, so count should be 0
    expect(result.findingsCount).toBe(0);
    expect(result.score).toBe(100);
  });

  it("throws when project not found", async () => {
    const supabase = createMockSupabase({ projects: [] });

    await expect(
      runAudit({
        projectId: "nonexistent",
        provider: "openai",
        apiKey: "key",
        supabase,
      })
    ).rejects.toThrow("Project not found");
  });

  it("throws when no knowledge items exist", async () => {
    const supabase = createMockSupabase({
      projects: [{ id: "proj-1", url: "https://example.com", name: "Test", product_summary: null }],
      knowledge_items: [],
    });

    await expect(
      runAudit({
        projectId: "proj-1",
        provider: "openai",
        apiKey: "key",
        supabase,
      })
    ).rejects.toThrow("No knowledge data found");
  });

  it("throws when no journeys exist", async () => {
    const supabase = createMockSupabase({
      projects: [{ id: "proj-1", url: "https://example.com", name: "Test", product_summary: null }],
      knowledge_items: [
        { id: "ki-1", project_id: "proj-1", title: "Page", content: "{}", type: "page", source: "crawl", url: "https://example.com", metadata: {}, created_at: "2024-01-01T00:00:00Z" },
      ],
      journeys: [],
    });

    await expect(
      runAudit({
        projectId: "proj-1",
        provider: "openai",
        apiKey: "key",
        supabase,
      })
    ).rejects.toThrow("No user journeys found");
  });

  it("caps at 2 journeys sorted by priority", async () => {
    const { callLLM } = await import("@/lib/llm/index");
    vi.mocked(callLLM).mockResolvedValue("[]");

    const fixtures = makeFixtures();
    // Add extra journeys
    fixtures.journeys.push(
      {
        id: "j-2",
        project_id: "proj-1",
        name: "Signup flow",
        persona: "New user",
        priority: "high",
        created_at: "2024-01-02T00:00:00Z",
      },
      {
        id: "j-3",
        project_id: "proj-1",
        name: "Browse flow",
        persona: "Visitor",
        priority: "low",
        created_at: "2024-01-03T00:00:00Z",
      }
    );
    fixtures.journey_steps.push(
      { id: "js-3", journey_id: "j-2", step_order: 1, action: "Go to signup", expected_outcome: "Signup page loads" },
      { id: "js-4", journey_id: "j-3", step_order: 1, action: "Browse products", expected_outcome: "Products page loads" }
    );

    const supabase = createMockSupabase(fixtures);

    const result = await runAudit({
      projectId: "proj-1",
      provider: "openai",
      apiKey: "key",
      supabase,
    });

    // Only 2 journeys processed (critical + high), so callLLM called for their steps
    // j-1 (critical) has 2 steps, j-2 (high) has 1 step = 3 calls
    expect(callLLM).toHaveBeenCalledTimes(3);
  });

  it("calculates score correctly based on severities", async () => {
    const { callLLM } = await import("@/lib/llm/index");
    vi.mocked(callLLM).mockResolvedValue(
      JSON.stringify([
        { severity: "critical", category: "ux", title: "Critical issue", description: "d", suggested_fix: "f", heuristic: "h" },
        { severity: "major", category: "ux", title: "Major issue", description: "d", suggested_fix: "f", heuristic: "h" },
        { severity: "minor", category: "ux", title: "Minor issue", description: "d", suggested_fix: "f", heuristic: "h" },
        { severity: "cosmetic", category: "ux", title: "Cosmetic issue", description: "d", suggested_fix: "f", heuristic: "h" },
      ])
    );

    const fixtures = makeFixtures();
    const supabase = createMockSupabase(fixtures);

    const result = await runAudit({
      projectId: "proj-1",
      provider: "openai",
      apiKey: "key",
      supabase,
    });

    // 2 steps × 4 findings each = 8 findings total
    // 2 critical = -16, 2 major = -6, 2 minor = -2, 2 cosmetic = -1 = -25
    // score = 100 - 25 = 75
    expect(result.score).toBe(75);
  });
});
