import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

const LINEAR_API = "https://api.linear.app/graphql";

export async function POST(request: NextRequest) {
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { projectId, teamId } = await request.json();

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
    .eq("provider", "linear")
    .single();

  if (!integration?.access_token_encrypted) {
    return NextResponse.json(
      { error: "Linear not connected for this project" },
      { status: 400 }
    );
  }

  const token = integration.access_token_encrypted;

  try {
    // Build team filter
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

    if (!res.ok) {
      return NextResponse.json(
        { error: "Linear API request failed" },
        { status: 502 }
      );
    }

    const data = await res.json();
    if (data.errors) {
      return NextResponse.json(
        { error: "Linear API error: " + data.errors[0]?.message },
        { status: 400 }
      );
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

    // Store issues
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
          labels: issue.labels?.nodes?.map(
            (l: { name: string }) => l.name
          ),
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

    // Store cycles summary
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

    // Store roadmaps summary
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

    // Clear existing and re-insert
    await supabase
      .from("knowledge_items")
      .delete()
      .eq("project_id", projectId)
      .eq("source", "linear");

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
          synced_team: teamId || "all",
          items_synced: knowledgeItems.length,
        },
      })
      .eq("project_id", projectId)
      .eq("provider", "linear");

    return NextResponse.json({
      success: true,
      items: knowledgeItems.length,
      breakdown: {
        issues: issues.length,
        cycles: cycles.length,
        roadmaps: roadmaps.length,
      },
    });
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error ? err.message : "Failed to sync Linear data",
      },
      { status: 500 }
    );
  }
}
