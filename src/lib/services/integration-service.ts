import { createHash } from "crypto";

const GITHUB_API = "https://api.github.com";
const LINEAR_API = "https://api.linear.app/graphql";

function contentHash(title: string, content: string): string {
  return createHash("sha256").update(title + content).digest("hex");
}

async function deduplicateAndInsert(
  supabase: any,
  projectId: string,
  source: string,
  items: Array<Record<string, unknown>>
): Promise<number> {
  if (items.length === 0) return 0;

  // Fetch existing knowledge items for this project+source to check hashes
  const { data: existing } = await supabase
    .from("knowledge_items")
    .select("id, title, content")
    .eq("project_id", projectId)
    .eq("source", source);

  const existingHashes = new Set<string>();
  if (existing) {
    for (const item of existing) {
      existingHashes.add(contentHash(item.title || "", item.content || ""));
    }
  }

  // Filter out items that already exist
  const newItems = items.filter((item) => {
    const hash = contentHash((item.title as string) || "", (item.content as string) || "");
    return !existingHashes.has(hash);
  });

  if (newItems.length > 0) {
    await supabase.from("knowledge_items").insert(newItems);
  }

  return newItems.length;
}

async function updateSyncTimestamp(
  supabase: any,
  projectId: string,
  provider: string
): Promise<void> {
  await supabase
    .from("integrations")
    .update({ last_synced_at: new Date().toISOString() })
    .eq("project_id", projectId)
    .eq("provider", provider);
}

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

export async function syncGitHub(params: {
  projectId: string;
  repo: string;
  supabase: any;
}): Promise<{ items: number; breakdown: { docs: number; prs: number; other: number } }> {
  const { projectId, repo, supabase } = params;

  const { data: integration } = await supabase
    .from("integrations")
    .select("access_token_encrypted, config")
    .eq("project_id", projectId)
    .eq("provider", "github")
    .single();

  if (!integration?.access_token_encrypted) {
    throw new Error("GitHub not connected for this project");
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

  // Fetch README
  const readme = await ghFetch(`${GITHUB_API}/repos/${repo}/readme`, token);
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

  // Fetch docs and .md files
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

    // Store folder structure
    const structure = (
      tree.tree as Array<{ path: string; type: string }>
    )
      .filter((f) => f.type === "tree" || f.type === "blob")
      .map((f) => `${f.type === "tree" ? "\u{1F4C1}" : "\u{1F4C4}"} ${f.path}`)
      .slice(0, 500)
      .join("\n");

    knowledgeItems.push({
      project_id: projectId,
      source: "github",
      type: "other",
      title: `Repository Structure - ${repo}`,
      content: structure,
      url: `https://github.com/${repo}`,
      metadata: { github_repo: repo, total_files: tree.tree.length },
    });
  }

  // Fetch recent PRs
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

  // Deduplicate: only insert items with new content hashes
  const inserted = await deduplicateAndInsert(supabase, projectId, "github", knowledgeItems);

  await updateSyncTimestamp(supabase, projectId, "github");
  await supabase
    .from("integrations")
    .update({
      config: {
        ...(integration.config as Record<string, unknown>),
        last_sync_at: new Date().toISOString(),
        synced_repo: repo,
        items_synced: inserted,
      },
    })
    .eq("project_id", projectId)
    .eq("provider", "github");

  return {
    items: inserted,
    breakdown: {
      docs: knowledgeItems.filter((i) => i.type === "documentation").length,
      prs: knowledgeItems.filter((i) => i.type === "pr").length,
      other: knowledgeItems.filter((i) => i.type === "other").length,
    },
  };
}

export async function syncLinear(params: {
  projectId: string;
  teamId?: string;
  supabase: any;
}): Promise<{ items: number; breakdown: { issues: number; cycles: number; roadmaps: number } }> {
  const { projectId, teamId, supabase } = params;

  const { data: integration } = await supabase
    .from("integrations")
    .select("access_token_encrypted, config")
    .eq("project_id", projectId)
    .eq("provider", "linear")
    .single();

  if (!integration?.access_token_encrypted) {
    throw new Error("Linear not connected for this project");
  }

  const token = integration.access_token_encrypted;

  const teamFilter = teamId
    ? `(filter: { team: { id: { eq: "${teamId}" } } })`
    : "";

  const query = `{
    issues${teamFilter || "(first: 50, orderBy: updatedAt)"} {
      nodes {
        id identifier title description
        state { name type }
        priority priorityLabel
        team { key name }
        labels { nodes { name color } }
        assignee { name }
        createdAt updatedAt
      }
    }
    cycles(first: 10, orderBy: updatedAt) {
      nodes {
        id number name description
        startsAt endsAt
        progress
        team { key }
      }
    }
    roadmaps(first: 5) {
      nodes {
        id name description
      }
    }
  }`;

  const res = await fetch(LINEAR_API, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({ query }),
  });

  if (!res.ok) throw new Error("Linear API request failed");

  const data = await res.json();
  if (data.errors) {
    throw new Error("Linear API error: " + data.errors[0]?.message);
  }

  const issues = data.data?.issues?.nodes || [];
  const cycles = data.data?.cycles?.nodes || [];
  const roadmaps = data.data?.roadmaps?.nodes || [];

  const knowledgeItems: Array<{
    project_id: string;
    source: "linear";
    type: "issue" | "other";
    title: string;
    content: string;
    metadata: Record<string, unknown>;
  }> = [];

  for (const issue of issues) {
    knowledgeItems.push({
      project_id: projectId,
      source: "linear",
      type: "issue",
      title: `${issue.identifier}: ${issue.title}`,
      content: JSON.stringify({
        description: issue.description || "",
        state: issue.state?.name,
        state_type: issue.state?.type,
        priority: issue.priorityLabel,
        team: issue.team?.key,
        labels: issue.labels?.nodes?.map((l: { name: string }) => l.name),
        assignee: issue.assignee?.name,
      }),
      metadata: {
        linear_id: issue.id,
        identifier: issue.identifier,
        priority: issue.priority,
        updated_at: issue.updatedAt,
      },
    });
  }

  if (cycles.length > 0) {
    knowledgeItems.push({
      project_id: projectId,
      source: "linear",
      type: "other",
      title: "Linear Cycles",
      content: JSON.stringify(
        cycles.map(
          (c: {
            number: number;
            name: string;
            description: string;
            startsAt: string;
            endsAt: string;
            progress: number;
            team: { key: string };
          }) => ({
            number: c.number,
            name: c.name,
            description: c.description,
            starts: c.startsAt,
            ends: c.endsAt,
            progress: c.progress,
            team: c.team?.key,
          })
        )
      ),
      metadata: { type: "cycles", count: cycles.length },
    });
  }

  if (roadmaps.length > 0) {
    knowledgeItems.push({
      project_id: projectId,
      source: "linear",
      type: "other",
      title: "Linear Roadmaps",
      content: JSON.stringify(
        roadmaps.map((r: { name: string; description: string }) => ({
          name: r.name,
          description: r.description,
        }))
      ),
      metadata: { type: "roadmaps", count: roadmaps.length },
    });
  }

  // Deduplicate: only insert items with new content hashes
  const inserted = await deduplicateAndInsert(supabase, projectId, "linear", knowledgeItems);

  await updateSyncTimestamp(supabase, projectId, "linear");
  await supabase
    .from("integrations")
    .update({
      config: {
        ...(integration.config as Record<string, unknown>),
        last_sync_at: new Date().toISOString(),
        synced_team: teamId || "all",
        items_synced: inserted,
      },
    })
    .eq("project_id", projectId)
    .eq("provider", "linear");

  return {
    items: inserted,
    breakdown: { issues: issues.length, cycles: cycles.length, roadmaps: roadmaps.length },
  };
}

export async function syncJira(params: {
  projectId: string;
  jiraProjectKey?: string;
  supabase: any;
}): Promise<{ items: number; total: number }> {
  const { projectId, jiraProjectKey, supabase } = params;

  const { data: integration } = await supabase
    .from("integrations")
    .select("access_token_encrypted, config")
    .eq("project_id", projectId)
    .eq("provider", "jira")
    .single();

  if (!integration?.access_token_encrypted) {
    throw new Error("Jira not connected for this project");
  }

  const token = integration.access_token_encrypted;
  const config = integration.config as Record<string, unknown>;
  const cloudId = config.cloud_id as string;

  if (!cloudId) throw new Error("No Jira cloud site found");

  const jql = jiraProjectKey
    ? `project = "${jiraProjectKey}" ORDER BY updated DESC`
    : "ORDER BY updated DESC";

  const searchRes = await fetch(
    `https://api.atlassian.com/ex/jira/${cloudId}/rest/api/3/search?jql=${encodeURIComponent(jql)}&maxResults=50&fields=summary,status,priority,issuetype,assignee,labels,description,updated,created`,
    {
      headers: {
        Authorization: `Bearer ${token}`,
        Accept: "application/json",
      },
    }
  );

  if (!searchRes.ok) {
    const errBody = await searchRes.text();
    throw new Error(`Jira API error: ${searchRes.status} ${errBody}`);
  }

  const searchData = await searchRes.json();
  const issues = searchData.issues || [];

  const knowledgeItems = issues.map(
    (issue: {
      id: string;
      key: string;
      fields: {
        summary: string;
        status: { name: string };
        priority: { name: string } | null;
        issuetype: { name: string };
        assignee: { displayName: string } | null;
        labels: string[];
        description: { content: Array<{ content: Array<{ text: string }> }> } | null;
        updated: string;
        created: string;
      };
    }) => {
      let descText = "";
      if (issue.fields.description?.content) {
        descText = issue.fields.description.content
          .map((block: { content: Array<{ text: string }> }) =>
            block.content
              ?.map((item: { text: string }) => item.text || "")
              .join("") || ""
          )
          .join("\n");
      }

      return {
        project_id: projectId,
        source: "jira" as const,
        type: "issue" as const,
        title: `${issue.key}: ${issue.fields.summary}`,
        content: JSON.stringify({
          description: descText.slice(0, 10000),
          status: issue.fields.status?.name,
          priority: issue.fields.priority?.name,
          type: issue.fields.issuetype?.name,
          assignee: issue.fields.assignee?.displayName,
          labels: issue.fields.labels,
        }),
        metadata: {
          jira_key: issue.key,
          jira_id: issue.id,
          issue_type: issue.fields.issuetype?.name,
          updated_at: issue.fields.updated,
        },
      };
    }
  );

  // Deduplicate: only insert items with new content hashes
  const inserted = await deduplicateAndInsert(supabase, projectId, "jira", knowledgeItems);

  await updateSyncTimestamp(supabase, projectId, "jira");
  await supabase
    .from("integrations")
    .update({
      config: {
        ...config,
        last_sync_at: new Date().toISOString(),
        synced_project: jiraProjectKey || "all",
        items_synced: inserted,
      },
    })
    .eq("project_id", projectId)
    .eq("provider", "jira");

  return { items: inserted, total: searchData.total };
}
