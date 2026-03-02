import { NextRequest, NextResponse } from "next/server";
import { validateApiKey, ApiAuthError } from "@/lib/auth/api-key";
import { runAudit } from "@/lib/services/audit-service";
import { runFullPipeline } from "@/lib/services/pipeline-service";

export const maxDuration = 60;

export async function POST(request: NextRequest) {
  try {
    const { userId, supabase } = await validateApiKey(
      request.headers.get("authorization")
    );

    const body = await request.json();
    const { url, projectId, journeyIds } = body;

    // Get user's LLM key
    const { data: llmKeys } = await supabase
      .from("llm_keys")
      .select("provider, api_key_encrypted, is_valid")
      .eq("user_id", userId)
      .or("is_valid.eq.true,is_valid.is.null")
      .limit(1);

    if (!llmKeys || llmKeys.length === 0) {
      return NextResponse.json(
        { error: "No LLM API key found. Add your API key in Settings." },
        { status: 400 }
      );
    }

    const llmKey = llmKeys[0];

    // New simplified flow: just pass a URL
    if (url) {
      const result = await runFullPipeline({
        url,
        supabase,
        provider: llmKey.provider,
        apiKey: llmKey.api_key_encrypted,
        userId,
      });

      return NextResponse.json(
        {
          auditId: result.auditId,
          projectId: result.projectId,
          status: "complete",
          score: result.score,
          findingsCount: result.findings.length,
          findings: result.findings,
        },
        { status: 201 }
      );
    }

    // Legacy flow: pass projectId + optional journeyIds
    if (!projectId) {
      return NextResponse.json(
        { error: "Either 'url' or 'projectId' is required" },
        { status: 400 }
      );
    }

    // Verify project ownership
    const { data: project } = await supabase
      .from("projects")
      .select("id")
      .eq("id", projectId)
      .eq("user_id", userId)
      .single();

    if (!project) {
      return NextResponse.json({ error: "Project not found" }, { status: 404 });
    }

    const result = await runAudit({
      projectId,
      provider: llmKey.provider,
      apiKey: llmKey.api_key_encrypted,
      supabase,
      journeyIds,
    });

    return NextResponse.json(result, { status: 201 });
  } catch (err) {
    if (err instanceof ApiAuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Audit failed" },
      { status: 500 }
    );
  }
}
