import { NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { runFullPipeline } from "@/lib/services/pipeline-service";

export const maxDuration = 60;

export async function POST(request: NextRequest) {
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return new Response(
      JSON.stringify({ error: "Unauthorized" }),
      { status: 401, headers: { "Content-Type": "application/json" } }
    );
  }

  const body = await request.json();
  const { url } = body;

  if (!url) {
    return new Response(
      JSON.stringify({ error: "url is required" }),
      { status: 400, headers: { "Content-Type": "application/json" } }
    );
  }

  // Validate URL
  try {
    new URL(url);
  } catch {
    return new Response(
      JSON.stringify({ error: "Invalid URL" }),
      { status: 400, headers: { "Content-Type": "application/json" } }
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
      JSON.stringify({ error: "No LLM API key found. Add your API key in Settings first." }),
      { status: 400, headers: { "Content-Type": "application/json" } }
    );
  }

  const llmKey = llmKeys[0];

  // Stream progress via SSE
  const stream = new ReadableStream({
    async start(controller) {
      const encoder = new TextEncoder();
      function send(event: string, data: Record<string, unknown>) {
        controller.enqueue(
          encoder.encode(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`)
        );
      }

      try {
        const result = await runFullPipeline({
          url,
          supabase,
          provider: llmKey.provider,
          apiKey: llmKey.api_key_encrypted,
          userId: user.id,
          onProgress: (stage, detail) => {
            send("progress", { stage, detail });
          },
        });

        send("complete", {
          projectId: result.projectId,
          auditId: result.auditId,
          score: result.score,
          findingsCount: result.findings.length,
        });
      } catch (err) {
        send("error", {
          message: err instanceof Error ? err.message : "Pipeline failed",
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
