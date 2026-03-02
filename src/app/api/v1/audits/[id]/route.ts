import { NextRequest, NextResponse } from "next/server";
import { validateApiKey, ApiAuthError } from "@/lib/auth/api-key";

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id: auditId } = await params;
    const { userId, supabase } = await validateApiKey(
      request.headers.get("authorization")
    );

    // Fetch audit
    const { data: audit, error } = await supabase
      .from("audits")
      .select("id, project_id, status, score, summary, config, started_at, completed_at, created_at")
      .eq("id", auditId)
      .single();

    if (error || !audit) {
      return NextResponse.json({ error: "Audit not found" }, { status: 404 });
    }

    // Verify project ownership
    const { data: project } = await supabase
      .from("projects")
      .select("id")
      .eq("id", audit.project_id)
      .eq("user_id", userId)
      .single();

    if (!project) {
      return NextResponse.json({ error: "Not authorized" }, { status: 403 });
    }

    // Fetch findings if audit is completed
    let findings: any[] = [];
    if (audit.status === "completed") {
      const { data } = await supabase
        .from("findings")
        .select("id, severity, category, title, description, page_url, suggested_fix, heuristic, step_index, created_at")
        .eq("audit_id", auditId)
        .order("created_at");

      findings = data || [];
    }

    return NextResponse.json({
      audit,
      findings,
      findingsCount: findings.length,
    });
  } catch (err) {
    if (err instanceof ApiAuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
