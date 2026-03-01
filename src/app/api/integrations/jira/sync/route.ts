import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

export async function POST(request: NextRequest) {
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { projectId, jiraProjectKey } = await request.json();

  if (!projectId) {
    return NextResponse.json(
      { error: "projectId is required" },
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
    .eq("provider", "jira")
    .single();

  if (!integration?.access_token_encrypted) {
    return NextResponse.json(
      { error: "Jira not connected for this project" },
      { status: 400 }
    );
  }

  const token = integration.access_token_encrypted;
  const config = integration.config as Record<string, unknown>;
  const cloudId = config.cloud_id as string;

  if (!cloudId) {
    return NextResponse.json(
      { error: "No Jira cloud site found" },
      { status: 400 }
    );
  }

  try {
    // Build JQL query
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
      return NextResponse.json(
        { error: `Jira API error: ${searchRes.status} ${errBody}` },
        { status: 502 }
      );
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
        // Extract plain text from Atlassian Document Format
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

    // Clear existing and re-insert
    await supabase
      .from("knowledge_items")
      .delete()
      .eq("project_id", projectId)
      .eq("source", "jira");

    if (knowledgeItems.length > 0) {
      await supabase.from("knowledge_items").insert(knowledgeItems);
    }

    // Update integration config with last sync time
    await supabase
      .from("integrations")
      .update({
        config: {
          ...config,
          last_sync_at: new Date().toISOString(),
          synced_project: jiraProjectKey || "all",
          items_synced: knowledgeItems.length,
        },
      })
      .eq("project_id", projectId)
      .eq("provider", "jira");

    return NextResponse.json({
      success: true,
      items: knowledgeItems.length,
      total: searchData.total,
    });
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error ? err.message : "Failed to sync Jira data",
      },
      { status: 500 }
    );
  }
}
