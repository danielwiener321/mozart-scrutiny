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
}

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id: projectId } = await params;
  console.log(`[scrutiny] POST /api/projects/${projectId}/generate-summary — request received`);
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    console.log(`[scrutiny] POST /api/projects/${projectId}/generate-summary — unauthorized`);
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  console.log(`[scrutiny] POST /api/projects/${projectId}/generate-summary — user=${user.id}`);

  // Verify project ownership
  const { data: project } = await supabase
    .from("projects")
    .select("id, name, url, description")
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
    console.log(`[scrutiny] POST /api/projects/${projectId}/generate-summary — no LLM key found`);
    return NextResponse.json(
      { error: "No valid LLM API key found. Add one in Settings." },
      { status: 400 }
    );
  }

  const llmKey = llmKeys[0];
  if (llmKey.is_valid === null) {
    console.log(`[scrutiny] POST /api/projects/${projectId}/generate-summary — falling back to unvalidated key provider=${llmKey.provider}`);
  }
  console.log(`[scrutiny] POST /api/projects/${projectId}/generate-summary — using LLM provider=${llmKey.provider}`);

  // Fetch all knowledge sources
  const { data: items } = await supabase
    .from("knowledge_items")
    .select("id, title, content, type, source, url")
    .eq("project_id", projectId)
    .order("created_at", { ascending: false })
    .limit(150);

  if (!items || items.length === 0) {
    return NextResponse.json(
      { error: "No knowledge items found. Crawl the website first." },
      { status: 400 }
    );
  }

  try {
    // Group items by source and type
    const bySource: Record<string, KnowledgeItem[]> = {};
    const byType: Record<string, KnowledgeItem[]> = {};
    for (const item of items as KnowledgeItem[]) {
      if (!bySource[item.source]) bySource[item.source] = [];
      bySource[item.source].push(item);
      if (!byType[item.type]) byType[item.type] = [];
      byType[item.type].push(item);
    }

    // Build context
    let context = `Product: ${project.name}\nURL: ${project.url || "N/A"}\nDescription: ${project.description || "N/A"}\n\n`;

    context += `Knowledge sources: ${Object.entries(bySource).map(([s, i]) => `${s} (${i.length})`).join(", ")}\n`;
    context += `Item types: ${Object.entries(byType).map(([t, i]) => `${t} (${i.length})`).join(", ")}\n\n`;

    // Pages
    const pages = byType["page"] || [];
    if (pages.length > 0) {
      context += "Pages crawled:\n";
      for (const p of pages.slice(0, 30)) {
        context += `- ${p.title || p.url}: `;
        if (p.content) {
          try {
            const parsed = JSON.parse(p.content);
            if (parsed.headings) context += `Headings: ${parsed.headings.slice(0, 5).join(", ")}`;
          } catch {
            context += p.content.substring(0, 100);
          }
        }
        context += "\n";
      }
    }

    // Features
    const features = byType["feature"] || [];
    if (features.length > 0) {
      context += "\nExtracted features:\n";
      for (const f of features.slice(0, 20)) {
        context += `- ${f.title}: ${f.content || ""}\n`;
      }
    }

    // Navigation
    const navItems = byType["navigation"] || [];
    if (navItems.length > 0) {
      context += "\nNavigation items:\n";
      for (const n of navItems.slice(0, 10)) {
        context += `- ${n.title}: ${n.content || ""}\n`;
      }
    }

    // Issues from integrations
    const issues = byType["issue"] || [];
    if (issues.length > 0) {
      context += "\nRecent issues/tickets:\n";
      for (const i of issues.slice(0, 10)) {
        context += `- ${i.title}\n`;
      }
    }

    const prompt = `Based on all the knowledge gathered about this product, write a comprehensive product overview summary.

${context}

Write a clear, structured product summary that covers:
1. What the product is and its primary purpose
2. Key features and capabilities
3. Main user flows and navigation structure
4. Target audience (if apparent)
5. Notable forms, CTAs, and interactive elements

Keep it concise (3-5 paragraphs). Write in third person. Do not use markdown headers.`;

    const summary = await callLLM(
      llmKey.api_key_encrypted,
      llmKey.provider,
      prompt,
      { temperature: 0.3, maxTokens: 2000 }
    );

    // Store summary on the project record
    const { error: updateError } = await supabase
      .from("projects")
      .update({ product_summary: summary })
      .eq("id", projectId);

    if (updateError) {
      console.log(`[scrutiny] POST /api/projects/${projectId}/generate-summary — Supabase error: ${updateError.message}`);
      return NextResponse.json(
        { error: `Failed to save summary: ${updateError.message}` },
        { status: 500 }
      );
    }

    console.log(`[scrutiny] POST /api/projects/${projectId}/generate-summary — success`);
    return NextResponse.json({ summary });
  } catch (err) {
    console.log(`[scrutiny] POST /api/projects/${projectId}/generate-summary — error: ${err instanceof Error ? err.message : err}`);
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Summary generation failed" },
      { status: 500 }
    );
  }
}
