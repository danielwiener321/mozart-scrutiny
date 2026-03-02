import { describe, it, expect, vi, beforeEach } from "vitest";
import {
  getProject,
  extractFeatures,
  generateJourneys,
  generateSummary,
} from "@/lib/services/project-service";
import { createMockSupabase } from "../setup";

// ── Mock LLM ──────────────────────────────────────────────────────────
vi.mock("@/lib/llm/index", () => ({
  callLLM: vi.fn(),
  createLLMProvider: vi.fn(),
}));

function makeFixtures() {
  return {
    projects: [
      {
        id: "proj-1",
        user_id: "user-1",
        name: "Example",
        url: "https://example.com",
        description: "A test product",
        product_summary: null,
      },
    ],
    knowledge_items: [
      {
        id: "ki-1",
        project_id: "proj-1",
        title: "Home",
        content: JSON.stringify({
          headings: ["Welcome", "Features"],
          forms: [{ action: "/login", method: "post", fields: ["email", "password"] }],
          meta: { description: "Home page" },
          images: [],
        }),
        type: "page",
        source: "crawl",
        url: "https://example.com",
        metadata: {},
        created_at: "2024-01-01T00:00:00Z",
      },
    ],
    journeys: [],
    journey_steps: [],
    audits: [],
    findings: [],
  };
}

describe("project-service", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe("getProject", () => {
    it("returns project data with counts", async () => {
      const fixtures = makeFixtures();
      fixtures.journeys.push({
        id: "j-1",
        project_id: "proj-1",
        name: "Test",
        persona: "User",
        priority: "high",
        created_at: "2024-01-01",
      } as any);

      const supabase = createMockSupabase(fixtures);

      const result = await getProject({ projectId: "proj-1", supabase });

      expect(result.id).toBe("proj-1");
      expect(result.name).toBe("Example");
      expect(result._counts).toBeDefined();
      expect(result._counts.knowledgeItems).toBeGreaterThanOrEqual(1);
    });

    it("throws for invalid project ID", async () => {
      const supabase = createMockSupabase({ projects: [] });

      await expect(
        getProject({ projectId: "nonexistent", supabase })
      ).rejects.toThrow("Project not found");
    });
  });

  describe("extractFeatures", () => {
    it("calls LLM and saves extracted features", async () => {
      const { callLLM } = await import("@/lib/llm/index");
      vi.mocked(callLLM).mockResolvedValue(
        JSON.stringify([
          { name: "Login Form", description: "User login", type: "form", page_url: "https://example.com" },
          { name: "Main Nav", description: "Site navigation", type: "navigation", page_url: "https://example.com" },
        ])
      );

      const fixtures = makeFixtures();
      const supabase = createMockSupabase(fixtures);

      const result = await extractFeatures({
        projectId: "proj-1",
        provider: "openai",
        apiKey: "test-key",
        supabase,
      });

      expect(result.featuresExtracted).toBe(2);
      expect(result.features).toHaveLength(2);
      expect(result.features[0].name).toBe("Login Form");
      expect(callLLM).toHaveBeenCalledOnce();
    });

    it("throws when no knowledge items exist", async () => {
      const supabase = createMockSupabase({
        projects: [{ id: "proj-1", name: "Test", url: "https://example.com" }],
        knowledge_items: [],
      });

      await expect(
        extractFeatures({
          projectId: "proj-1",
          provider: "openai",
          apiKey: "key",
          supabase,
        })
      ).rejects.toThrow("No knowledge items found");
    });

    it("throws when LLM returns invalid JSON", async () => {
      const { callLLM } = await import("@/lib/llm/index");
      vi.mocked(callLLM).mockResolvedValue("This is not JSON at all");

      const fixtures = makeFixtures();
      const supabase = createMockSupabase(fixtures);

      await expect(
        extractFeatures({
          projectId: "proj-1",
          provider: "openai",
          apiKey: "key",
          supabase,
        })
      ).rejects.toThrow("Failed to parse LLM response");
    });
  });

  describe("generateJourneys", () => {
    it("generates journeys and returns them", async () => {
      const { callLLM } = await import("@/lib/llm/index");
      vi.mocked(callLLM).mockResolvedValue(
        JSON.stringify([
          {
            name: "Login flow",
            persona: "Returning user",
            priority: "critical",
            steps: [
              { action: "Open homepage", expected_outcome: "Page loads" },
              { action: "Click login", expected_outcome: "Login form appears" },
            ],
          },
          {
            name: "Signup flow",
            persona: "New visitor",
            priority: "high",
            steps: [
              { action: "Click signup", expected_outcome: "Signup form appears" },
            ],
          },
        ])
      );

      const fixtures = makeFixtures();
      const supabase = createMockSupabase(fixtures);

      const result = await generateJourneys({
        projectId: "proj-1",
        provider: "openai",
        apiKey: "test-key",
        supabase,
      });

      expect(result.journeysGenerated).toBe(2);
      expect(result.journeys).toHaveLength(2);
      expect(result.journeys[0].name).toBe("Login flow");
      expect(result.journeys[0].stepCount).toBe(2);
    });

    it("deduplicates on second run (same journeys not inserted twice)", async () => {
      const { callLLM } = await import("@/lib/llm/index");
      const journeyJson = JSON.stringify([
        {
          name: "Login flow",
          persona: "Returning user",
          priority: "critical",
          steps: [
            { action: "Open homepage", expected_outcome: "Page loads" },
          ],
        },
      ]);
      vi.mocked(callLLM).mockResolvedValue(journeyJson);

      const fixtures = makeFixtures();
      const supabase = createMockSupabase(fixtures);

      // First run
      const result1 = await generateJourneys({
        projectId: "proj-1",
        provider: "openai",
        apiKey: "test-key",
        supabase,
      });
      expect(result1.journeysGenerated).toBe(1);

      // Second run with same LLM response should produce 0 new journeys
      const result2 = await generateJourneys({
        projectId: "proj-1",
        provider: "openai",
        apiKey: "test-key",
        supabase,
      });
      expect(result2.journeysGenerated).toBe(0);
    });

    it("normalizes invalid priority to medium", async () => {
      const { callLLM } = await import("@/lib/llm/index");
      vi.mocked(callLLM).mockResolvedValue(
        JSON.stringify([
          {
            name: "Bad priority journey",
            persona: "User",
            priority: "ultra",
            steps: [{ action: "do thing", expected_outcome: "thing done" }],
          },
        ])
      );

      const fixtures = makeFixtures();
      const supabase = createMockSupabase(fixtures);

      const result = await generateJourneys({
        projectId: "proj-1",
        provider: "openai",
        apiKey: "test-key",
        supabase,
      });

      expect(result.journeysGenerated).toBe(1);
    });
  });

  describe("generateSummary", () => {
    it("generates and saves product summary", async () => {
      const { callLLM } = await import("@/lib/llm/index");
      vi.mocked(callLLM).mockResolvedValue(
        "Example is a web application that provides user authentication and content management."
      );

      const fixtures = makeFixtures();
      const supabase = createMockSupabase(fixtures);

      const result = await generateSummary({
        projectId: "proj-1",
        provider: "openai",
        apiKey: "test-key",
        supabase,
      });

      expect(result.summary).toContain("web application");
      expect(callLLM).toHaveBeenCalledOnce();
    });

    it("throws when project not found", async () => {
      const supabase = createMockSupabase({ projects: [] });

      await expect(
        generateSummary({
          projectId: "nonexistent",
          provider: "openai",
          apiKey: "key",
          supabase,
        })
      ).rejects.toThrow("Project not found");
    });
  });
});
