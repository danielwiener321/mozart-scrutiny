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

  const { projectId, findingIds, jiraProjectKey } = await request.json();

  if (!projectId || !findingIds?.length || !jiraProjectKey) {
    return NextResponse.json(
      { error: "projectId, findingIds, and jiraProjectKey are required" },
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

  // Fetch findings
  const { data: findings } = await supabase
    .from("findings")
    .select("*")
    .in("id", findingIds);

  if (!findings?.length) {
    return NextResponse.json({ error: "No findings found" }, { status: 404 });
  }

  const severityToPriority: Record<string, string> = {
    critical: "Highest",
    major: "High",
    minor: "Medium",
    cosmetic: "Low",
  };

  const created: Array<{ findingId: string; issueKey: string; issueUrl: string }> = [];
  const errors: Array<{ findingId: string; error: string }> = [];

  for (const finding of findings) {
    // Build Atlassian Document Format description
    const descContent: Array<Record<string, unknown>> = [
      {
        type: "heading",
        attrs: { level: 3 },
        content: [{ type: "text", text: "UX Finding" }],
      },
      {
        type: "table",
        content: [
          {
            type: "tableRow",
            content: [
              {
                type: "tableHeader",
                content: [
                  { type: "paragraph", content: [{ type: "text", text: "Field" }] },
                ],
              },
              {
                type: "tableHeader",
                content: [
                  { type: "paragraph", content: [{ type: "text", text: "Value" }] },
                ],
              },
            ],
          },
          {
            type: "tableRow",
            content: [
              {
                type: "tableCell",
                content: [
                  { type: "paragraph", content: [{ type: "text", text: "Severity" }] },
                ],
              },
              {
                type: "tableCell",
                content: [
                  {
                    type: "paragraph",
                    content: [{ type: "text", text: finding.severity }],
                  },
                ],
              },
            ],
          },
          {
            type: "tableRow",
            content: [
              {
                type: "tableCell",
                content: [
                  { type: "paragraph", content: [{ type: "text", text: "Category" }] },
                ],
              },
              {
                type: "tableCell",
                content: [
                  {
                    type: "paragraph",
                    content: [{ type: "text", text: finding.category }],
                  },
                ],
              },
            ],
          },
        ],
      },
    ];

    if (finding.description) {
      descContent.push({
        type: "paragraph",
        content: [{ type: "text", text: finding.description }],
      });
    }

    if (finding.suggested_fix) {
      descContent.push(
        {
          type: "heading",
          attrs: { level: 3 },
          content: [{ type: "text", text: "Suggested Fix" }],
        },
        {
          type: "paragraph",
          content: [{ type: "text", text: finding.suggested_fix }],
        }
      );
    }

    descContent.push({
      type: "paragraph",
      content: [
        {
          type: "text",
          text: `Exported from Scrutiny UX Audit — ${project.name}`,
          marks: [{ type: "em" }],
        },
      ],
    });

    const issuePayload = {
      fields: {
        project: { key: jiraProjectKey },
        summary: `[UX] ${finding.title}`,
        description: {
          version: 1,
          type: "doc",
          content: descContent,
        },
        issuetype: { name: "Bug" },
        labels: ["ux-audit", `severity-${finding.severity}`],
      },
    };

    try {
      const res = await fetch(
        `https://api.atlassian.com/ex/jira/${cloudId}/rest/api/3/issue`,
        {
          method: "POST",
          headers: {
            Authorization: `Bearer ${token}`,
            "Content-Type": "application/json",
            Accept: "application/json",
          },
          body: JSON.stringify(issuePayload),
        }
      );

      if (res.ok) {
        const data = await res.json();
        const issueUrl = `${config.site_url || `https://api.atlassian.com/ex/jira/${cloudId}`}/browse/${data.key}`;

        created.push({
          findingId: finding.id,
          issueKey: data.key,
          issueUrl,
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
                provider: "jira",
                issue_key: data.key,
                issue_id: data.id,
                url: issueUrl,
                exported_at: new Date().toISOString(),
              },
            ],
          })
          .eq("id", finding.id);
      } else {
        const errData = await res.json().catch(() => ({}));
        errors.push({
          findingId: finding.id,
          error:
            errData.errorMessages?.join(", ") ||
            `HTTP ${res.status}`,
        });
      }
    } catch (err) {
      errors.push({
        findingId: finding.id,
        error: err instanceof Error ? err.message : "Request failed",
      });
    }
  }

  // Suppress unused variable warning for severityToPriority — available for future use
  void severityToPriority;

  return NextResponse.json({
    success: true,
    created: created.length,
    errors: errors.length,
    details: { created, errors },
  });
}
