import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

interface Finding {
  id: string;
  audit_id: string;
  severity: string;
  category: string;
  title: string;
  description: string | null;
  page_url: string | null;
  suggested_fix: string | null;
  heuristic: string | null;
  step_index: number | null;
  created_at: string;
  journey_id: string | null;
  exported_to: unknown[];
}

async function fetchFindings(
  supabase: Awaited<ReturnType<typeof createClient>>,
  userId: string,
  auditId: string | null,
  projectId: string | null
): Promise<{ findings: Finding[]; error?: string; status?: number }> {
  if (auditId) {
    const { data: audit } = await supabase
      .from("audits")
      .select("id, project_id")
      .eq("id", auditId)
      .single();

    if (!audit) return { findings: [], error: "Audit not found", status: 404 };

    const { data: project } = await supabase
      .from("projects")
      .select("id")
      .eq("id", audit.project_id)
      .eq("user_id", userId)
      .single();

    if (!project) return { findings: [], error: "Not authorized", status: 403 };

    const { data } = await supabase
      .from("findings")
      .select("*")
      .eq("audit_id", auditId)
      .order("created_at");

    return { findings: (data || []) as Finding[] };
  }

  if (projectId) {
    const { data: project } = await supabase
      .from("projects")
      .select("id")
      .eq("id", projectId)
      .eq("user_id", userId)
      .single();

    if (!project) return { findings: [], error: "Project not found", status: 404 };

    const { data: audits } = await supabase
      .from("audits")
      .select("id")
      .eq("project_id", projectId);

    if (!audits || audits.length === 0) return { findings: [] };

    const { data } = await supabase
      .from("findings")
      .select("*")
      .in("audit_id", audits.map((a) => a.id))
      .order("created_at");

    return { findings: (data || []) as Finding[] };
  }

  return { findings: [], error: "auditId or projectId is required", status: 400 };
}

export async function GET(request: NextRequest) {
  console.log(`[scrutiny] GET /api/findings/export — request received`);
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    console.log(`[scrutiny] GET /api/findings/export — unauthorized`);
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  console.log(`[scrutiny] GET /api/findings/export — user=${user.id}`);

  const auditId = request.nextUrl.searchParams.get("auditId");
  const projectId = request.nextUrl.searchParams.get("projectId");
  const format = request.nextUrl.searchParams.get("format") || "csv";

  const { findings, error, status } = await fetchFindings(supabase, user.id, auditId, projectId);
  if (error) {
    return NextResponse.json({ error }, { status: status || 400 });
  }

  if (format === "json") {
    return NextResponse.json({
      findings: findings.map((f) => ({
        id: f.id,
        severity: f.severity,
        category: f.category,
        title: f.title,
        description: f.description,
        page_url: f.page_url,
        suggested_fix: f.suggested_fix,
        heuristic: f.heuristic,
        step_index: f.step_index,
        created_at: f.created_at,
      })),
      count: findings.length,
      exported_at: new Date().toISOString(),
    });
  }

  // CSV format (default)
  const headers = [
    "ID",
    "Severity",
    "Category",
    "Title",
    "Description",
    "Page URL",
    "Suggested Fix",
    "Heuristic",
    "Step Index",
    "Created At",
  ];

  function escapeCSV(value: string | null | number): string {
    if (value === null || value === undefined) return "";
    const str = String(value);
    if (str.includes(",") || str.includes('"') || str.includes("\n")) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  }

  const rows = findings.map((f) =>
    [
      f.id,
      f.severity,
      f.category,
      f.title,
      f.description,
      f.page_url,
      f.suggested_fix,
      f.heuristic,
      f.step_index,
      f.created_at,
    ]
      .map(escapeCSV)
      .join(",")
  );

  const csv = [headers.join(","), ...rows].join("\n");

  return new NextResponse(csv, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="findings-${auditId || projectId}-${new Date().toISOString().split("T")[0]}.csv"`,
    },
  });
}

/**
 * POST - Export findings to Linear or Jira
 */
export async function POST(request: NextRequest) {
  console.log(`[scrutiny] POST /api/findings/export — request received`);
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    console.log(`[scrutiny] POST /api/findings/export — unauthorized`);
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  console.log(`[scrutiny] POST /api/findings/export — user=${user.id}`);

  const body = await request.json();
  const { auditId, projectId, target, findingIds } = body;
  console.log(`[scrutiny] POST /api/findings/export — target=${target} findings=${findingIds?.length || 'all'}`);

  if (!target || !["linear", "jira"].includes(target)) {
    return NextResponse.json(
      { error: "target must be 'linear' or 'jira'" },
      { status: 400 }
    );
  }

  const { findings: allFindings, error, status } = await fetchFindings(
    supabase,
    user.id,
    auditId,
    projectId
  );
  if (error) {
    return NextResponse.json({ error }, { status: status || 400 });
  }

  // Filter to specific findings if provided
  const findings = findingIds && Array.isArray(findingIds) && findingIds.length > 0
    ? allFindings.filter((f) => findingIds.includes(f.id))
    : allFindings;

  if (findings.length === 0) {
    return NextResponse.json({ error: "No findings to export" }, { status: 400 });
  }

  // Get the integration for the project
  const effectiveProjectId = projectId || (
    auditId
      ? (await supabase.from("audits").select("project_id").eq("id", auditId).single()).data?.project_id
      : null
  );

  if (!effectiveProjectId) {
    return NextResponse.json({ error: "Could not determine project" }, { status: 400 });
  }

  const { data: integration } = await supabase
    .from("integrations")
    .select("access_token_encrypted, config")
    .eq("project_id", effectiveProjectId)
    .eq("provider", target)
    .single();

  if (!integration) {
    return NextResponse.json(
      { error: `No ${target} integration found. Connect ${target} in project settings first.` },
      { status: 400 }
    );
  }

  const results: { findingId: string; issueId: string; issueUrl: string }[] = [];
  const errors: { findingId: string; error: string }[] = [];

  if (target === "linear") {
    // Get team ID from config
    const config = integration.config as { teams?: Array<{ id: string; key: string }> };
    const teamId = config?.teams?.[0]?.id;

    if (!teamId) {
      return NextResponse.json(
        { error: "No Linear team found in integration config" },
        { status: 400 }
      );
    }

    for (const finding of findings) {
      try {
        const severityToLabel: Record<string, number> = {
          critical: 1, // Urgent
          major: 2,    // High
          minor: 3,    // Medium
          cosmetic: 4, // Low
        };

        const mutation = `mutation CreateIssue($input: IssueCreateInput!) {
          issueCreate(input: $input) {
            success
            issue { id identifier url title }
          }
        }`;

        const res = await fetch("https://api.linear.app/graphql", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: integration.access_token_encrypted,
          },
          body: JSON.stringify({
            query: mutation,
            variables: {
              input: {
                teamId,
                title: `[${finding.severity.toUpperCase()}] ${finding.title}`,
                description: [
                  `**Severity:** ${finding.severity}`,
                  `**Category:** ${finding.category}`,
                  `**Heuristic:** ${finding.heuristic || "N/A"}`,
                  finding.page_url ? `**Page:** ${finding.page_url}` : null,
                  "",
                  "## Description",
                  finding.description || "",
                  "",
                  "## Suggested Fix",
                  finding.suggested_fix || "No fix suggested",
                  "",
                  "_Created by Scrutiny UX Auditor_",
                ]
                  .filter(Boolean)
                  .join("\n"),
                priority: severityToLabel[finding.severity] || 3,
              },
            },
          }),
        });

        const data = await res.json();
        if (data.data?.issueCreate?.success) {
          const issue = data.data.issueCreate.issue;
          results.push({
            findingId: finding.id,
            issueId: issue.identifier,
            issueUrl: issue.url,
          });

          // Update finding's exported_to
          await supabase
            .from("findings")
            .update({
              exported_to: [
                ...(Array.isArray(finding.exported_to) ? finding.exported_to : []),
                {
                  target: "linear",
                  issue_id: issue.identifier,
                  issue_url: issue.url,
                  exported_at: new Date().toISOString(),
                },
              ],
            })
            .eq("id", finding.id);
        } else {
          errors.push({
            findingId: finding.id,
            error: data.errors?.[0]?.message || "Failed to create issue",
          });
        }
      } catch (err) {
        errors.push({
          findingId: finding.id,
          error: err instanceof Error ? err.message : "Unknown error",
        });
      }
    }
  } else if (target === "jira") {
    // Jira REST API integration
    const config = integration.config as {
      cloud_id?: string;
      site_url?: string;
      projects?: Array<{ id: string; key: string; name: string }>;
    };

    const jiraProjectKey = config?.projects?.[0]?.key;

    if (!config?.cloud_id || !jiraProjectKey) {
      return NextResponse.json(
        { error: "Jira integration missing cloud_id or project. Reconnect Jira." },
        { status: 400 }
      );
    }

    const severityToPriority: Record<string, string> = {
      critical: "Highest",
      major: "High",
      minor: "Medium",
      cosmetic: "Low",
    };

    for (const finding of findings) {
      try {
        const res = await fetch(
          `https://api.atlassian.com/ex/jira/${config.cloud_id}/rest/api/3/issue`,
          {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              Authorization: `Bearer ${integration.access_token_encrypted}`,
              Accept: "application/json",
            },
            body: JSON.stringify({
              fields: {
                project: { key: jiraProjectKey },
                summary: `[UX] ${finding.title}`,
                description: {
                  type: "doc",
                  version: 1,
                  content: [
                    {
                      type: "paragraph",
                      content: [
                        {
                          type: "text",
                          text: `Severity: ${finding.severity} | Category: ${finding.category} | Heuristic: ${finding.heuristic || "N/A"}`,
                          marks: [{ type: "strong" }],
                        },
                      ],
                    },
                    {
                      type: "paragraph",
                      content: [
                        { type: "text", text: finding.description || "" },
                      ],
                    },
                    {
                      type: "paragraph",
                      content: [
                        {
                          type: "text",
                          text: `Suggested Fix: ${finding.suggested_fix || "No fix suggested"}`,
                          marks: [{ type: "em" }],
                        },
                      ],
                    },
                  ],
                },
                issuetype: { name: "Bug" },
                priority: { name: severityToPriority[finding.severity] || "Medium" },
                labels: ["ux-audit", `severity-${finding.severity}`],
              },
            }),
          }
        );

        if (res.ok) {
          const data = await res.json();
          const issueUrl = config.site_url
            ? `${config.site_url}/browse/${data.key}`
            : `https://jira.atlassian.com/browse/${data.key}`;

          results.push({
            findingId: finding.id,
            issueId: data.key,
            issueUrl,
          });

          await supabase
            .from("findings")
            .update({
              exported_to: [
                ...(Array.isArray(finding.exported_to) ? finding.exported_to : []),
                {
                  target: "jira",
                  issue_id: data.key,
                  issue_url: issueUrl,
                  exported_at: new Date().toISOString(),
                },
              ],
            })
            .eq("id", finding.id);
        } else {
          const errData = await res.text();
          errors.push({
            findingId: finding.id,
            error: `Jira API error ${res.status}: ${errData}`,
          });
        }
      } catch (err) {
        errors.push({
          findingId: finding.id,
          error: err instanceof Error ? err.message : "Unknown error",
        });
      }
    }
  }

  console.log(`[scrutiny] POST /api/findings/export — done exported=${results.length} failed=${errors.length}`);
  return NextResponse.json({
    exported: results.length,
    failed: errors.length,
    results,
    errors: errors.length > 0 ? errors : undefined,
  });
}
