import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id: projectId } = await params;
  console.log(`[scrutiny] GET /api/projects/${projectId}/knowledge/search — request received`);
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    console.log(`[scrutiny] GET /api/projects/${projectId}/knowledge/search — unauthorized`);
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  console.log(`[scrutiny] GET /api/projects/${projectId}/knowledge/search — user=${user.id}`);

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

  const { searchParams } = new URL(request.url);
  const query = searchParams.get("q") || "";
  const typeFilter = searchParams.get("type");
  const sourceFilter = searchParams.get("source");

  let dbQuery = supabase
    .from("knowledge_items")
    .select("id, title, content, type, source, url, metadata, created_at")
    .eq("project_id", projectId)
    .order("created_at", { ascending: false })
    .limit(100);

  if (typeFilter) {
    dbQuery = dbQuery.eq("type", typeFilter);
  }
  if (sourceFilter) {
    dbQuery = dbQuery.eq("source", sourceFilter);
  }
  if (query) {
    // Use ilike for text search on title and content
    dbQuery = dbQuery.or(`title.ilike.%${query}%,content.ilike.%${query}%`);
  }

  const { data: items, error } = await dbQuery;

  if (error) {
    console.log(`[scrutiny] GET /api/projects/${projectId}/knowledge/search — Supabase error: ${error.message}`);
    return NextResponse.json(
      { error: `Search failed: ${error.message}` },
      { status: 500 }
    );
  }

  console.log(`[scrutiny] GET /api/projects/${projectId}/knowledge/search — success, results=${items?.length || 0}`);
  return NextResponse.json({
    results: items || [],
    total: items?.length || 0,
  });
}
