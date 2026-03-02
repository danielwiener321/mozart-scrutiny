import { describe, it, expect, vi, beforeEach } from "vitest";
import { runFullPipeline } from "@/lib/services/pipeline-service";
import { createMockSupabase } from "../setup";

// ── Mock child services ────────────────────────────────────────────────
vi.mock("@/lib/services/crawl-service", () => ({
  crawlSite: vi.fn().mockResolvedValue({
    crawlJobId: "crawl-1",
    pagesProcessed: 5,
    totalPagesFound: 5,
  }),
}));

vi.mock("@/lib/services/project-service", () => ({
  extractFeatures: vi.fn().mockResolvedValue({
    featuresExtracted: 3,
    features: [
      { name: "Login", type: "form" },
      { name: "Nav", type: "navigation" },
      { name: "CTA", type: "cta" },
    ],
  }),
  generateJourneys: vi.fn().mockResolvedValue({
    journeysGenerated: 2,
    journeys: [
      { id: "j-1", name: "Login flow", stepCount: 3 },
      { id: "j-2", name: "Browse flow", stepCount: 2 },
    ],
  }),
}));

vi.mock("@/lib/services/audit-service", () => ({
  runAudit: vi.fn().mockResolvedValue({
    auditId: "audit-1",
    score: 78,
    findingsCount: 4,
    summary: "Audit completed.",
  }),
}));

describe("pipeline-service", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  function makeFixtures() {
    return {
      projects: [
        {
          id: "proj-1",
          user_id: "user-1",
          name: "example.com",
          url: "https://example.com",
        },
      ],
      findings: [
        { id: "f-1", audit_id: "audit-1", severity: "major", category: "ux", title: "Issue 1", created_at: "2024-01-01" },
        { id: "f-2", audit_id: "audit-1", severity: "minor", category: "accessibility", title: "Issue 2", created_at: "2024-01-01" },
      ],
    };
  }

  it("runs end-to-end pipeline and returns results", async () => {
    const fixtures = makeFixtures();
    const supabase = createMockSupabase(fixtures);

    const result = await runFullPipeline({
      url: "https://example.com",
      supabase,
      provider: "openai",
      apiKey: "test-key",
      userId: "user-1",
    });

    expect(result.projectId).toBe("proj-1");
    expect(result.auditId).toBe("audit-1");
    expect(result.score).toBe(78);
    expect(result.findings).toHaveLength(2);
  });

  it("finds existing project by domain match", async () => {
    const { crawlSite } = await import("@/lib/services/crawl-service");
    const fixtures = makeFixtures();
    const supabase = createMockSupabase(fixtures);

    await runFullPipeline({
      url: "https://example.com/page",
      supabase,
      provider: "openai",
      apiKey: "test-key",
      userId: "user-1",
    });

    // crawlSite should be called with the existing project ID
    expect(crawlSite).toHaveBeenCalledWith(
      expect.objectContaining({ projectId: "proj-1" })
    );
  });

  it("creates new project when domain not found", async () => {
    const supabase = createMockSupabase({
      projects: [],
      findings: [],
    });

    const result = await runFullPipeline({
      url: "https://newsite.com",
      supabase,
      provider: "openai",
      apiKey: "test-key",
      userId: "user-1",
    });

    // A new project should have been created
    expect(result.projectId).toBeDefined();
  });

  it("fires onProgress for each stage", async () => {
    const fixtures = makeFixtures();
    const supabase = createMockSupabase(fixtures);
    const stages: string[] = [];

    await runFullPipeline({
      url: "https://example.com",
      supabase,
      provider: "openai",
      apiKey: "test-key",
      userId: "user-1",
      onProgress: (stage) => {
        stages.push(stage);
      },
    });

    expect(stages).toContain("setup");
    expect(stages).toContain("crawling");
    expect(stages).toContain("analyzing");
    expect(stages).toContain("journeys");
    expect(stages).toContain("auditing");
    expect(stages).toContain("complete");
  });

  it("throws on invalid URL", async () => {
    const supabase = createMockSupabase({ projects: [] });

    await expect(
      runFullPipeline({
        url: "not-a-url",
        supabase,
        provider: "openai",
        apiKey: "key",
        userId: "user-1",
      })
    ).rejects.toThrow("Invalid URL");
  });

  it("handles crawl failure gracefully", async () => {
    const { crawlSite } = await import("@/lib/services/crawl-service");
    vi.mocked(crawlSite).mockRejectedValueOnce(new Error("Crawl timed out"));

    const fixtures = makeFixtures();
    const supabase = createMockSupabase(fixtures);

    await expect(
      runFullPipeline({
        url: "https://example.com",
        supabase,
        provider: "openai",
        apiKey: "key",
        userId: "user-1",
      })
    ).rejects.toThrow("Crawl timed out");
  });
});
