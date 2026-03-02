import { NextRequest, NextResponse } from "next/server";
import { validateApiKey, ApiAuthError } from "@/lib/auth/api-key";

export async function GET(request: NextRequest) {
  try {
    const { userId, supabase } = await validateApiKey(
      request.headers.get("authorization")
    );

    const projectId = request.nextUrl.searchParams.get("projectId");
    const auditId = request.nextUrl.searchParams.get("auditId");
    const severity = request.nextUrl.searchParams.get("severity");
    const category = request.nextUrl.searchParams.get("category");

    if (!projectId && !auditId) {
      return NextResponse.json(
        { error: "projectId or auditId query parameter is required" },
        { status: 400 }
      );
    }

    // Verify ownership
    if (auditId) {
      const { data: audit } = await supabase
        .from("audits")
        .select("id, project_id")
        .eq("id", auditId)
        .single();

      if (!audit) {
        return NextResponse.json({ error: "Audit not found" }, { status: 404 });
      }

      const { data: project } = await supabase
        .from("projects")
        .select("id")
        .eq("id", audit.project_id)
        .eq("user_id", userId)
        .single();

      if (!project) {
        return NextResponse.json({ error: "Not authorized" }, { status: 403 });
      }

      let query = supabase
        .from("findings")
        .select("id, severity, category, title, description, page_url, suggested_fix, heuristic, step_index, journey_id, created_at")
        .eq("audit_id", auditId)
        .order("created_at");

      if (severity) query = query.eq("severity", severity);
      if (category) query = query.eq("category", category);

      const { data: findings } = await query;
      return NextResponse.json({ findings: findings || [], count: findings?.length || 0 });
    }

    // By projectId
    const { data: project } = await supabase
      .from("projects")
      .select("id")
      .eq("id", projectId)
      .eq("user_id", userId)
      .single();

    if (!project) {
      return NextResponse.json({ error: "Project not found" }, { status: 404 });
    }

    const { data: audits } = await supabase
      .from("audits")
      .select("id")
      .eq("project_id", projectId);

    if (!audits || audits.length === 0) {
      return NextResponse.json({ findings: [], count: 0 });
    }

    let query = supabase
      .from("findings")
      .select("id, audit_id, severity, category, title, description, page_url, suggested_fix, heuristic, step_index, journey_id, created_at")
      .in("audit_id", audits.map((a: any) => a.id))
      .order("created_at");

    if (severity) query = query.eq("severity", severity);
    if (category) query = query.eq("category", category);

    const { data: findings } = await query;
    return NextResponse.json({ findings: findings || [], count: findings?.length || 0 });
  } catch (err) {
    if (err instanceof ApiAuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
