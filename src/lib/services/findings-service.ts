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

export async function fetchFindings(params: {
  supabase: any;
  userId: string;
  auditId?: string | null;
  projectId?: string | null;
}): Promise<Finding[]> {
  const { supabase, userId, auditId, projectId } = params;

  if (auditId) {
    const { data: audit } = await supabase
      .from("audits")
      .select("id, project_id")
      .eq("id", auditId)
      .single();

    if (!audit) throw new Error("Audit not found");

    const { data: project } = await supabase
      .from("projects")
      .select("id")
      .eq("id", audit.project_id)
      .eq("user_id", userId)
      .single();

    if (!project) throw new Error("Not authorized");

    const { data } = await supabase
      .from("findings")
      .select("*")
      .eq("audit_id", auditId)
      .order("created_at");

    return (data || []) as Finding[];
  }

  if (projectId) {
    const { data: project } = await supabase
      .from("projects")
      .select("id")
      .eq("id", projectId)
      .eq("user_id", userId)
      .single();

    if (!project) throw new Error("Project not found");

    const { data: audits } = await supabase
      .from("audits")
      .select("id")
      .eq("project_id", projectId);

    if (!audits || audits.length === 0) return [];

    const { data } = await supabase
      .from("findings")
      .select("*")
      .in("audit_id", audits.map((a: any) => a.id))
      .order("created_at");

    return (data || []) as Finding[];
  }

  throw new Error("auditId or projectId is required");
}

function escapeCSV(value: string | null | number): string {
  if (value === null || value === undefined) return "";
  const str = String(value);
  if (str.includes(",") || str.includes('"') || str.includes("\n")) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function exportFindings(params: {
  findings: Finding[];
  format: string;
  auditId?: string | null;
  projectId?: string | null;
}): { content: string; contentType: string; filename: string } {
  const { findings, format, auditId, projectId } = params;

  if (format === "json") {
    const json = JSON.stringify({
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

    return {
      content: json,
      contentType: "application/json",
      filename: `findings-${auditId || projectId}-${new Date().toISOString().split("T")[0]}.json`,
    };
  }

  // CSV format
  const headers = [
    "ID", "Severity", "Category", "Title", "Description",
    "Page URL", "Suggested Fix", "Heuristic", "Step Index", "Created At",
  ];

  const rows = findings.map((f) =>
    [
      f.id, f.severity, f.category, f.title, f.description,
      f.page_url, f.suggested_fix, f.heuristic, f.step_index, f.created_at,
    ]
      .map(escapeCSV)
      .join(",")
  );

  const csv = [headers.join(","), ...rows].join("\n");

  return {
    content: csv,
    contentType: "text/csv; charset=utf-8",
    filename: `findings-${auditId || projectId}-${new Date().toISOString().split("T")[0]}.csv`,
  };
}

export async function exportToLinear(params: {
  findings: Finding[];
  integration: { access_token_encrypted: string; config: any };
  supabase: any;
}): Promise<{
  exported: number;
  failed: number;
  results: { findingId: string; issueId: string; issueUrl: string }[];
  errors?: { findingId: string; error: string }[];
}> {
  const { findings, integration, supabase } = params;
  const config = integration.config as { teams?: Array<{ id: string; key: string }> };
  const teamId = config?.teams?.[0]?.id;

  if (!teamId) throw new Error("No Linear team found in integration config");

  const results: { findingId: string; issueId: string; issueUrl: string }[] = [];
  const errors: { findingId: string; error: string }[] = [];

  const severityToLabel: Record<string, number> = {
    critical: 1, major: 2, minor: 3, cosmetic: 4,
  };

  for (const finding of findings) {
    try {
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

  return { exported: results.length, failed: errors.length, results, errors: errors.length > 0 ? errors : undefined };
}

export async function exportToJira(params: {
  findings: Finding[];
  integration: { access_token_encrypted: string; config: any };
  supabase: any;
}): Promise<{
  exported: number;
  failed: number;
  results: { findingId: string; issueId: string; issueUrl: string }[];
  errors?: { findingId: string; error: string }[];
}> {
  const { findings, integration, supabase } = params;
  const config = integration.config as {
    cloud_id?: string;
    site_url?: string;
    projects?: Array<{ id: string; key: string; name: string }>;
  };

  const jiraProjectKey = config?.projects?.[0]?.key;
  if (!config?.cloud_id || !jiraProjectKey) {
    throw new Error("Jira integration missing cloud_id or project.");
  }

  const results: { findingId: string; issueId: string; issueUrl: string }[] = [];
  const errors: { findingId: string; error: string }[] = [];

  const severityToPriority: Record<string, string> = {
    critical: "Highest", major: "High", minor: "Medium", cosmetic: "Low",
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

  return { exported: results.length, failed: errors.length, results, errors: errors.length > 0 ? errors : undefined };
}
