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

  const body = await request.json();
  const { projectId, apiKey } = body;

  if (!projectId || !apiKey) {
    return NextResponse.json(
      { error: "projectId and apiKey are required" },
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

  // Test the API key and fetch teams, projects, and recent issues
  try {
    const query = `{
      viewer { id name email }
      teams {
        nodes { id name key description }
      }
      projects {
        nodes { id name state }
      }
      issues(first: 20, orderBy: updatedAt) {
        nodes { id title state { name } priority priorityLabel team { key } }
      }
    }`;

    const res = await fetch(LINEAR_API, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: apiKey,
      },
      body: JSON.stringify({ query }),
    });

    if (!res.ok) {
      return NextResponse.json(
        { error: "Invalid Linear API key" },
        { status: 400 }
      );
    }

    const data = await res.json();

    if (data.errors) {
      return NextResponse.json(
        { error: "Linear API error: " + data.errors[0]?.message },
        { status: 400 }
      );
    }

    const { viewer, teams, projects: linearProjects, issues } = data.data;

    // Store integration
    const { error: upsertError } = await supabase
      .from("integrations")
      .upsert(
        {
          project_id: projectId,
          provider: "linear",
          access_token_encrypted: apiKey,
          config: {
            user_name: viewer.name,
            user_email: viewer.email,
            teams: teams.nodes,
            projects: linearProjects.nodes,
            recent_issues_count: issues.nodes.length,
            connected_at: new Date().toISOString(),
          },
        },
        { onConflict: "project_id,provider" }
      );

    if (upsertError) {
      return NextResponse.json(
        { error: "Failed to save integration: " + upsertError.message },
        { status: 500 }
      );
    }

    // Store issues as knowledge items
    const knowledgeItems = issues.nodes.map(
      (issue: {
        id: string;
        title: string;
        state: { name: string };
        priority: number;
        priorityLabel: string;
        team: { key: string };
      }) => ({
        project_id: projectId,
        source: "linear" as const,
        type: "issue" as const,
        title: issue.title,
        content: JSON.stringify({
          state: issue.state.name,
          priority: issue.priorityLabel,
          team: issue.team.key,
        }),
        metadata: {
          linear_id: issue.id,
          priority: issue.priority,
        },
      })
    );

    if (knowledgeItems.length > 0) {
      // Clear existing linear knowledge
      await supabase
        .from("knowledge_items")
        .delete()
        .eq("project_id", projectId)
        .eq("source", "linear");

      await supabase.from("knowledge_items").insert(knowledgeItems);
    }

    return NextResponse.json({
      success: true,
      teams: teams.nodes.length,
      projects: linearProjects.nodes.length,
      issues: issues.nodes.length,
    });
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? err.message
            : "Failed to connect to Linear",
      },
      { status: 500 }
    );
  }
}

export async function DELETE(request: NextRequest) {
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { projectId } = await request.json();

  if (!projectId) {
    return NextResponse.json(
      { error: "projectId is required" },
      { status: 400 }
    );
  }

  const { error } = await supabase
    .from("integrations")
    .delete()
    .eq("project_id", projectId)
    .eq("provider", "linear");

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  // Also clean up linear knowledge items
  await supabase
    .from("knowledge_items")
    .delete()
    .eq("project_id", projectId)
    .eq("source", "linear");

  return NextResponse.json({ success: true });
}
