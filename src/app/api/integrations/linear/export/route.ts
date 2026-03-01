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

  const { projectId, findingIds, teamId } = await request.json();

  if (!projectId || !findingIds?.length || !teamId) {
    return NextResponse.json(
      { error: "projectId, findingIds, and teamId are required" },
      { status: 400 }
    );
  }

  // Verify project ownership
  const { data: project } = await supabase
    .from("projects")
    .select("id, name")
    .eq("id", projectId)
    .eq("user_id", user.id)
    .single();

  if (!project) {
    return NextResponse.json({ error: "Project not found" }, { status: 404 });
  }

  // Get integration token
  const { data: integration } = await supabase
    .from("integrations")
    .select("access_token_encrypted")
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

  // Fetch findings
  const { data: findings } = await supabase
    .from("findings")
    .select("*")
    .in("id", findingIds);

  if (!findings?.length) {
    return NextResponse.json({ error: "No findings found" }, { status: 404 });
  }

  const severityToLabel: Record<string, number> = {
    critical: 1,
    major: 2,
    minor: 3,
    cosmetic: 4,
  };

  const created: Array<{ findingId: string; issueId: string; identifier: string }> = [];
  const errors: Array<{ findingId: string; error: string }> = [];

  for (const finding of findings) {
    const description = [
      `**Severity:** ${finding.severity}`,
      `**Category:** ${finding.category}`,
      finding.page_url ? `**Page:** ${finding.page_url}` : null,
      "",
      finding.description || "",
      "",
      finding.suggested_fix
        ? `### Suggested Fix\n${finding.suggested_fix}`
        : null,
      finding.screenshot_url
        ? `\n![Screenshot](${finding.screenshot_url})`
        : null,
      "",
      `_Exported from Scrutiny UX Audit — ${project.name}_`,
    ]
      .filter(Boolean)
      .join("\n");

    const mutation = `mutation CreateIssue($input: IssueCreateInput!) {
      issueCreate(input: $input) {
        success
        issue { id identifier title url }
      }
    }`;

    const variables = {
      input: {
        teamId,
        title: `[UX] ${finding.title}`,
        description,
        priority: severityToLabel[finding.severity] ?? 3,
      },
    };

    try {
      const res = await fetch(LINEAR_API, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ query: mutation, variables }),
      });

      const data = await res.json();

      if (data.data?.issueCreate?.success) {
        const issue = data.data.issueCreate.issue;
        created.push({
          findingId: finding.id,
          issueId: issue.id,
          identifier: issue.identifier,
        });

        // Mark finding as exported
        const exported = Array.isArray(finding.exported_to)
          ? finding.exported_to
          : [];
        await supabase
          .from("findings")
          .update({
            exported_to: [
              ...exported,
              {
                provider: "linear",
                issue_id: issue.id,
                identifier: issue.identifier,
                url: issue.url,
                exported_at: new Date().toISOString(),
              },
            ],
          })
          .eq("id", finding.id);
      } else {
        errors.push({
          findingId: finding.id,
          error: data.errors?.[0]?.message || "Unknown error",
        });
      }
    } catch (err) {
      errors.push({
        findingId: finding.id,
        error: err instanceof Error ? err.message : "Request failed",
      });
    }
  }

  return NextResponse.json({
    success: true,
    created: created.length,
    errors: errors.length,
    details: { created, errors },
  });
}
