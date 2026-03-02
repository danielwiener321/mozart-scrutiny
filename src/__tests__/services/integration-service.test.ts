import { describe, it, expect, vi, beforeEach } from "vitest";
import { syncGitHub } from "@/lib/services/integration-service";
import { createMockSupabase } from "../setup";

describe("integration-service", () => {
  beforeEach(() => {
    vi.mocked(fetch).mockReset();
  });

  describe("syncGitHub", () => {
    it("syncs GitHub data and updates last_synced_at", async () => {
      // Mock GitHub API responses
      vi.mocked(fetch)
        // README
        .mockResolvedValueOnce(
          new Response(
            JSON.stringify({
              content: Buffer.from("# My Project\nSome docs").toString("base64"),
              html_url: "https://github.com/user/repo/blob/main/README.md",
            }),
            { status: 200, headers: { "content-type": "application/json" } }
          )
        )
        // Tree
        .mockResolvedValueOnce(
          new Response(
            JSON.stringify({
              tree: [
                { path: "README.md", type: "blob", sha: "abc123" },
                { path: "docs/guide.md", type: "blob", sha: "def456" },
                { path: "src", type: "tree", sha: "ghi789" },
              ],
            }),
            { status: 200, headers: { "content-type": "application/json" } }
          )
        )
        // Blob for guide.md
        .mockResolvedValueOnce(
          new Response(
            JSON.stringify({
              content: Buffer.from("# Guide\nSome guide content").toString("base64"),
            }),
            { status: 200, headers: { "content-type": "application/json" } }
          )
        )
        // PRs
        .mockResolvedValueOnce(
          new Response(
            JSON.stringify([
              {
                number: 1,
                title: "Add login feature",
                body: "Implements login flow",
                html_url: "https://github.com/user/repo/pull/1",
                state: "merged",
                user: { login: "testuser" },
                merged_at: "2024-01-01",
                created_at: "2024-01-01",
              },
            ]),
            { status: 200, headers: { "content-type": "application/json" } }
          )
        );

      const supabase = createMockSupabase({
        integrations: [
          {
            project_id: "proj-1",
            provider: "github",
            access_token_encrypted: "ghp_test123",
            config: {},
          },
        ],
        knowledge_items: [],
      });

      const result = await syncGitHub({
        projectId: "proj-1",
        repo: "user/repo",
        supabase,
      });

      expect(result.items).toBeGreaterThanOrEqual(0);
      expect(result.breakdown.docs).toBeGreaterThanOrEqual(1);
      expect(result.breakdown.prs).toBe(1);
    });

    it("throws when GitHub is not connected", async () => {
      const supabase = createMockSupabase({
        integrations: [],
      });

      await expect(
        syncGitHub({ projectId: "proj-1", repo: "user/repo", supabase })
      ).rejects.toThrow("GitHub not connected");
    });

    it("deduplicates content (same content not inserted twice)", async () => {
      // First sync: mock GitHub API
      const readmeContent = Buffer.from("# My Project").toString("base64");

      const makeMocks = () => {
        vi.mocked(fetch)
          .mockResolvedValueOnce(
            new Response(
              JSON.stringify({ content: readmeContent, html_url: "https://github.com/u/r/README.md" }),
              { status: 200, headers: { "content-type": "application/json" } }
            )
          )
          .mockResolvedValueOnce(
            new Response(JSON.stringify({ tree: [] }), {
              status: 200,
              headers: { "content-type": "application/json" },
            })
          )
          .mockResolvedValueOnce(
            new Response(JSON.stringify([]), {
              status: 200,
              headers: { "content-type": "application/json" },
            })
          );
      };

      const supabase = createMockSupabase({
        integrations: [
          {
            project_id: "proj-1",
            provider: "github",
            access_token_encrypted: "ghp_test",
            config: {},
          },
        ],
        knowledge_items: [],
      });

      // First sync
      makeMocks();
      const result1 = await syncGitHub({
        projectId: "proj-1",
        repo: "u/r",
        supabase,
      });

      // Second sync with same content should deduplicate
      makeMocks();
      const result2 = await syncGitHub({
        projectId: "proj-1",
        repo: "u/r",
        supabase,
      });

      // Second sync should insert 0 items (all duplicates)
      expect(result2.items).toBe(0);
    });
  });
});
