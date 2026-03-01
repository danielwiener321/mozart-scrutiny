import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

export async function GET(request: NextRequest) {
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const auditId = request.nextUrl.searchParams.get("auditId");
  const projectId = request.nextUrl.searchParams.get("projectId");

  if (!auditId && !projectId) {
    return NextResponse.json(
      { error: "auditId or projectId is required" },
      { status: 400 }
    );
  }

  let findings: Array<{
    id: string;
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
  }>;

  if (auditId) {
    // Verify audit belongs to user's project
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
      .eq("user_id", user.id)
      .single();

    if (!project) {
      return NextResponse.json({ error: "Not authorized" }, { status: 403 });
    }

    const { data } = await supabase
      .from("findings")
      .select("*")
      .eq("audit_id", auditId)
      .order("created_at");

    findings = data || [];
  } else {
    // Export all findings for a project
    const { data: project } = await supabase
      .from("projects")
      .select("id")
      .eq("id", projectId!)
      .eq("user_id", user.id)
      .single();

    if (!project) {
      return NextResponse.json({ error: "Project not found" }, { status: 404 });
    }

    const { data: audits } = await supabase
      .from("audits")
      .select("id")
      .eq("project_id", projectId!);

    if (!audits || audits.length === 0) {
      findings = [];
    } else {
      const { data } = await supabase
        .from("findings")
        .select("*")
        .in(
          "audit_id",
          audits.map((a) => a.id)
        )
        .order("created_at");

      findings = data || [];
    }
  }

  // Build CSV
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
