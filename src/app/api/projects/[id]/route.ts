import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  console.log(`[scrutiny] GET /api/projects/${id} — request received`);
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    console.log(`[scrutiny] GET /api/projects/${id} — unauthorized`);
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { data: project, error } = await supabase
    .from("projects")
    .select("*")
    .eq("id", id)
    .eq("user_id", user.id)
    .single();

  if (error || !project) {
    return NextResponse.json({ error: "Project not found" }, { status: 404 });
  }

  // Fetch counts for related entities
  const [journeysRes, auditsRes, knowledgeRes] = await Promise.all([
    supabase
      .from("journeys")
      .select("id", { count: "exact", head: true })
      .eq("project_id", id),
    supabase
      .from("audits")
      .select("id", { count: "exact", head: true })
      .eq("project_id", id),
    supabase
      .from("knowledge_items")
      .select("id", { count: "exact", head: true })
      .eq("project_id", id),
  ]);

  return NextResponse.json({
    ...project,
    _counts: {
      journeys: journeysRes.count || 0,
      audits: auditsRes.count || 0,
      knowledgeItems: knowledgeRes.count || 0,
    },
  });
}

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  console.log(`[scrutiny] PATCH /api/projects/${id} — request received`);
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    console.log(`[scrutiny] PATCH /api/projects/${id} — unauthorized`);
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  // Verify ownership
  const { data: project } = await supabase
    .from("projects")
    .select("id, user_id")
    .eq("id", id)
    .single();

  if (!project || project.user_id !== user.id) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const body = await request.json();
  const updates: Record<string, string> = {};
  if (body.name !== undefined) updates.name = body.name;
  if (body.url !== undefined) updates.url = body.url;
  if (body.description !== undefined) updates.description = body.description;

  if (Object.keys(updates).length === 0) {
    return NextResponse.json({ error: "No fields to update" }, { status: 400 });
  }

  const { data, error } = await supabase
    .from("projects")
    .update(updates)
    .eq("id", id)
    .select()
    .single();

  if (error) {
    console.log(`[scrutiny] PATCH /api/projects/${id} — Supabase error: ${error.message}`);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  console.log(`[scrutiny] PATCH /api/projects/${id} — success`);
  return NextResponse.json(data);
}

export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  console.log(`[scrutiny] DELETE /api/projects/${id} — request received`);
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    console.log(`[scrutiny] DELETE /api/projects/${id} — unauthorized`);
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  // Verify ownership
  const { data: project } = await supabase
    .from("projects")
    .select("id, user_id")
    .eq("id", id)
    .single();

  if (!project || project.user_id !== user.id) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  // Delete in order: findings -> audits -> journey_steps -> journeys -> knowledge_items -> crawl_jobs -> integrations -> project
  const { data: audits } = await supabase
    .from("audits")
    .select("id")
    .eq("project_id", id);
  if (audits && audits.length > 0) {
    await supabase
      .from("findings")
      .delete()
      .in("audit_id", audits.map((a) => a.id));
  }
  await supabase.from("audits").delete().eq("project_id", id);

  const { data: journeys } = await supabase
    .from("journeys")
    .select("id")
    .eq("project_id", id);
  if (journeys && journeys.length > 0) {
    await supabase
      .from("journey_steps")
      .delete()
      .in("journey_id", journeys.map((j) => j.id));
  }
  await supabase.from("journeys").delete().eq("project_id", id);
  await supabase.from("knowledge_items").delete().eq("project_id", id);
  await supabase.from("crawl_jobs").delete().eq("project_id", id);
  await supabase.from("integrations").delete().eq("project_id", id);

  const { error } = await supabase.from("projects").delete().eq("id", id);

  if (error) {
    console.log(`[scrutiny] DELETE /api/projects/${id} — Supabase error: ${error.message}`);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  console.log(`[scrutiny] DELETE /api/projects/${id} — success`);
  return NextResponse.json({ success: true });
}
