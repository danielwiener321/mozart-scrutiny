export const maxDuration = 60;
import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { generateJourneys } from "@/lib/services/project-service";

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id: projectId } = await params;
  console.log(`[scrutiny] POST /api/projects/${projectId}/generate-journeys — request received`);
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    console.log(`[scrutiny] POST /api/projects/${projectId}/generate-journeys — unauthorized`);
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  console.log(`[scrutiny] POST /api/projects/${projectId}/generate-journeys — user=${user.id}`);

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

  // Get user's LLM key
  const { data: llmKeys } = await supabase
    .from("llm_keys")
    .select("provider, api_key_encrypted, is_valid")
    .eq("user_id", user.id)
    .or("is_valid.eq.true,is_valid.is.null")
    .limit(1);

  if (!llmKeys || llmKeys.length === 0) {
    return NextResponse.json(
      { error: "No valid LLM API key found. Add one in Settings." },
      { status: 400 }
    );
  }

  const llmKey = llmKeys[0];

  try {
    const result = await generateJourneys({
      projectId,
      provider: llmKey.provider,
      apiKey: llmKey.api_key_encrypted,
      supabase,
    });

    console.log(`[scrutiny] POST /api/projects/${projectId}/generate-journeys — success, generated=${result.journeysGenerated}`);
    return NextResponse.json(result);
  } catch (err) {
    console.log(`[scrutiny] POST /api/projects/${projectId}/generate-journeys — error: ${err instanceof Error ? err.message : err}`);
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Journey generation failed" },
      { status: 500 }
    );
  }
}
