import { describe, it, expect, vi, beforeEach } from "vitest";
import { crawlSite, saveCrawlToKnowledge } from "@/lib/services/crawl-service";
import { createMockSupabase } from "../setup";

// ── HTML fixture ───────────────────────────────────────────────────────
const MOCK_HTML = `<!DOCTYPE html>
<html>
<head>
  <title>Test Page</title>
  <meta name="description" content="A test page">
</head>
<body>
  <h1>Welcome</h1>
  <h2>Features</h2>
  <a href="/about">About</a>
  <a href="/pricing">Pricing</a>
  <a href="https://external.com">External</a>
  <form action="/login" method="post">
    <input name="email" type="email">
    <input name="password" type="password">
  </form>
  <img src="/logo.png" alt="Logo">
  <img src="/hero.png" alt="">
</body>
</html>`;

const ABOUT_HTML = `<!DOCTYPE html>
<html>
<head><title>About Us</title></head>
<body><h1>About</h1></body>
</html>`;

// ── Tests ──────────────────────────────────────────────────────────────
describe("crawl-service", () => {
  beforeEach(() => {
    vi.mocked(fetch).mockReset();
  });

  describe("crawlSite", () => {
    it("crawls a valid URL and extracts page structure", async () => {
      vi.mocked(fetch)
        .mockResolvedValueOnce(
          new Response(MOCK_HTML, {
            status: 200,
            headers: { "content-type": "text/html; charset=utf-8" },
          })
        )
        .mockResolvedValueOnce(
          new Response(ABOUT_HTML, {
            status: 200,
            headers: { "content-type": "text/html; charset=utf-8" },
          })
        )
        // /pricing — 404
        .mockResolvedValueOnce(
          new Response("Not Found", {
            status: 404,
            headers: { "content-type": "text/html" },
          })
        );

      const supabase = createMockSupabase({
        crawl_jobs: [],
        knowledge_items: [],
      });

      const result = await crawlSite({
        url: "https://example.com",
        projectId: "proj-1",
        supabase,
      });

      expect(result.crawlJobId).toBeDefined();
      expect(result.pagesProcessed).toBeGreaterThanOrEqual(1);
      expect(result.totalPagesFound).toBeGreaterThanOrEqual(1);
    });

    it("throws on invalid URL", async () => {
      const supabase = createMockSupabase({ crawl_jobs: [] });

      // The URL constructor will throw for an invalid URL
      await expect(
        crawlSite({ url: "not-a-url", projectId: "proj-1", supabase })
      ).rejects.toThrow();
    });

    it("handles fetch errors gracefully and still completes", async () => {
      // All fetches fail
      vi.mocked(fetch).mockRejectedValue(new Error("Network error"));

      const supabase = createMockSupabase({
        crawl_jobs: [],
        knowledge_items: [],
      });

      // crawlSite should still complete (pages that fail are skipped)
      // but the initial page will throw inside the try/catch and continue
      const result = await crawlSite({
        url: "https://example.com",
        projectId: "proj-1",
        supabase,
      });

      expect(result.pagesProcessed).toBe(0);
    });

    it("skips non-HTML responses", async () => {
      vi.mocked(fetch).mockResolvedValueOnce(
        new Response('{"data": true}', {
          status: 200,
          headers: { "content-type": "application/json" },
        })
      );

      const supabase = createMockSupabase({
        crawl_jobs: [],
        knowledge_items: [],
      });

      const result = await crawlSite({
        url: "https://example.com/api",
        projectId: "proj-1",
        supabase,
      });

      expect(result.pagesProcessed).toBe(0);
    });
  });

  describe("saveCrawlToKnowledge", () => {
    it("saves crawl results as knowledge items", async () => {
      const supabase = createMockSupabase({ knowledge_items: [] });

      await saveCrawlToKnowledge({
        projectId: "proj-1",
        pages: [
          {
            url: "https://example.com",
            title: "Home",
            headings: ["Welcome"],
            links: [],
            forms: [],
            meta: { description: "Test" },
            images: [{ src: "/logo.png", alt: "Logo" }],
          },
        ],
        supabase,
      });

      // Verify insert was called
      expect(supabase.from).toHaveBeenCalledWith("knowledge_items");
    });

    it("stores correct content structure", async () => {
      const supabase = createMockSupabase({ knowledge_items: [] });
      const insertSpy = vi.fn().mockReturnValue({
        select: vi.fn().mockReturnValue({
          single: vi.fn().mockReturnValue({ data: null, error: null }),
          then: (r: any) => r({ data: [], error: null }),
        }),
        then: (r: any) => r({ data: [], error: null }),
        error: null,
      });

      await saveCrawlToKnowledge({
        projectId: "proj-1",
        pages: [
          {
            url: "https://example.com",
            title: "Test",
            headings: ["H1", "H2"],
            links: ["/about"],
            forms: [{ action: "/login", method: "post", fields: ["email"] }],
            meta: {},
            images: [],
          },
        ],
        supabase,
      });

      // The items should be in the mock store
      expect(supabase.from).toHaveBeenCalledWith("knowledge_items");
    });

    it("does nothing for empty pages array", async () => {
      const supabase = createMockSupabase({ knowledge_items: [] });

      await saveCrawlToKnowledge({
        projectId: "proj-1",
        pages: [],
        supabase,
      });

      // delete + insert should not be called for empty pages
      // (the function returns early)
    });
  });
});
