import { NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { runAudit } from "@/lib/services/audit-service";

// Vercel Hobby allows up to 60s — audits with multiple LLM calls need this
export const maxDuration = 60;

export async function POST(request: NextRequest) {
  console.log(`[scrutiny] POST /api/audits/run — request received`);
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    console.log(`[scrutiny] POST /api/audits/run — unauthorized (no user)`);
    return new Response(
      JSON.stringify({ error: "Unauthorized" }),
      { status: 401, headers: { "Content-Type": "application/json" } }
    );
  }

  console.log(`[scrutiny] POST /api/audits/run — user=${user.id}`);
  const body = await request.json();
  const { projectId, journeyIds } = body;

  if (!projectId) {
    return new Response(
      JSON.stringify({ error: "projectId is required" }),
      { status: 400, headers: { "Content-Type": "application/json" } }
    );
  }

  // Auto-expire stale running audits (>10 min) — fire-and-forget
  const tenMinAgo = new Date(Date.now() - 10 * 60 * 1000).toISOString();
  supabase
    .from("audits")
    .update({ status: "failed", completed_at: new Date().toISOString() })
    .eq("user_id", user!.id)
    .eq("status", "running")
    .lt("started_at", tenMinAgo)
    .then(() => {/* fire-and-forget */});

  // Verify project ownership
  const { data: project } = await supabase
    .from("projects")
    .select("id")
    .eq("id", projectId)
    .eq("user_id", user.id)
    .single();

  if (!project) {
    return new Response(
      JSON.stringify({ error: "Project not found" }),
      { status: 404, headers: { "Content-Type": "application/json" } }
    );
  }

  // Get user's LLM key
  const { data: llmKeys } = await supabase
    .from("llm_keys")
    .select("provider, api_key_encrypted, is_valid")
    .eq("user_id", user.id)
    .or("is_valid.eq.true,is_valid.is.null")
    .limit(1);

  if (!llmKeys || llmKeys.length === 0) {
    return new Response(
      JSON.stringify({ error: "No LLM API key found. Add your OpenAI, Anthropic, or Google API key in Settings to run audits." }),
      { status: 400, headers: { "Content-Type": "application/json" } }
    );
  }

  const llmKey = llmKeys[0];

  // Stream progress back to the client via SSE
  const stream = new ReadableStream({
    async start(controller) {
      const encoder = new TextEncoder();
      function send(event: string, data: Record<string, unknown>) {
        controller.enqueue(encoder.encode(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`));
      }

      try {
        const result = await runAudit({
          projectId,
          provider: llmKey.provider,
          apiKey: llmKey.api_key_encrypted,
          supabase,
          journeyIds,
          onProgress: send,
        });

        send("complete", {
          message: "Audit complete!",
          auditId: result.auditId,
          score: result.score,
          findingsCount: result.findingsCount,
          summary: result.summary,
        });
      } catch (err) {
        send("error", {
          message: err instanceof Error
            ? err.message
            : "Audit failed unexpectedly. Please check your API key and try again.",
        });
      } finally {
        controller.close();
      }
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream",
      "Cache-Control": "no-cache",
      Connection: "keep-alive",
    },
  });
}
