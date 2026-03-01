export const maxDuration = 60;
import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { callLLM } from "@/lib/llm";

interface KnowledgeItem {
  id: string;
  title: string | null;
  content: string | null;
  type: string;
  source: string;
  url: string | null;
  metadata: Record<string, unknown>;
}

interface ExtractedFeature {
  name: string;
  description: string;
  type: "feature" | "navigation" | "form" | "cta";
  page_url?: string;
}

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id: projectId } = await params;
  console.log(`[scrutiny] POST /api/projects/${projectId}/extract-features — request received`);
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    console.log(`[scrutiny] POST /api/projects/${projectId}/extract-features — unauthorized`);
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  console.log(`[scrutiny] POST /api/projects/${projectId}/extract-features — user=${user.id}`);

  // Verify project ownership
  const { data: project } = await supabase
    .from("projects")
    .select("id, name, url")
    .eq("id", projectId)
    .eq("user_id", user.id)
    .single();

  if (!project) {
    return NextResponse.json({ error: "Project not found" }, { status: 404 });
  }

  // Get user's LLM key (prefer validated keys, fall back to unvalidated)
  const { data: llmKeys } = await supabase
    .from("llm_keys")
    .select("provider, api_key_encrypted, is_valid")
    .eq("user_id", user.id)
    .or("is_valid.eq.true,is_valid.is.null")
    .limit(1);

  if (!llmKeys || llmKeys.length === 0) {
    console.log(`[scrutiny] POST /api/projects/${projectId}/extract-features — no LLM key found`);
    return NextResponse.json(
      { error: "No valid LLM API key found. Add one in Settings." },
      { status: 400 }
    );
  }

  const llmKey = llmKeys[0];
  if (llmKey.is_valid === null) {
    console.log(`[scrutiny] POST /api/projects/${projectId}/extract-features — falling back to unvalidated key provider=${llmKey.provider}`);
  }
  console.log(`[scrutiny] POST /api/projects/${projectId}/extract-features — using LLM provider=${llmKey.provider}`);

  // Fetch knowledge items for this project
  const { data: items } = await supabase
    .from("knowledge_items")
    .select("id, title, content, type, source, url, metadata")
    .eq("project_id", projectId)
    .order("created_at", { ascending: false })
    .limit(100);

  if (!items || items.length === 0) {
    return NextResponse.json(
      { error: "No knowledge items found. Crawl the website first." },
      { status: 400 }
    );
  }

  try {
    // Build context from knowledge items
    const pagesContext = (items as KnowledgeItem[])
      .map((item) => {
        let contentSummary = item.title || item.url || "Untitled";
        if (item.content) {
          try {
            const parsed = JSON.parse(item.content);
            if (parsed.headings) {
              contentSummary += `\nHeadings: ${parsed.headings.slice(0, 10).join(", ")}`;
            }
            if (parsed.forms && parsed.forms.length > 0) {
              contentSummary += `\nForms: ${parsed.forms.map((f: { action: string; fields: string[] }) => `${f.action || "form"} (${f.fields.join(", ")})`).join("; ")}`;
            }
          } catch {
            contentSummary += `\nContent: ${item.content.substring(0, 200)}`;
          }
        }
        return `- [${item.type}] ${contentSummary} (${item.url || "no url"})`;
      })
      .join("\n");

    const prompt = `Analyze this website's crawled data and extract product features, user flows, and navigation structure.

Website: ${project.name} (${project.url || "unknown URL"})

Crawled pages and content:
${pagesContext}

Extract and return a JSON array of features. Each feature should have:
- "name": short feature name
- "description": brief description of the feature
- "type": one of "feature", "navigation", "form", "cta"
- "page_url": the URL where this feature was found (if applicable)

Focus on:
1. Product features (login, signup, search, checkout, etc.)
2. User flows (multi-step processes)
3. Navigation structure (main nav, footer nav, sidebar)
4. Forms and CTAs

Return ONLY valid JSON array, no other text.`;

    const llmResponse = await callLLM(
      llmKey.api_key_encrypted,
      llmKey.provider,
      prompt,
      { temperature: 0.3, maxTokens: 4000 }
    );

    // Parse the response - extract JSON from potential markdown code blocks
    let features: ExtractedFeature[];
    try {
      const jsonMatch = llmResponse.match(/\[[\s\S]*\]/);
      if (!jsonMatch) throw new Error("No JSON array found in response");
      features = JSON.parse(jsonMatch[0]);
    } catch {
      return NextResponse.json(
        { error: "Failed to parse LLM response as JSON" },
        { status: 500 }
      );
    }

    // Delete existing extracted features for this project
    await supabase
      .from("knowledge_items")
      .delete()
      .eq("project_id", projectId)
      .in("type", ["feature", "navigation", "form", "cta"]);

    // Store extracted features as knowledge items
    const featureItems = features.map((f) => ({
      project_id: projectId,
      source: "crawl" as const,
      type: (["feature", "navigation", "form", "cta"].includes(f.type)
        ? f.type
        : "feature") as "feature" | "navigation" | "form" | "cta",
      title: f.name,
      content: f.description,
      url: f.page_url || null,
      metadata: { extracted_by: llmKey.provider, extracted_at: new Date().toISOString() },
    }));

    if (featureItems.length > 0) {
      const { error: insertError } = await supabase
        .from("knowledge_items")
        .insert(featureItems);

      if (insertError) {
        return NextResponse.json(
          { error: `Failed to store features: ${insertError.message}` },
          { status: 500 }
        );
      }
    }

    console.log(`[scrutiny] POST /api/projects/${projectId}/extract-features — success, features=${featureItems.length}`);
    return NextResponse.json({
      featuresExtracted: featureItems.length,
      features: features.map((f) => ({ name: f.name, type: f.type })),
    });
  } catch (err) {
    console.log(`[scrutiny] POST /api/projects/${projectId}/extract-features — error: ${err instanceof Error ? err.message : err}`);
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Feature extraction failed" },
      { status: 500 }
    );
  }
}
