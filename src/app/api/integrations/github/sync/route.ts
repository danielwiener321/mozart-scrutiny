import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

const GITHUB_API = "https://api.github.com";

async function ghFetch(url: string, token: string) {
  const res = await fetch(url, {
    headers: {
      Authorization: `Bearer ${token}`,
      Accept: "application/vnd.github.v3+json",
    },
  });
  if (!res.ok) return null;
  return res.json();
}

export async function POST(request: NextRequest) {
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { projectId, repo } = await request.json();

  if (!projectId || !repo) {
    return NextResponse.json(
      { error: "projectId and repo (owner/name) are required" },
      { status: 400 }
    );
  }

  // Verify project ownership
  const { data: project } = await supabase
    .from("projects")
    .select("id")
    .eq("id", projectId)
    .eq("user_id", user.id)
    .single();

  if (!project) {
    return NextResponse.json({ error: "Project not found" }, { status: 404 });
  }

  // Get integration token
  const { data: integration } = await supabase
    .from("integrations")
    .select("access_token_encrypted, config")
    .eq("project_id", projectId)
    .eq("provider", "github")
    .single();

  if (!integration?.access_token_encrypted) {
    return NextResponse.json(
      { error: "GitHub not connected for this project" },
      { status: 400 }
    );
  }

  const token = integration.access_token_encrypted;
  const knowledgeItems: Array<{
    project_id: string;
    source: "github";
    type: "documentation" | "pr" | "other";
    title: string;
    content: string;
    url?: string;
    metadata: Record<string, unknown>;
  }> = [];

  try {
    // 1. Fetch README
    const readme = await ghFetch(
      `${GITHUB_API}/repos/${repo}/readme`,
      token
    );
    if (readme?.content) {
      const content = Buffer.from(readme.content, "base64").toString("utf-8");
      knowledgeItems.push({
        project_id: projectId,
        source: "github",
        type: "documentation",
        title: `README - ${repo}`,
        content: content.slice(0, 50000),
        url: readme.html_url,
        metadata: { github_repo: repo, file_path: "README.md" },
      });
    }

    // 2. Fetch docs/ and .md files from repo tree
    const tree = await ghFetch(
      `${GITHUB_API}/repos/${repo}/git/trees/HEAD?recursive=1`,
      token
    );
    if (tree?.tree) {
      const mdFiles = (
        tree.tree as Array<{ path: string; type: string; sha: string }>
      ).filter(
        (f) =>
          f.type === "blob" &&
          (f.path.endsWith(".md") || f.path.endsWith(".mdx")) &&
          f.path.toLowerCase() !== "readme.md"
      );

      // Fetch up to 15 doc files
      const docsToFetch = mdFiles.slice(0, 15);
      for (const doc of docsToFetch) {
        const blob = await ghFetch(
          `${GITHUB_API}/repos/${repo}/git/blobs/${doc.sha}`,
          token
        );
        if (blob?.content) {
          const content = Buffer.from(blob.content, "base64").toString("utf-8");
          knowledgeItems.push({
            project_id: projectId,
            source: "github",
            type: "documentation",
            title: doc.path,
            content: content.slice(0, 50000),
            url: `https://github.com/${repo}/blob/HEAD/${doc.path}`,
            metadata: { github_repo: repo, file_path: doc.path },
          });
        }
      }

      // 3. Store folder structure
      const structure = (
        tree.tree as Array<{ path: string; type: string }>
      )
        .filter((f) => f.type === "tree" || f.type === "blob")
        .map((f) => `${f.type === "tree" ? "📁" : "📄"} ${f.path}`)
        .slice(0, 500)
        .join("\n");

      knowledgeItems.push({
        project_id: projectId,
        source: "github",
        type: "other",
        title: `Repository Structure - ${repo}`,
        content: structure,
        url: `https://github.com/${repo}`,
        metadata: {
          github_repo: repo,
          total_files: tree.tree.length,
        },
      });
    }

    // 4. Fetch recent PRs (last 20)
    const prs = await ghFetch(
      `${GITHUB_API}/repos/${repo}/pulls?state=all&sort=updated&direction=desc&per_page=20`,
      token
    );
    if (Array.isArray(prs)) {
      for (const pr of prs) {
        knowledgeItems.push({
          project_id: projectId,
          source: "github",
          type: "pr",
          title: `PR #${pr.number}: ${pr.title}`,
          content: pr.body || "No description",
          url: pr.html_url,
          metadata: {
            github_repo: repo,
            pr_number: pr.number,
            state: pr.state,
            author: pr.user?.login,
            merged: pr.merged_at != null,
            created_at: pr.created_at,
          },
        });
      }
    }

    // Clear existing github knowledge for this project and re-insert
    await supabase
      .from("knowledge_items")
      .delete()
      .eq("project_id", projectId)
      .eq("source", "github");

    if (knowledgeItems.length > 0) {
      await supabase.from("knowledge_items").insert(knowledgeItems);
    }

    // Update integration config with last sync time
    await supabase
      .from("integrations")
      .update({
        config: {
          ...(integration.config as Record<string, unknown>),
          last_sync_at: new Date().toISOString(),
          synced_repo: repo,
          items_synced: knowledgeItems.length,
        },
      })
      .eq("project_id", projectId)
      .eq("provider", "github");

    return NextResponse.json({
      success: true,
      items: knowledgeItems.length,
      breakdown: {
        docs: knowledgeItems.filter((i) => i.type === "documentation").length,
        prs: knowledgeItems.filter((i) => i.type === "pr").length,
        other: knowledgeItems.filter((i) => i.type === "other").length,
      },
    });
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error ? err.message : "Failed to sync GitHub data",
      },
      { status: 500 }
    );
  }
}
