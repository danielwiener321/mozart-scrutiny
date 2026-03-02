import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import {
  fetchFindings,
  exportFindings,
  exportToLinear,
  exportToJira,
} from "@/lib/services/findings-service";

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

  try {
    const findings = await fetchFindings({ supabase, userId: user.id, auditId, projectId });

    if (format === "json") {
      const { content } = exportFindings({ findings, format, auditId, projectId });
      return new NextResponse(content, {
        headers: { "Content-Type": "application/json" },
      });
    }

    const { content, contentType, filename } = exportFindings({ findings, format, auditId, projectId });
    return new NextResponse(content, {
      headers: {
        "Content-Type": contentType,
        "Content-Disposition": `attachment; filename="${filename}"`,
      },
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Export failed";
    const status = message === "Audit not found" || message === "Project not found" ? 404
      : message === "Not authorized" ? 403
      : message.includes("required") ? 400
      : 500;
    return NextResponse.json({ error: message }, { status });
  }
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

  try {
    const allFindings = await fetchFindings({ supabase, userId: user.id, auditId, projectId });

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

    const result = target === "linear"
      ? await exportToLinear({ findings, integration, supabase })
      : await exportToJira({ findings, integration, supabase });

    console.log(`[scrutiny] POST /api/findings/export — done exported=${result.exported} failed=${result.failed}`);
    return NextResponse.json(result);
  } catch (err) {
    const message = err instanceof Error ? err.message : "Export failed";
    const status = message === "Audit not found" || message === "Project not found" ? 404
      : message === "Not authorized" ? 403
      : 400;
    return NextResponse.json({ error: message }, { status });
  }
}
