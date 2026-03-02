import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { crawlSite } from "@/lib/services/crawl-service";

export async function POST(request: NextRequest) {
  console.log(`[scrutiny] POST /api/crawl — request received`);
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    console.log(`[scrutiny] POST /api/crawl — unauthorized`);
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  console.log(`[scrutiny] POST /api/crawl — user=${user.id}`);

  const body = await request.json();
  const { url, projectId } = body;

  if (!url || !projectId) {
    return NextResponse.json(
      { error: "url and projectId are required" },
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

  try {
    const result = await crawlSite({ url, projectId, supabase });
    console.log(`[scrutiny] POST /api/crawl — success, pages=${result.pagesProcessed}`);
    return NextResponse.json(result);
  } catch (err) {
    console.log(`[scrutiny] POST /api/crawl — error: ${err instanceof Error ? err.message : err}`);
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Crawl failed" },
      { status: 500 }
    );
  }
}
